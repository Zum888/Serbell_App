import type { AppState } from "@/lib/mobile/store";
import { invoiceTotals, NY_SALES_TAX } from "@/lib/mobile/invoicing";

export { NY_SALES_TAX };

/** Tax already inside a total that includes it, rounded to the cent. */
export function taxIncluded(totalCents: number, rate: number) {
  return totalCents - Math.round(totalCents / (1 + rate));
}

/** Sales tax recorded in the app: paid on purchases (tickets and expenses) and charged on issued invoices. */
export function salesTaxSummary(app: Pick<AppState, "captures" | "expenses" | "invoices">) {
  const captures = app.captures.filter((capture) => capture.status !== "ilegible" && (capture.reading?.taxCents ?? 0) > 0);
  const expenses = app.expenses.filter((expense) => (expense.taxCents ?? 0) > 0);
  const invoices = app.invoices.map((invoice) => invoiceTotals(invoice.lines, invoice.taxRate).taxCents).filter((cents) => cents > 0);
  return {
    paidCents: captures.reduce((sum, capture) => sum + (capture.reading?.taxCents ?? 0), 0) + expenses.reduce((sum, expense) => sum + (expense.taxCents ?? 0), 0),
    paidCount: captures.length + expenses.length,
    chargedCents: invoices.reduce((sum, cents) => sum + cents, 0),
    chargedCount: invoices.length,
  };
}
