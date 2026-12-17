import { addDays, type Day } from "@/lib/mobile/dates";
import type { Transaction, TxKind } from "@/lib/mobile/demo";
import { marginBps } from "@/lib/mobile/money";

export const PNL_PERIODS = [
  { id: "30", label: "30 días", days: 30 },
  { id: "90", label: "90 días", days: 90 },
  { id: "365", label: "12 meses", days: 365 },
] as const;

export type PnlPeriod = (typeof PNL_PERIODS)[number]["id"];

export type PnlLine = { name: string; cents: number };

function inRange(transactions: Transaction[], from: Day, to: Day) {
  return transactions.filter((tx) => tx.day >= from && tx.day <= to);
}

function byCategory(rows: Transaction[], kind: TxKind): PnlLine[] {
  const totals = new Map<string, number>();
  for (const tx of rows) if (tx.kind === kind) totals.set(tx.category, (totals.get(tx.category) ?? 0) + Math.abs(tx.amountCents));
  return [...totals].map(([name, cents]) => ({ name, cents })).sort((a, b) => b.cents - a.cents);
}

const sum = (lines: PnlLine[]) => lines.reduce((total, line) => total + line.cents, 0);

/** Income statement from the bank movements of a window, split by the owner's categories. */
export function profitAndLoss(transactions: Transaction[], from: Day, to: Day) {
  const rows = inRange(transactions, from, to);
  const revenue = byCategory(rows, "income");
  const cost = byCategory(rows, "cost");
  const opex = byCategory(rows, "opex");
  const revenueCents = sum(revenue);
  const grossCents = revenueCents - sum(cost);
  const netCents = grossCents - sum(opex);
  return {
    revenue,
    cost,
    opex,
    revenueCents,
    costCents: sum(cost),
    grossCents,
    opexCents: sum(opex),
    netCents,
    grossMarginBps: marginBps(grossCents, revenueCents),
    netMarginBps: marginBps(netCents, revenueCents),
  };
}

export type ProfitAndLoss = ReturnType<typeof profitAndLoss>;

/** This window and the same-length window right before it. */
export function pnlWindows(today: Day, days: number) {
  const from = addDays(today, -(days - 1));
  return { from, to: today, previousFrom: addDays(from, -days), previousTo: addDays(from, -1) };
}

/** Percent change in basis points, or null when there is nothing to compare with. */
export function changeBps(current: number, previous: number): number | null {
  if (previous === 0) return null;
  return Math.round(((current - previous) * 10_000) / Math.abs(previous));
}

const MONTHS = ["ene", "feb", "mar", "abr", "may", "jun", "jul", "ago", "sep", "oct", "nov", "dic"];

/** Money in and out per calendar month, from the first month with bank data up to this month, at most the last `limit` months. */
export function monthlyFlows(transactions: Transaction[], today: Day, limit = 6) {
  const upto = transactions.filter((tx) => tx.day <= today);
  if (!upto.length) return [];
  const first = upto.reduce((min, tx) => (tx.day < min ? tx.day : min), today).slice(0, 7);
  const months: string[] = [];
  for (let [year, month] = today.slice(0, 7).split("-").map(Number); months.length < limit; month -= 1) {
    if (month === 0) {
      month = 12;
      year -= 1;
    }
    const key = `${year}-${String(month).padStart(2, "0")}`;
    if (key < first) break;
    months.unshift(key);
  }
  return months.map((key) => {
    const rows = upto.filter((tx) => tx.day.startsWith(key));
    const inCents = rows.filter((tx) => tx.amountCents > 0).reduce((total, tx) => total + tx.amountCents, 0);
    const outCents = rows.filter((tx) => tx.amountCents < 0).reduce((total, tx) => total - tx.amountCents, 0);
    return { month: key, label: MONTHS[Number(key.slice(5, 7)) - 1], inCents, outCents };
  });
}

function ranking(rows: Transaction[], limit: number) {
  const totals = new Map<string, { cents: number; category: string }>();
  for (const tx of rows) {
    const row = totals.get(tx.merchant) ?? { cents: 0, category: tx.category };
    row.cents += Math.abs(tx.amountCents);
    totals.set(tx.merchant, row);
  }
  const all = [...totals].map(([name, row]) => ({ name, ...row })).sort((a, b) => b.cents - a.cents);
  const total = all.reduce((acc, row) => acc + row.cents, 0);
  return all.slice(0, limit).map((row) => ({ ...row, shareBps: total ? Math.round((row.cents * 10_000) / total) : 0 }));
}

export function topCustomers(transactions: Transaction[], from: Day, to: Day, limit = 5) {
  return ranking(inRange(transactions, from, to).filter((tx) => tx.amountCents > 0), limit);
}

export function topExpenses(transactions: Transaction[], from: Day, to: Day, limit = 5) {
  return ranking(inRange(transactions, from, to).filter((tx) => tx.amountCents < 0), limit);
}
