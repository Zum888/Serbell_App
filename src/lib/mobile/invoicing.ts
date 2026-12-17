import { addDays, type Day } from "@/lib/mobile/dates";
import type { Invoice, Project } from "@/lib/mobile/demo";


export type InvoiceLine = { description: string; quantity: number; unitCents: number };

/** An invoice the owner created in the app. It lives only in the browser, like the rest of the demo. */
export type IssuedInvoice = {
  id: string;
  number: string;
  customer: string;
  customerEmail: string;
  projectId: string | null;
  issuedOn: Day;
  termsDays: number;
  lines: InvoiceLine[];
  taxRate: number;
  notes: string;
};

export type InvoiceDraft = Omit<IssuedInvoice, "id" | "number">;

export const TERMS = [
  { days: 0, label: "Al recibir" },
  { days: 15, label: "15 días" },
  { days: 30, label: "30 días" },
] as const;

/** New York City combined sales tax: 4% state + 4.5% city + 0.375% MCTD. */
export const NY_SALES_TAX = 0.08875;

export const TAX_OPTIONS = [
  { rate: 0, label: "Sin impuesto" },
  { rate: NY_SALES_TAX, label: "8.875% NY" },
] as const;

/** Fictitious billing contacts for the demo customers. */
const CUSTOMER_EMAILS: Record<string, string> = {
  "Hudson Yards Homes": "ap@hudsonyardshomes.example",
  "Brooklyn Family Trust": "pagos@brooklynfamilytrust.example",
  "Queens Dental Group": "office@queensdental.example",
  "Park Slope Residence": "owner@parksloperesidence.example",
};

export function newInvoiceId() {
  return `inv_app_${Date.now().toString(36)}`;
}

export function lineCents(line: InvoiceLine) {
  return Math.round(line.quantity * line.unitCents);
}

export function invoiceTotals(lines: InvoiceLine[], taxRate: number) {
  const subtotalCents = lines.reduce((sum, line) => sum + lineCents(line), 0);
  const taxCents = Math.round(subtotalCents * taxRate);
  return { subtotalCents, taxCents, totalCents: subtotalCents + taxCents };
}

export function nextInvoiceNumber(numbers: string[]) {
  const used = numbers.map((number) => Number(/^INV-(\d+)$/.exec(number)?.[1] ?? 0));
  return `INV-${Math.max(1000, ...used) + 1}`;
}

export function invoiceDueOn(draft: Pick<InvoiceDraft, "issuedOn" | "termsDays">) {
  return addDays(draft.issuedOn, draft.termsDays);
}

export function customerEmail(customer: string) {
  return CUSTOMER_EMAILS[customer] ?? "";
}

/** Customers the owner already bills, from projects first and then past invoices. */
export function knownCustomers(projects: Project[], invoices: Invoice[]) {
  return [...new Set([...projects.map((project) => project.customer), ...invoices.map((invoice) => invoice.customer)])];
}

/** Everything that would stop an invoice from being issued, in the order the form shows it. */
export function invoiceProblems(draft: InvoiceDraft): string[] {
  const problems: string[] = [];
  if (!draft.customer.trim()) problems.push("Elige o escribe el cliente.");
  if (draft.customerEmail.trim() && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(draft.customerEmail.trim())) problems.push("Revisa el correo del cliente.");
  if (!draft.issuedOn) problems.push("Elige la fecha de la factura.");
  const lines = draft.lines.filter((line) => line.description.trim() || line.unitCents);
  if (lines.length === 0) problems.push("Agrega al menos un concepto.");
  if (lines.some((line) => !line.description.trim())) problems.push("Cada concepto necesita una descripción.");
  if (lines.some((line) => !(line.quantity > 0))) problems.push("La cantidad debe ser mayor a cero.");
  if (lines.some((line) => !(line.unitCents > 0))) problems.push("Cada concepto necesita un precio mayor a cero.");
  return problems;
}

/** Drops empty rows so the saved invoice only has what the owner filled in. */
export function cleanLines(lines: InvoiceLine[]) {
  return lines.filter((line) => line.description.trim() || line.unitCents).map((line) => ({ ...line, description: line.description.trim() }));
}

/** How an issued invoice counts in receivables: open for its full total until a payment arrives. */
export function toReceivable(invoice: IssuedInvoice): Invoice {
  return {
    id: invoice.id,
    number: invoice.number,
    customer: invoice.customer,
    projectId: invoice.projectId,
    issuedOn: invoice.issuedOn,
    dueOn: invoiceDueOn(invoice),
    totalCents: invoiceTotals(invoice.lines, invoice.taxRate).totalCents,
    paidCents: 0,
  };
}

/** Prefilled so the demo can issue an invoice without typing; every field stays editable. */
export function demoDraft(projects: Project[], today: Day): InvoiceDraft {
  const project = projects.find((item) => item.id === "prj_casa_x") ?? projects[0];
  const customer = project?.customer ?? "Hudson Yards Homes";
  return {
    customer,
    customerEmail: customerEmail(customer),
    projectId: project?.id ?? null,
    issuedOn: today,
    termsDays: 15,
    lines: [
      { description: "Excavación y nivelación del terreno", quantity: 1, unitCents: 450_000 },
      { description: "Tubería y equipo de filtración instalados", quantity: 1, unitCents: 620_000 },
      { description: "Mano de obra (horas)", quantity: 32, unitCents: 8_500 },
    ],
    taxRate: 0,
    notes: "Pago por transferencia ACH o cheque a nombre de Constructora New York. Gracias por su confianza.",
  };
}
