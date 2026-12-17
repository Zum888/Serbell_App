import { addDays, daysBetween, type Day } from "@/lib/mobile/dates";
import type { BankAccount, Bill, DemoCompany, Invoice, InvoiceStatus, Project, Transaction } from "@/lib/mobile/demo";
import { formatMoney, marginBps } from "@/lib/mobile/money";

export function bankSummary(accounts: BankAccount[]) {
  const cash = accounts.filter((account) => account.kind === "checking");
  const credit = accounts.filter((account) => account.kind === "credit");
  return {
    cashCents: cash.reduce((sum, account) => sum + account.balanceCents, 0),
    creditOwedCents: credit.reduce((sum, account) => sum + account.balanceCents, 0),
    cashCount: cash.length,
    creditCount: credit.length,
    syncedMinutesAgo: accounts.length ? Math.max(...accounts.map((account) => account.syncedMinutesAgo)) : null,
    institutions: [...new Set(cash.map((account) => account.institution))],
  };
}

/** Sum of bank movements whose day falls in the last `days` days, today included. */
export function netChange(transactions: Transaction[], today: Day, days: number): number {
  const from = addDays(today, -(days - 1));
  return transactions.filter((tx) => tx.day >= from && tx.day <= today).reduce((sum, tx) => sum + tx.amountCents, 0);
}

/** Daily closing balance for the last `days` days, walking movements back from today's balance. */
export function balanceHistory(transactions: Transaction[], today: Day, endCents: number, days = 30): number[] {
  const byDay = new Map<Day, number>();
  for (const tx of transactions) byDay.set(tx.day, (byDay.get(tx.day) ?? 0) + tx.amountCents);
  const points: number[] = [];
  let balance = endCents;
  for (let offset = 0; offset < days; offset += 1) {
    const day = addDays(today, -offset);
    points.unshift(balance);
    balance -= byDay.get(day) ?? 0;
  }
  return points;
}

/** Money in and out of one account (or all, with null) over the last `days` days. */
export function accountActivity(transactions: Transaction[], accountId: string | null, today: Day, days = 30) {
  const from = addDays(today, -(days - 1));
  const rows = transactions.filter((tx) => (accountId === null || tx.accountId === accountId) && tx.day >= from && tx.day <= today);
  return {
    inCents: rows.filter((tx) => tx.amountCents > 0).reduce((sum, tx) => sum + tx.amountCents, 0),
    outCents: rows.filter((tx) => tx.amountCents < 0).reduce((sum, tx) => sum - tx.amountCents, 0),
    count: rows.length,
  };
}

export const LEDGER_SPANS = [
  { id: "7", label: "7 días" },
  { id: "30", label: "30 días" },
  { id: "90", label: "3 meses" },
  { id: "year", label: "Este año" },
] as const;

export type LedgerSpan = (typeof LEDGER_SPANS)[number]["id"];

export function ledgerRange(today: Day, span: LedgerSpan): { start: Day; end: Day } {
  if (span === "year") return { start: `${today.slice(0, 4)}-01-01`, end: today };
  return { start: addDays(today, -(Number(span) - 1)), end: today };
}

/** Day-by-day lines for the bank charts: money in and out so far in the range, and the closing balance each day. */
export function ledgerSeries(transactions: Transaction[], start: Day, end: Day, endBalanceCents: number) {
  const days: Day[] = [];
  for (let day = start; day <= end && days.length < 400; day = addDays(day, 1)) days.push(day);
  const net = new Map<Day, number>();
  for (const tx of transactions) if (tx.day >= start && tx.day <= end) net.set(tx.day, (net.get(tx.day) ?? 0) + tx.amountCents);
  let balance = endBalanceCents - [...net.values()].reduce((sum, value) => sum + value, 0);
  let inCents = 0;
  let outCents = 0;
  const inflows: number[] = [];
  const outflows: number[] = [];
  const balances: number[] = [];
  for (const day of days) {
    for (const tx of transactions) {
      if (tx.day !== day) continue;
      if (tx.amountCents > 0) inCents += tx.amountCents;
      else outCents -= tx.amountCents;
    }
    balance += net.get(day) ?? 0;
    inflows.push(inCents);
    outflows.push(outCents);
    balances.push(balance);
  }
  return { inflows, outflows, balances };
}

export function openCents(item: { totalCents: number; paidCents: number }): number {
  return Math.max(0, item.totalCents - item.paidCents);
}

export function invoiceStatus(invoice: Invoice, today: Day): InvoiceStatus {
  const open = openCents(invoice);
  if (open === 0) return "paid";
  if (invoice.dueOn < today) return "overdue";
  return invoice.paidCents > 0 ? "partially_paid" : "sent";
}

export const INVOICE_STATUS_LABEL: Record<InvoiceStatus, string> = {
  sent: "Enviada",
  partially_paid: "Pago parcial",
  paid: "Pagada",
  overdue: "Vencida",
};

export function receivables(invoices: Invoice[], today: Day) {
  const open = invoices.filter((invoice) => openCents(invoice) > 0);
  const overdue = open.filter((invoice) => invoice.dueOn < today);
  return {
    openCents: open.reduce((sum, invoice) => sum + openCents(invoice), 0),
    overdueCents: overdue.reduce((sum, invoice) => sum + openCents(invoice), 0),
    overdueCustomers: [...new Set(overdue.map((invoice) => invoice.customer))],
    open: [...open].sort((a, b) => a.dueOn.localeCompare(b.dueOn)),
    collectedCents: invoices.reduce((sum, invoice) => sum + invoice.paidCents, 0),
  };
}

export function payables(bills: Bill[], today: Day, windowDays = 7) {
  const open = bills.filter((bill) => openCents(bill) > 0);
  const overdue = open.filter((bill) => bill.dueOn < today);
  const dueSoon = open.filter((bill) => {
    const diff = daysBetween(today, bill.dueOn);
    return diff >= 0 && diff < windowDays;
  });
  return {
    openCents: open.reduce((sum, bill) => sum + openCents(bill), 0),
    overdueCents: overdue.reduce((sum, bill) => sum + openCents(bill), 0),
    dueSoonCents: dueSoon.reduce((sum, bill) => sum + openCents(bill), 0),
    dueSoonCount: dueSoon.length,
    open: [...open].sort((a, b) => a.dueOn.localeCompare(b.dueOn)),
  };
}

/** Cash today plus what is owed to the company, minus what it owes: where the money ends up if everything is collected and paid. */
export function moneyOutlook(company: Pick<DemoCompany, "accounts" | "invoices" | "bills">, today: Day) {
  const bank = bankSummary(company.accounts);
  const ar = receivables(company.invoices, today);
  const ap = payables(company.bills, today);
  return {
    cashCents: bank.cashCents,
    inCents: ar.openCents,
    overdueInCents: ar.overdueCents,
    billsCents: ap.openCents,
    dueSoonCents: ap.dueSoonCents,
    creditCents: bank.creditOwedCents,
    projectedCents: bank.cashCents + ar.openCents - ap.openCents - bank.creditOwedCents,
  };
}

export function missingReceipts(transactions: Transaction[]) {
  const rows = transactions.filter((tx) => tx.amountCents < 0 && !tx.hasReceipt);
  return {
    count: rows.length,
    totalCents: rows.reduce((sum, tx) => sum - tx.amountCents, 0),
    merchants: [...new Set(rows.map((tx) => tx.merchant))],
    rows,
  };
}

export function periodSummary(transactions: Transaction[], today: Day, days: number) {
  const from = addDays(today, -(days - 1));
  const rows = transactions.filter((tx) => tx.day >= from && tx.day <= today);
  const sum = (kind: Transaction["kind"]) => rows.filter((tx) => tx.kind === kind).reduce((total, tx) => total + Math.abs(tx.amountCents), 0);
  const revenueCents = sum("income");
  const costCents = sum("cost");
  const opexCents = sum("opex");
  const operatingCents = revenueCents - costCents - opexCents;
  return { revenueCents, costCents, opexCents, operatingCents, marginBps: marginBps(operatingCents, revenueCents), count: rows.length };
}

export function projectProfit(project: Project, invoices: Invoice[]) {
  const linked = invoices.filter((invoice) => invoice.projectId === project.id);
  const invoicedCents = linked.reduce((sum, invoice) => sum + invoice.totalCents, 0);
  const collectedCents = linked.reduce((sum, invoice) => sum + invoice.paidCents, 0);
  const directProfitCents = invoicedCents - project.directCostCents;
  return {
    invoicedCents,
    collectedCents,
    directCostCents: project.directCostCents,
    directProfitCents,
    marginBps: marginBps(directProfitCents, invoicedCents),
    budgetCents: project.budgetCents,
    overBudgetCents: Math.max(0, project.directCostCents - project.budgetCents),
    invoices: linked,
  };
}

export type PriorityKind = "liquidity" | "receivables" | "payables" | "receipts" | "budget";

export type Priority = {
  id: PriorityKind;
  title: string;
  detail: string;
  tone: "error" | "warning" | "neutral";
  href: string;
  topic: string;
};

/**
 * Rules, not a language model, decide what Serbell raises. Each rule reads
 * structured data and returns at most one item; the home shows the first three.
 */
export function priorities(company: Pick<DemoCompany, "accounts" | "transactions" | "invoices" | "bills" | "projects" | "currency">, today: Day, limit = 3): Priority[] {
  const money = (cents: number) => formatMoney(cents, company.currency);
  const items: Priority[] = [];
  const bank = bankSummary(company.accounts);
  const ar = receivables(company.invoices, today);
  const ap = payables(company.bills, today);
  const receipts = missingReceipts(company.transactions);

  if (company.accounts.length > 0 && ap.dueSoonCents + ap.overdueCents > bank.cashCents) {
    items.push({
      id: "liquidity",
      title: "Lo que vence supera tu saldo",
      detail: `${money(ap.dueSoonCents + ap.overdueCents)} por pagar contra ${money(bank.cashCents)} en bancos`,
      tone: "error",
      href: "/app/finanzas?vista=pagar",
      topic: "liquidez",
    });
  }
  if (ar.openCents > 0) {
    items.push({
      id: "receivables",
      title: `Por cobrar ${money(ar.openCents)}`,
      detail: ar.overdueCents > 0
        ? `${money(ar.overdueCents)} vencido · ${ar.overdueCustomers.length === 1 ? "1 cliente" : `${ar.overdueCustomers.length} clientes`}`
        : "Nada vencido",
      tone: ar.overdueCents > 0 ? "error" : "neutral",
      href: "/app/finanzas?vista=cobrar",
      topic: "cobrar",
    });
  }
  if (ap.openCents > 0) {
    items.push({
      id: "payables",
      title: `Por pagar ${money(ap.openCents)}`,
      detail: ap.overdueCents > 0
        ? `${money(ap.overdueCents)} vencido`
        : ap.dueSoonCents > 0 ? `${money(ap.dueSoonCents)} esta semana` : "Nada vence esta semana",
      tone: ap.overdueCents > 0 ? "error" : ap.dueSoonCents > 0 ? "warning" : "neutral",
      href: "/app/finanzas?vista=pagar",
      topic: "pagar",
    });
  }
  if (receipts.count > 0) {
    items.push({
      id: "receipts",
      title: `${receipts.count === 1 ? "1 compra" : `${receipts.count} compras`} sin comprobante`,
      detail: `${money(receipts.totalCents)} por identificar`,
      tone: "neutral",
      href: "/app/chat?tema=comprobantes",
      topic: "comprobantes",
    });
  }
  const over = company.projects
    .map((project) => ({ project, over: Math.max(0, project.directCostCents - project.budgetCents) }))
    .filter((row) => row.over > 0)
    .sort((a, b) => b.over - a.over)[0];
  if (over) {
    items.push({
      id: "budget",
      title: `${over.project.name} supera su presupuesto`,
      detail: `${money(over.over)} arriba de lo previsto`,
      tone: "warning",
      href: "/app/finanzas?vista=rentabilidad",
      topic: "rentabilidad",
    });
  }
  return items.slice(0, limit);
}
