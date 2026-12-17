import { formatShortDay, type Day } from "@/lib/mobile/dates";
import type { DemoCompany, Invoice } from "@/lib/mobile/demo";
import { openCents } from "@/lib/mobile/finance";
import { customerEmail, invoiceTotals, knownCustomers, nextInvoiceNumber, type InvoiceDraft } from "@/lib/mobile/invoicing";
import { formatMoney } from "@/lib/mobile/money";
import { matchReading } from "@/lib/mobile/sample-receipts";
import type { Capture } from "@/lib/mobile/store";

export type InvoiceCard = { kind: "invoice"; number: string; draft: InvoiceDraft; status: "draft" | "issued" | "undone"; invoiceId?: string };
export type LinkCard = { kind: "link"; captureId: string; transactionId: string; title: string; detail: string; status: "pending" | "linked" | "undone" };
export type ReminderCard = { kind: "reminder"; customer: string; detail: string; text: string };
export type ChatCard = InvoiceCard | LinkCard | ReminderCard;

/** What the chat knows besides the company's books. */
export type ChatContext = { captures: Capture[]; ownerName: string };

export const NO_CONTEXT: ChatContext = { captures: [], ownerName: "" };

function normalize(text: string): string {
  return text.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "");
}

export function isInvoiceRequest(question: string): boolean {
  return /\b(facturale|facturarle|facturar a|cobrale)\b|\b(haz|hazme|crea|creame|genera|emite|emiteme|manda)\s+(una\s+|la\s+)?factura\b/.test(normalize(question));
}

/** Amount in cents from text like "$13,420", "13420.50" or "5 mil". */
export function parseAmountCents(question: string): number | null {
  const match = normalize(question).match(/\$?\s*(\d[\d,]*(?:\.\d{1,2})?)\s*(mil\b|k\b)?/);
  if (!match) return null;
  const value = Number(match[1].replace(/,/g, ""));
  if (!Number.isFinite(value) || value <= 0) return null;
  return Math.round(value * (match[2] ? 1000 : 1) * 100);
}

function findCustomer(question: string, customers: string[]): string | null {
  const q = normalize(question);
  return customers.find((name) => normalize(name).split(/\s+/).some((word) => word.length >= 4 && new RegExp(`\\b${word}\\b`).test(q))) ?? null;
}

function findConcept(question: string): string | null {
  const parts = question.split(/\s+por\s+/i).slice(1).reverse();
  const text = parts.find((part) => !/^\$?\s*\d/.test(part.trim()));
  if (!text) return null;
  const clean = text.replace(/^(la|el|los|las)\s+/i, "").replace(/[.?!¿¡]+$/g, "").trim();
  return clean ? clean.charAt(0).toUpperCase() + clean.slice(1) : null;
}

export type InvoiceRequest = { customer: string | null; amountCents: number | null; concept: string | null; customers: string[] };

export function parseInvoiceRequest(question: string, company: Pick<DemoCompany, "projects" | "invoices">): InvoiceRequest {
  const customers = knownCustomers(company.projects, company.invoices);
  return { customer: findCustomer(question, customers), amountCents: parseAmountCents(question), concept: findConcept(question), customers };
}

/** One-line draft from a spoken request: same totals and numbering as the invoice form. */
export function invoiceCardFrom(request: InvoiceRequest, company: Pick<DemoCompany, "projects" | "invoices" | "legalName">, today: Day): InvoiceCard | null {
  if (!request.customer || !request.amountCents) return null;
  const project = company.projects.find((item) => item.customer === request.customer) ?? null;
  return {
    kind: "invoice",
    number: nextInvoiceNumber(company.invoices.map((invoice) => invoice.number)),
    status: "draft",
    draft: {
      customer: request.customer,
      customerEmail: customerEmail(request.customer),
      projectId: project?.id ?? null,
      issuedOn: today,
      termsDays: 15,
      lines: [{ description: request.concept ?? (project ? `Avance de obra · ${project.name}` : "Servicios de construcción"), quantity: 1, unitCents: request.amountCents }],
      taxRate: 0,
      notes: `Pago por transferencia ACH o cheque a nombre de ${company.legalName}. Gracias por su confianza.`,
    },
  };
}

export function invoiceCardTotal(card: InvoiceCard): number {
  return invoiceTotals(card.draft.lines, card.draft.taxRate).totalCents;
}

/** Saved tickets that match exactly one bank purchase and are not linked yet. */
export function linkCards(captures: Capture[], company: Pick<DemoCompany, "transactions" | "currency">): LinkCard[] {
  const taken = new Set(captures.map((capture) => capture.transactionId).filter(Boolean));
  const cards: LinkCard[] = [];
  for (const capture of captures) {
    if (capture.status === "ilegible" || capture.transactionId || !capture.reading) continue;
    const match = matchReading(capture.reading, company.transactions).exact;
    if (!match || taken.has(match.id)) continue;
    taken.add(match.id);
    cards.push({
      kind: "link",
      captureId: capture.id,
      transactionId: match.id,
      title: `Ticket de ${capture.reading.merchant} · ${formatMoney(capture.reading.totalCents, company.currency)}`,
      detail: `Coincide con tu compra del ${formatShortDay(match.day)}`,
      status: "pending",
    });
  }
  return cards;
}

export function reminderMessage(invoice: Invoice, sender: Pick<DemoCompany, "currency" | "legalName"> & { ownerName: string }): string {
  return `Hola, ${invoice.customer}. Les recordamos que la factura ${invoice.number} por ${formatMoney(openCents(invoice), sender.currency)} venció el ${formatShortDay(invoice.dueOn)}. ¿Nos confirman la fecha de pago? Gracias, ${sender.ownerName} · ${sender.legalName}`;
}

export function reminderCards(company: Pick<DemoCompany, "invoices" | "currency" | "legalName">, ownerName: string, today: Day): ReminderCard[] {
  return company.invoices
    .filter((invoice) => openCents(invoice) > 0 && invoice.dueOn < today)
    .sort((a, b) => openCents(b) - openCents(a))
    .map((invoice) => ({
      kind: "reminder",
      customer: invoice.customer,
      detail: `${invoice.number} · ${formatMoney(openCents(invoice), company.currency)} vencido`,
      text: reminderMessage(invoice, { currency: company.currency, ownerName, legalName: company.legalName }),
    }));
}
