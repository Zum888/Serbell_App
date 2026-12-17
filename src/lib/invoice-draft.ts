export type InvoiceLine = { description: string; quantity: number; unitCents: number };

export type InvoiceDraft = {
  customer: string;
  customerEmail: string;
  issuedOn: string;
  termsDays: number;
  taxRate: number;
  notes: string;
  lines: InvoiceLine[];
};

export const TERMS = [
  { days: 0, label: "Al recibir" },
  { days: 15, label: "Net 15" },
  { days: 30, label: "Net 30" },
  { days: 45, label: "Net 45" },
  { days: 60, label: "Net 60" },
] as const;

export const TAX_OPTIONS = [
  { rate: 0, label: "Sin impuesto" },
  { rate: 6.25, label: "6.25%" },
  { rate: 8.25, label: "8.25%" },
] as const;

export function lineCents(line: InvoiceLine) {
  return Math.round(line.quantity * line.unitCents);
}

export function cleanLines(lines: InvoiceLine[]) {
  return lines
    .map((line) => ({ ...line, description: line.description.trim() }))
    .filter((line) => line.description && line.quantity > 0 && line.unitCents > 0);
}

export function invoiceTotals(lines: InvoiceLine[], taxRate: number) {
  const subtotalCents = lines.reduce((sum, line) => sum + lineCents(line), 0);
  const taxCents = Math.round((subtotalCents * taxRate) / 100);
  return { subtotalCents, taxCents, totalCents: subtotalCents + taxCents };
}

export function addDays(day: string, days: number) {
  const date = new Date(`${day}T12:00:00Z`);
  date.setUTCDate(date.getUTCDate() + days);
  return date.toISOString().slice(0, 10);
}

/** Field problems in the order they appear on the sheet; empty when the invoice can be issued. */
export function invoiceProblems(draft: InvoiceDraft) {
  const problems: { field: string; message: string }[] = [];
  if (draft.customer.trim().length < 2) problems.push({ field: "customer", message: "Escribe a quién le facturas." });
  if (draft.customerEmail.trim() && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(draft.customerEmail.trim())) {
    problems.push({ field: "email", message: "Revisa el correo del cliente." });
  }
  if (!/^\d{4}-\d{2}-\d{2}$/.test(draft.issuedOn)) problems.push({ field: "issuedOn", message: "Elige la fecha de emisión." });
  if (!cleanLines(draft.lines).length) problems.push({ field: "lines", message: "Agrega al menos un concepto con cantidad y precio." });
  if (!TERMS.some((term) => term.days === draft.termsDays)) problems.push({ field: "terms", message: "Elige los términos de pago." });
  if (!TAX_OPTIONS.some((option) => option.rate === draft.taxRate)) problems.push({ field: "tax", message: "Elige el impuesto." });
  return problems;
}

export function nextInvoiceNumber(numbers: string[]) {
  const highest = numbers.reduce((max, number) => Math.max(max, Number(/(\d+)\s*$/.exec(number)?.[1] ?? 0)), 0);
  return `FAC-${highest + 1}`;
}

export function parseDraft(raw: string): InvoiceDraft | null {
  try {
    const value = JSON.parse(raw) as Partial<InvoiceDraft>;
    if (!value || typeof value !== "object" || !Array.isArray(value.lines)) return null;
    return {
      customer: String(value.customer ?? ""),
      customerEmail: String(value.customerEmail ?? ""),
      issuedOn: String(value.issuedOn ?? ""),
      termsDays: Number(value.termsDays),
      taxRate: Number(value.taxRate),
      notes: String(value.notes ?? "").slice(0, 600),
      lines: value.lines.slice(0, 30).map((line) => ({
        description: String(line?.description ?? "").slice(0, 160),
        quantity: Number(line?.quantity) || 0,
        unitCents: Math.round(Number(line?.unitCents) || 0),
      })),
    };
  } catch {
    return null;
  }
}
