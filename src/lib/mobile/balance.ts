import type { Category, CategoryGroup } from "@/lib/mobile/categories";
import type { Day } from "@/lib/mobile/dates";
import type { BankAccount, Bill, Invoice, Transaction } from "@/lib/mobile/demo";
import { openCents } from "@/lib/mobile/finance";
import { profitAndLoss } from "@/lib/mobile/pnl";

export type BalanceLine = { id: string; name: string; cents: number; detail?: string };

const sum = (lines: BalanceLine[]) => lines.reduce((total, line) => total + line.cents, 0);

/** What each balance-sheet category adds up to: assets bought count as charges, loans and owner money as deposits. */
function byCategory(transactions: Transaction[], categories: Category[], group: CategoryGroup, sign: 1 | -1): BalanceLine[] {
  const names = new Set(categories.filter((item) => item.group === group).map((item) => item.name));
  const totals = new Map<string, { cents: number; count: number }>();
  for (const tx of transactions) {
    if (tx.kind !== "balance" || !names.has(tx.category)) continue;
    const row = totals.get(tx.category) ?? { cents: 0, count: 0 };
    row.cents += sign * tx.amountCents;
    row.count += 1;
    totals.set(tx.category, row);
  }
  return [...totals]
    .map(([name, row]) => ({ id: `cat:${name}`, name, cents: row.cents, detail: row.count === 1 ? "1 movimiento" : `${row.count} movimientos` }))
    .sort((a, b) => Math.abs(b.cents) - Math.abs(a.cents));
}

/**
 * Balance sheet as of today, from the banks, open invoices and bills, and how the owner classified each movement.
 * Equity that existed before the banks were connected can't be seen in the movements, so it is the difference that
 * makes assets equal liabilities plus equity.
 */
export function balanceSheet(input: { accounts: BankAccount[]; invoices: Invoice[]; bills: Bill[]; transactions: Transaction[]; categories: Category[]; taxOwedCents: number }, today: Day) {
  const upto = input.transactions.filter((tx) => tx.day <= today);
  const openInvoices = input.invoices.filter((invoice) => openCents(invoice) > 0);
  const openBills = input.bills.filter((bill) => openCents(bill) > 0);

  const current: BalanceLine[] = [
    ...input.accounts.filter((account) => account.kind === "checking").map((account) => ({ id: account.id, name: account.name, cents: account.balanceCents, detail: `Banco · ···${account.mask}` })),
    { id: "receivables", name: "Cuentas por cobrar", cents: openInvoices.reduce((total, invoice) => total + openCents(invoice), 0), detail: openInvoices.length === 1 ? "1 factura abierta" : `${openInvoices.length} facturas abiertas` },
  ];
  const fixed = byCategory(upto, input.categories, "activos", -1);

  const shortTerm: BalanceLine[] = [
    { id: "payables", name: "Cuentas por pagar", cents: openBills.reduce((total, bill) => total + openCents(bill), 0), detail: openBills.length === 1 ? "1 bill abierto" : `${openBills.length} bills abiertos` },
    ...input.accounts.filter((account) => account.kind === "credit").map((account) => ({ id: account.id, name: account.name, cents: account.balanceCents, detail: `Tarjeta · ···${account.mask}` })),
    ...(input.taxOwedCents ? [{ id: "tax", name: "Impuestos por pagar", cents: input.taxOwedCents, detail: "Sales tax cobrado en facturas" }] : []),
  ];
  const longTerm = byCategory(upto, input.categories, "pasivos", 1);

  const owner = byCategory(upto, input.categories, "capital", 1);
  const year = today.slice(0, 4);
  const profitCents = profitAndLoss(upto, `${year}-01-01`, today).netCents;

  const assetsCents = sum(current) + sum(fixed);
  const liabilitiesCents = sum(shortTerm) + sum(longTerm);
  const equityCents = assetsCents - liabilitiesCents;
  const openingCents = equityCents - sum(owner) - profitCents;
  const equity: BalanceLine[] = [
    { id: "opening", name: "Capital inicial", cents: openingCents, detail: "Antes de conectar tus bancos" },
    ...owner,
    { id: "profit", name: `Utilidad de ${year}`, cents: profitCents, detail: "Del estado de resultados" },
  ];

  return {
    assets: { current, fixed, currentCents: sum(current), fixedCents: sum(fixed), totalCents: assetsCents },
    liabilities: { shortTerm, longTerm, shortTermCents: sum(shortTerm), longTermCents: sum(longTerm), totalCents: liabilitiesCents },
    equity: { lines: equity, totalCents: equityCents },
  };
}

export type BalanceSheet = ReturnType<typeof balanceSheet>;
