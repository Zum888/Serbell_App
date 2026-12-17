import { addDays, type Day } from "@/lib/mobile/dates";
import type { BankAccount, DemoCompany, Invoice, Project, Transaction } from "@/lib/mobile/demo";
import { missingReceipts, projectProfit, receivables } from "@/lib/mobile/finance";
import { formatMoney } from "@/lib/mobile/money";

export type Leak = {
  id: "receipts" | "overdue" | "budget" | "card" | "growth";
  title: string;
  detail: string;
  /** Money at stake, so the biggest leak goes first. */
  impactCents: number;
  action: string;
  href: string;
};

/** Typical credit card APR, only to size the interest the owner may be paying. */
const CARD_APR_BPS = 2_400;
/** Business tax rate used to estimate what an undocumented purchase costs in lost deductions. */
const DEDUCTION_RATE_BPS = 2_100;

/** Where money is leaking, from the bank movements, invoices and projects. Each rule is a plain check the owner can verify. */
export function findLeaks(input: { accounts: BankAccount[]; transactions: Transaction[]; invoices: Invoice[]; projects: Project[]; currency: DemoCompany["currency"] }, today: Day): Leak[] {
  const money = (cents: number) => formatMoney(cents, input.currency);
  const leaks: Leak[] = [];

  const receipts = missingReceipts(input.transactions.filter((tx) => tx.kind === "cost" || tx.kind === "opex"));
  if (receipts.count) {
    const lost = Math.round((receipts.totalCents * DEDUCTION_RATE_BPS) / 10_000);
    leaks.push({
      id: "receipts",
      title: `${receipts.count === 1 ? "1 compra" : `${receipts.count} compras`} sin comprobante`,
      detail: `${money(receipts.totalCents)} que no podrás deducir: hasta ${money(lost)} más de impuestos`,
      impactCents: lost,
      action: "Subir tickets",
      href: "/app/bancos?filtro=sin",
    });
  }

  const ar = receivables(input.invoices, today);
  if (ar.overdueCents) {
    leaks.push({
      id: "overdue",
      title: `${money(ar.overdueCents)} de cobros vencidos`,
      detail: `${ar.overdueCustomers.join(" y ")} ya pasaron su fecha de pago. Es tu dinero financiando a tus clientes`,
      impactCents: ar.overdueCents,
      action: "Cobrar",
      href: "/app/finanzas?vista=cobrar",
    });
  }

  for (const project of input.projects.filter((item) => item.status === "active")) {
    const profit = projectProfit(project, input.invoices);
    if (!profit.overBudgetCents) continue;
    leaks.push({
      id: "budget",
      title: `${project.name} va ${money(profit.overBudgetCents)} arriba del presupuesto`,
      detail: `Lleva ${money(profit.directCostCents)} de costos contra ${money(profit.budgetCents)} presupuestados`,
      impactCents: profit.overBudgetCents,
      action: "Ver proyecto",
      href: `/app/proyectos/${project.id}`,
    });
    break;
  }

  const cardCents = input.accounts.filter((account) => account.kind === "credit").reduce((total, account) => total + account.balanceCents, 0);
  if (cardCents) {
    const monthly = Math.round((cardCents * CARD_APR_BPS) / 10_000 / 12);
    leaks.push({
      id: "card",
      title: `${money(cardCents)} en tarjeta de crédito`,
      detail: `Si no la liquidas este mes, pagarías unos ${money(monthly)} de intereses (tasa típica de 24% anual)`,
      impactCents: monthly,
      action: "Ver tarjeta",
      href: `/app/bancos?cuenta=${input.accounts.find((account) => account.kind === "credit")!.id}`,
    });
  }

  const growth = categoryGrowth(input.transactions, today);
  if (growth) {
    leaks.push({
      id: "growth",
      title: `${growth.category} subió ${Math.round(growth.ratio * 100 - 100)}%`,
      detail: `${money(growth.currentCents)} en los últimos 30 días contra ${money(growth.previousCents)} los 30 anteriores`,
      impactCents: growth.currentCents - growth.previousCents,
      action: "Ver movimientos",
      href: "/app/bancos?filtro=gastos",
    });
  }

  return leaks.sort((a, b) => b.impactCents - a.impactCents);
}

/** The spending category that grew the most against the 30 days before, when the jump is big enough to matter. */
export function categoryGrowth(transactions: Transaction[], today: Day) {
  const from = addDays(today, -29);
  const previousFrom = addDays(today, -59);
  const totals = new Map<string, { current: number; previous: number }>();
  for (const tx of transactions) {
    if (tx.kind !== "cost" && tx.kind !== "opex") continue;
    const row = totals.get(tx.category) ?? { current: 0, previous: 0 };
    if (tx.day >= from && tx.day <= today) row.current += Math.abs(tx.amountCents);
    else if (tx.day >= previousFrom && tx.day < from) row.previous += Math.abs(tx.amountCents);
    totals.set(tx.category, row);
  }
  const candidates = [...totals]
    .filter(([, row]) => row.previous > 0 && row.current - row.previous >= 50_000 && row.current >= row.previous * 1.25)
    .map(([category, row]) => ({ category, currentCents: row.current, previousCents: row.previous, ratio: row.current / row.previous }))
    .sort((a, b) => b.currentCents - b.previousCents - (a.currentCents - a.previousCents));
  return candidates[0] ?? null;
}
