import { addDays, type Day } from "@/lib/mobile/dates";
import type { Transaction, TxKind } from "@/lib/mobile/demo";
import { marginBps } from "@/lib/mobile/money";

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

/** Percent change in basis points, or null when there is nothing to compare with. */
export function changeBps(current: number, previous: number): number | null {
  if (previous === 0) return null;
  return Math.round(((current - previous) * 10_000) / Math.abs(previous));
}

const MONTHS = ["ene", "feb", "mar", "abr", "may", "jun", "jul", "ago", "sep", "oct", "nov", "dic"];

/** Income and spending (costs plus business expenses) per calendar month, from the first month with bank data up to this month, at most the last `limit` months. */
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
    const inCents = rows.filter((tx) => tx.kind === "income").reduce((total, tx) => total + Math.abs(tx.amountCents), 0);
    const outCents = rows.filter((tx) => tx.kind === "cost" || tx.kind === "opex").reduce((total, tx) => total + Math.abs(tx.amountCents), 0);
    return { month: key, label: MONTHS[Number(key.slice(5, 7)) - 1], inCents, outCents };
  });
}

/** Income and spending in equal consecutive slices ending on `to`, oldest first. Same kinds as the P&L. */
export function flowBuckets(transactions: Transaction[], to: Day, days = 30, slices = 5) {
  const size = Math.floor(days / slices);
  return Array.from({ length: slices }, (_, index) => {
    const end = addDays(to, -size * (slices - 1 - index));
    const start = addDays(end, -(size - 1));
    const rows = inRange(transactions, start, end);
    const inCents = rows.filter((tx) => tx.kind === "income").reduce((total, tx) => total + Math.abs(tx.amountCents), 0);
    const outCents = rows.filter((tx) => tx.kind === "cost" || tx.kind === "opex").reduce((total, tx) => total + Math.abs(tx.amountCents), 0);
    return { from: start, to: end, inCents, outCents };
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

export function topExpenses(transactions: Transaction[], from: Day, to: Day, limit = 5) {
  return ranking(inRange(transactions, from, to).filter((tx) => tx.kind === "cost" || tx.kind === "opex"), limit);
}

export function topCustomers(transactions: Transaction[], from: Day, to: Day, limit = 5) {
  return ranking(inRange(transactions, from, to).filter((tx) => tx.kind === "income"), limit);
}

export const MONTH_NAMES = ["enero", "febrero", "marzo", "abril", "mayo", "junio", "julio", "agosto", "septiembre", "octubre", "noviembre", "diciembre"];

/** A calendar month up to today, and the same days of the month before so a month in progress compares fairly. */
export function monthWindows(month: string, today: Day) {
  const [year, index] = month.split("-").map(Number);
  const lastDay = new Date(Date.UTC(year, index, 0)).getUTCDate();
  const partial = today.startsWith(month);
  const days = partial ? Number(today.slice(8, 10)) : lastDay;
  const prevYear = index === 1 ? year - 1 : year;
  const prevIndex = index === 1 ? 12 : index - 1;
  const prevKey = `${prevYear}-${String(prevIndex).padStart(2, "0")}`;
  const prevLast = new Date(Date.UTC(prevYear, prevIndex, 0)).getUTCDate();
  const pad = (n: number) => String(n).padStart(2, "0");
  return {
    from: `${month}-01` as Day,
    to: `${month}-${pad(days)}` as Day,
    previousFrom: `${prevKey}-01` as Day,
    previousTo: `${prevKey}-${pad(Math.min(days, prevLast))}` as Day,
    partial,
    days,
    name: MONTH_NAMES[index - 1],
    previousName: MONTH_NAMES[prevIndex - 1],
  };
}
