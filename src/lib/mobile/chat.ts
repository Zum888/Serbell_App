import { addDays, relativeDue, type Day } from "@/lib/mobile/dates";
import type { DemoCompany, Transaction } from "@/lib/mobile/demo";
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

export const TOPICS = ["cobrar", "pagar", "comprobantes", "bancos", "rentabilidad", "semanal", "liquidez", "ayuda"] as const;
export type Topic = (typeof TOPICS)[number];

export const TOPIC_TITLES: Record<Topic, string> = {
  cobrar: "Cobranza pendiente",
  pagar: "Pagos de esta semana",
  comprobantes: "Compras sin comprobante",
  bancos: "Saldo en bancos",
  rentabilidad: "Rentabilidad por proyecto",
  semanal: "Resumen semanal",
  liquidez: "Flujo de caja",
  ayuda: "Ayuda",
};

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

type Intent =
  | { kind: "merchant"; merchant: Transaction }
  | { kind: "topic"; topic: Topic }
  | { kind: "month" }
  | { kind: "hire" }
  | { kind: "unknown" };

function merchantKey(merchant: string): string {
  return normalize(merchant).split(" ")[0];
}

export function classify(question: string, company: Pick<DemoCompany, "transactions">): Intent {
  const q = normalize(question);
  const merchant = company.transactions.find((tx) => tx.amountCents < 0 && merchantKey(tx.merchant).length > 3 && q.includes(merchantKey(tx.merchant)));
  if (merchant && /gast|compr|pag/.test(q)) return { kind: "merchant", merchant };
  if (/ayuda|como funciona|que puedes|que haces/.test(q)) return { kind: "topic", topic: "ayuda" };
  if (/flujo|liquidez|alcanza/.test(q)) return { kind: "topic", topic: "liquidez" };
  if (/deben|cobrar|clientes|cobranza/.test(q)) return { kind: "topic", topic: "cobrar" };
  if (/debo|pagar|proveedor|vence/.test(q)) return { kind: "topic", topic: "pagar" };
  if (/comprobante|ticket|recibo|identificar/.test(q)) return { kind: "topic", topic: "comprobantes" };
  if (/banco|saldo|tengo|efectivo|dinero/.test(q)) return { kind: "topic", topic: "bancos" };
  if (/proyecto|rentab|obra|casa/.test(q)) return { kind: "topic", topic: "rentabilidad" };
  if (/semana|resumen/.test(q)) return { kind: "topic", topic: "semanal" };
  if (/gane|ganancia|utilidad|resultado|mes/.test(q)) return { kind: "month" };
  if (/contratar|emplead/.test(q)) return { kind: "hire" };
  return { kind: "unknown" };
}

/** Conversation title in the sidebar, named after what was asked rather than echoing it. */
export function titleFor(question: string, company: Pick<DemoCompany, "transactions">): string {
  const intent = classify(question, company);
  if (intent.kind === "merchant") return `Gastos en ${intent.merchant.merchant}`;
  if (intent.kind === "topic") return TOPIC_TITLES[intent.topic];
  if (intent.kind === "month") return "Resultado del mes";
  if (intent.kind === "hire") return "Contratar a alguien";
  const clean = question.replace(/[¿?¡!]/g, "").trim();
  const text = clean.charAt(0).toUpperCase() + clean.slice(1);
  if (text.length <= 36) return text;
  return `${text.slice(0, 36).replace(/\s+\S*$/, "")}…`;
}

/** Answers come from the same functions the screens use; nothing is estimated by a model. */
export function answer(question: string, company: DemoCompany, today: Day): ChatReply {
  const money = (cents: number) => formatMoney(cents, company.currency);
  const intent = classify(question, company);

  if (intent.kind === "merchant") {
    const key = merchantKey(intent.merchant.merchant);
    const rows = company.transactions.filter((tx) => tx.amountCents < 0 && normalize(tx.merchant).startsWith(key));
    const total = rows.reduce((sum, tx) => sum - tx.amountCents, 0);
    return {
      text: `En los últimos 90 días gastaste ${money(total)} en ${intent.merchant.merchant}, en ${rows.length === 1 ? "1 compra" : `${rows.length} compras`}.`,
      rows: rows.map((tx) => ({ label: `${tx.day} · ${tx.category}`, value: money(-tx.amountCents), tone: tx.hasReceipt ? undefined : "warning" })),
    };
  }
  if (intent.kind === "topic") return topicIntro(intent.topic, company, today);
  if (intent.kind === "month") {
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
  if (intent.kind === "hire") {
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
    case "ayuda":
      return {
        text: "Soy Serbell, tu director financiero. Respondo con los datos de tus bancos, invoices y comprobantes; si me falta algo, te lo digo. Esto es lo que puedes pedirme:",
        rows: [
          { label: "Saldos y flujo", value: "«¿Cuánto tengo en bancos?» · «¿Me alcanza esta semana?»" },
          { label: "Cobranza y pagos", value: "«¿Quién me debe?» · «¿Qué pago esta semana?»" },
          { label: "Gastos", value: "«¿Cuánto gasté en Home Depot?»" },
          { label: "Proyectos", value: "«¿Cuál proyecto deja más?»" },
          { label: "Comprobantes", value: "Toca + para mandar la foto de un ticket" },
        ],
      };
    case "liquidez": {
      const flow = cashFlow(company, today);
      return {
        text: `Hoy tienes ${money(flow.cashCents)}. En los próximos 7 días ${flow.inflowCents > 0 ? `vencen cobros por ${money(flow.inflowCents)}` : "no vence ningún cobro"} y ${flow.outflowCents > 0 ? `debes pagar ${money(flow.outflowCents)}` : "no vence ningún pago"}, así que cerrarías la semana con unos ${money(flow.projectedCents)}.${flow.overdueInCents > 0 ? ` No cuento los ${money(flow.overdueInCents)} vencidos de clientes porque no sé cuándo pagan.` : ""}`,
        rows: [
          { label: "Saldo en bancos hoy", value: money(flow.cashCents) },
          { label: "Cobros que vencen esta semana", value: flow.inflowCents > 0 ? `+${money(flow.inflowCents)}` : "Ninguno", tone: flow.inflowCents > 0 ? "positive" : undefined },
          { label: "Pagos que vencen o ya vencieron", value: flow.outflowCents > 0 ? `−${money(flow.outflowCents)}` : "Ninguno" },
          { label: "Saldo proyectado en 7 días", value: money(flow.projectedCents), tone: flow.projectedCents < 0 ? "error" : undefined },
        ],
        actions: [{ label: "Ver cuentas por pagar", href: "/app/finanzas?vista=pagar" }],
      };
    }
  }
}

/** Seven-day projection: today's cash plus invoices due this week, minus bills due or overdue. */
export function cashFlow(company: Pick<DemoCompany, "accounts" | "invoices" | "bills">, today: Day) {
  const cashCents = bankSummary(company.accounts).cashCents;
  const ar = receivables(company.invoices, today);
  const ap = payables(company.bills, today);
  const end = addDays(today, 6);
  const inflowCents = ar.open.filter((invoice) => invoice.dueOn >= today && invoice.dueOn <= end).reduce((sum, invoice) => sum + openCents(invoice), 0);
  const outflowCents = ap.dueSoonCents + ap.overdueCents;
  return { cashCents, inflowCents, outflowCents, overdueInCents: ar.overdueCents, projectedCents: cashCents + inflowCents - outflowCents };
}
