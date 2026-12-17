export type Currency = "USD" | "MXN";

const LOCALE: Record<Currency, string> = { USD: "en-US", MXN: "es-MX" };

export function formatMoney(cents: number, currency: Currency = "USD"): string {
  const whole = cents % 100 === 0;
  return new Intl.NumberFormat(LOCALE[currency], {
    style: "currency",
    currency,
    currencyDisplay: "narrowSymbol",
    minimumFractionDigits: whole ? 0 : 2,
    maximumFractionDigits: whole ? 0 : 2,
  }).format(cents / 100);
}

export function formatSignedMoney(cents: number, currency: Currency = "USD"): string {
  if (cents === 0) return formatMoney(0, currency);
  return `${cents > 0 ? "+" : "−"}${formatMoney(Math.abs(cents), currency)}`;
}

/** Margin in basis points (1550 = 15.5%), rounded half away from zero. */
export function marginBps(profitCents: number, revenueCents: number): number | null {
  if (revenueCents <= 0) return null;
  return Math.round((profitCents * 10_000) / revenueCents);
}

export function formatBps(bps: number | null): string {
  if (bps === null) return "—";
  const value = bps / 100;
  return `${Number.isInteger(value) ? value.toFixed(0) : value.toFixed(1)}%`;
}
