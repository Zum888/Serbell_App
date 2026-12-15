import { relativeDue, type Day } from "@/lib/mobile/dates";
import type { DemoCompany } from "@/lib/mobile/demo";
import {
  bankSummary,
  missingReceipts,
  netChange,
  openCents,
  payables,
  periodSummary,
  projectProfit,
  receivables,
} from "@/lib/mobile/finance";
import { formatBps, formatMoney, formatSignedMoney } from "@/lib/mobile/money";

export type ChatRow = { label: string; value: string; tone?: "error" | "warning" | "positive" };
export type ChatReply = { text: string; rows?: ChatRow[]; actions?: { label: string; href: string }[] };

export const TOPICS = ["cobrar", "pagar", "comprobantes", "bancos", "rentabilidad", "semanal", "liquidez"] as const;
export type Topic = (typeof TOPICS)[number];

export const SUGGESTIONS = [
  "¿Cuánto tengo en bancos?",
  "¿Cuánto me deben mis clientes?",
  "¿Cuánto debo pagar esta semana?",
  "¿Cuál proyecto es más rentable?",
  "¿Cuánto gasté en Home Depot?",
  "¿Cuánto gané este mes?",
];

function normalize(text: string): string {
  return text.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "");
}

export function isTopic(value: string | undefined): value is Topic {
  return Boolean(value && (TOPICS as readonly string[]).includes(value));
}

/** Answers come from the same functions the screens use; nothing is estimated by a model. */
export function answer(question: string, company: DemoCompany, today: Day): ChatReply {
  const q = normalize(question);
  const money = (cents: number) => formatMoney(cents, company.currency);

  const merchant = company.transactions.find((tx) => tx.amountCents < 0 && q.includes(normalize(tx.merchant).split(" ")[0]) && normalize(tx.merchant).split(" ")[0].length > 3);
  if (merchant && /gast|compr|pag/.test(q)) {
    const key = normalize(merchant.merchant).split(" ")[0];
    const rows = company.transactions.filter((tx) => tx.amountCents < 0 && normalize(tx.merchant).startsWith(key));
    const total = rows.reduce((sum, tx) => sum - tx.amountCents, 0);
    return {
      text: `En los últimos 90 días gastaste ${money(total)} en ${merchant.merchant}, en ${rows.length === 1 ? "1 compra" : `${rows.length} compras`}.`,
      rows: rows.map((tx) => ({ label: `${tx.day} · ${tx.category}`, value: money(-tx.amountCents), tone: tx.hasReceipt ? undefined : "warning" })),
    };
  }
  if (/deben|cobrar|clientes|cobranza/.test(q)) return topicIntro("cobrar", company, today);
  if (/debo|pagar|proveedor|vence/.test(q)) return topicIntro("pagar", company, today);
  if (/comprobante|ticket|recibo|identificar/.test(q)) return topicIntro("comprobantes", company, today);
  if (/banco|saldo|tengo|efectivo|dinero/.test(q)) return topicIntro("bancos", company, today);
  if (/proyecto|rentab|obra|casa/.test(q)) return topicIntro("rentabilidad", company, today);
  if (/semana|resumen/.test(q)) return topicIntro("semanal", company, today);
  if (/gane|ganancia|utilidad|resultado|mes/.test(q)) {
    const month = periodSummary(company.transactions, today, 30);
    return {
      text: `En los últimos 30 días el resultado operativo estimado es ${money(month.operatingCents)}, con margen de ${formatBps(month.marginBps)}. Sale de los movimientos bancarios: no es la utilidad neta contable.`,
      rows: [
        { label: "Ingresos cobrados", value: money(month.revenueCents), tone: "positive" },
        { label: "Costos directos", value: money(month.costCents) },
        { label: "Gastos operativos", value: money(month.opexCents) },
      ],
    };
  }
  if (/contratar|emplead/.test(q)) {
    return {
      text: "Para responder eso necesito el sueldo que piensas pagar y desde qué mes. Con eso comparo contra tu resultado de los últimos meses y lo que tienes por cobrar.",
    };
  }
  return {
    text: "Todavía no puedo responder eso con los datos que tengo. Puedo decirte cuánto tienes en bancos, quién te debe, qué vence esta semana, cómo van tus proyectos o cuánto gastaste con un proveedor.",
  };
}

export function topicIntro(topic: Topic, company: DemoCompany, today: Day): ChatReply {
  const money = (cents: number) => formatMoney(cents, company.currency);
  switch (topic) {
    case "cobrar": {
      const ar = receivables(company.invoices, today);
      return {
        text: ar.overdueCents > 0
          ? `Te deben ${money(ar.openCents)}. De eso, ${money(ar.overdueCents)} ya venció con ${ar.overdueCustomers.join(" y ")}. Te dejé un recordatorio por cliente para que lo revises antes de enviarlo.`
          : `Te deben ${money(ar.openCents)} y nada está vencido.`,
        rows: ar.open.map((invoice) => ({
          label: `${invoice.customer} · ${invoice.number}`,
          value: `${money(openCents(invoice))} · ${relativeDue(today, invoice.dueOn)}`,
          tone: invoice.dueOn < today ? "error" : undefined,
        })),
        actions: [{ label: "Ver cuentas por cobrar", href: "/app/finanzas?vista=cobrar" }],
      };
    }
    case "pagar": {
      const ap = payables(company.bills, today);
      return {
        text: `Debes ${money(ap.openCents)} a proveedores. Esta semana vencen ${money(ap.dueSoonCents)} en ${ap.dueSoonCount} pagos. Serbell todavía no paga por ti: cuando pagues, registra el pago y lo ligo al movimiento del banco.`,
        rows: ap.open.map((bill) => ({
          label: `${bill.vendor} · ${bill.concept}`,
          value: `${money(openCents(bill))} · ${relativeDue(today, bill.dueOn)}`,
          tone: bill.dueOn < today ? "error" : undefined,
        })),
        actions: [{ label: "Ver cuentas por pagar", href: "/app/finanzas?vista=pagar" }],
      };
    }
    case "comprobantes": {
      const missing = missingReceipts(company.transactions);
      return {
        text: missing.count
          ? `Hay ${missing.count} compras sin comprobante por ${money(missing.totalCents)}. Toca + y toma la foto del ticket; yo lo ligo al movimiento.`
          : "Todas las compras tienen comprobante.",
        rows: missing.rows.map((tx) => ({ label: `${tx.merchant} · ${tx.day}`, value: money(-tx.amountCents), tone: "warning" })),
      };
    }
    case "bancos": {
      const bank = bankSummary(company.accounts);
      const week = netChange(company.transactions, today, 7);
      return {
        text: `Tienes ${money(bank.cashCents)} disponibles en ${bank.cashCount} cuentas. Esta semana el saldo cambió ${formatSignedMoney(week, company.currency)}. La tarjeta de crédito va aparte: debes ${money(bank.creditOwedCents)}.`,
        rows: company.accounts.map((account) => ({
          label: `${account.name} ····${account.mask}`,
          value: account.kind === "credit" ? `−${money(account.balanceCents)}` : money(account.balanceCents),
        })),
      };
    }
    case "rentabilidad": {
      const rows = company.projects.map((project) => ({ project, profit: projectProfit(project, company.invoices) }));
      const best = [...rows].sort((a, b) => (b.profit.marginBps ?? 0) - (a.profit.marginBps ?? 0))[0];
      return {
        text: best
          ? `${best.project.name} es el más rentable: ${money(best.profit.directProfitCents)} de utilidad directa, margen ${formatBps(best.profit.marginBps)}. Es utilidad directa del proyecto, no la utilidad neta de la empresa.`
          : "Todavía no tienes proyectos registrados.",
        rows: rows.map(({ project, profit }) => ({
          label: project.name,
          value: `${money(profit.directProfitCents)} · ${formatBps(profit.marginBps)}`,
          tone: profit.overBudgetCents > 0 ? "warning" : "positive",
        })),
        actions: [{ label: "Ver rentabilidad", href: "/app/finanzas?vista=rentabilidad" }],
      };
    }
    case "semanal": {
      const week = periodSummary(company.transactions, today, 7);
      const ap = payables(company.bills, today);
      const ar = receivables(company.invoices, today);
      return {
        text: `Esta semana cobraste ${money(week.revenueCents)} y gastaste ${money(week.costCents + week.opexCents)}. Para la próxima: cobra lo vencido (${money(ar.overdueCents)}) antes de pagar ${money(ap.dueSoonCents)} a proveedores.`,
        rows: [
          { label: "Ingresos cobrados", value: money(week.revenueCents), tone: "positive" },
          { label: "Costos directos", value: money(week.costCents) },
          { label: "Gastos operativos", value: money(week.opexCents) },
          { label: "Resultado estimado", value: money(week.operatingCents) },
        ],
      };
    }
    case "liquidez": {
      const bank = bankSummary(company.accounts);
      const ap = payables(company.bills, today);
      return { text: `Tienes ${money(bank.cashCents)} y vencen ${money(ap.dueSoonCents + ap.overdueCents)} esta semana.` };
    }
  }
}
