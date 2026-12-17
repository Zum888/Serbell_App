"use client";

import type { ActiveCompany } from "@/components/mobile/use-company";
import type { DocType } from "@/lib/mobile/demo";
import { invoiceTotals } from "@/lib/mobile/invoicing";
import { receiptDay, sampleById, totalCents } from "@/lib/mobile/sample-receipts";

export type VaultItem = {
  id: string;
  type: DocType | "capture" | "expense";
  title: string;
  party: string;
  day: string;
  amountCents: number | null;
  projectName: string | null;
  category: string | null;
  status: "conciliado" | "pendiente" | "sin_movimiento" | "archivado" | "ilegible";
  transactionId: string | null;
  preview: string | null;
  source: "demo" | "captura" | "manual";
  note: string | null;
  sampleId?: string;
  fileName?: string;
  invoiceId?: string;
  /** Sales tax inside amountCents when it is known; demo documents do not carry it. */
  taxCents?: number;
};

export const TYPE_LABEL: Record<VaultItem["type"], string> = {
  invoice: "Factura a cliente",
  bill: "Factura de proveedor",
  ticket: "Ticket",
  statement: "Estado de cuenta",
  contract: "Contrato",
  quote: "Cotización",
  capture: "Comprobante",
  expense: "Gasto manual",
};

export type DocState = {
  label: string | null;
  tone: "error" | "warning" | "positive" | "muted";
  needsAction: boolean;
  summary: string;
};

/** What a document is waiting for, in the owner's words rather than an internal status. */
export function docState(item: VaultItem): DocState {
  if (item.status === "ilegible") return { label: "Foto ilegible", tone: "error", needsAction: true, summary: "No se alcanza a leer. Toma otra foto con más luz." };
  if (item.type === "expense") return { label: "Falta comprobante", tone: "warning", needsAction: true, summary: "Registraste el gasto, pero falta la foto del ticket." };
  if (item.type === "capture" && !item.transactionId) return { label: "Sin ligar", tone: "warning", needsAction: true, summary: "Falta decirme de qué compra del banco es." };
  if (item.type === "invoice") {
    return item.status === "conciliado"
      ? { label: "Cobrada", tone: "positive", needsAction: false, summary: "Tu cliente ya la pagó completa." }
      : { label: "Por cobrar", tone: "muted", needsAction: false, summary: "Tu cliente todavía no la paga completa." };
  }
  if (item.type === "bill") {
    return item.status === "conciliado"
      ? { label: "Pagada", tone: "positive", needsAction: false, summary: "Ya la pagaste." }
      : { label: "Por pagar", tone: "muted", needsAction: false, summary: "Todavía no la pagas." };
  }
  if (item.transactionId) return { label: "Ligado al banco", tone: "positive", needsAction: false, summary: "Está ligado a su movimiento del banco." };
  return { label: null, tone: "muted", needsAction: false, summary: "Guardado para consulta." };
}

export function vaultItems(company: ActiveCompany): VaultItem[] {
  const project = new Map(company.projects.map((item) => [item.id, item.name]));
  const tx = new Map(company.transactions.map((item) => [item.id, item]));
  const captures: VaultItem[] = company.app.captures.map((capture) => {
    const linked = capture.transactionId ? tx.get(capture.transactionId) : undefined;
    const sample = sampleById(capture.sampleId);
    const reading = capture.reading;
    const category = reading?.category ?? linked?.category ?? null;
    return {
      id: capture.id,
      type: "capture",
      title: category && (linked || reading) ? category : capture.kind === "pdf" ? "PDF" : "Foto",
      party: reading?.merchant || linked?.merchant || sample?.merchant || capture.fileName,
      day: reading?.day ?? (sample ? receiptDay(sample, company.transactions, company.today) : capture.savedAt.slice(0, 10)),
      amountCents: reading ? reading.totalCents : linked ? -linked.amountCents : sample ? totalCents(sample) : null,
      projectName: linked?.projectId ? project.get(linked.projectId) ?? null : null,
      category,
      status: capture.status === "ilegible" ? "ilegible" : linked ? "conciliado" : "pendiente",
      transactionId: capture.transactionId,
      preview: capture.preview,
      source: "captura",
      note: linked || sample || reading ? null : "La lectura automática (OCR) aún no está conectada en la demo.",
      sampleId: capture.sampleId,
      fileName: capture.fileName,
      taxCents: reading?.taxCents,
    };
  });
  const expenses: VaultItem[] = company.app.expenses.map((expense) => ({
    id: expense.id,
    type: "expense",
    title: expense.category,
    party: expense.vendor,
    day: expense.day,
    amountCents: expense.amountCents,
    projectName: null,
    category: expense.category,
    status: "pendiente",
    transactionId: null,
    preview: null,
    source: "manual",
    taxCents: expense.taxCents,
    note: expense.paidWith === "personal" ? "Pagado con tarjeta personal: posible reembolso. Tu contador confirma el tratamiento." : "Falta el comprobante.",
  }));
  const issued: VaultItem[] = company.app.invoices.map((invoice) => ({
    id: `doc_${invoice.id}`,
    type: "invoice",
    title: invoice.number,
    party: invoice.customer,
    day: invoice.issuedOn,
    amountCents: invoiceTotals(invoice.lines, invoice.taxRate).totalCents,
    projectName: invoice.projectId ? project.get(invoice.projectId) ?? null : null,
    category: "Ingresos por obra",
    status: "pendiente",
    transactionId: null,
    preview: null,
    source: "manual",
    note: null,
    invoiceId: invoice.id,
    taxCents: invoiceTotals(invoice.lines, invoice.taxRate).taxCents,
  }));
  const demo: VaultItem[] = company.documents.map((document) => ({
    id: document.id,
    type: document.type,
    title: document.title,
    party: document.party,
    day: document.day,
    amountCents: document.amountCents,
    projectName: document.projectId ? project.get(document.projectId) ?? null : null,
    category: document.category,
    status: document.status,
    transactionId: document.transactionId,
    preview: null,
    source: "demo",
    note: null,
  }));
  return [...issued, ...captures, ...expenses, ...demo];
}
