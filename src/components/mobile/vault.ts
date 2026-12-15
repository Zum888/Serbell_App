"use client";

import type { ActiveCompany } from "@/components/mobile/use-company";
import type { DocType } from "@/lib/mobile/demo";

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
};

export const TYPE_LABEL: Record<VaultItem["type"], string> = {
  invoice: "Invoice emitida",
  bill: "Bill recibido",
  ticket: "Ticket",
  statement: "Estado de cuenta",
  contract: "Contrato",
  quote: "Cotización",
  capture: "Comprobante capturado",
  expense: "Gasto manual",
};

export const STATUS_LABEL: Record<VaultItem["status"], string> = {
  conciliado: "Conciliado",
  pendiente: "Pendiente de revisión",
  sin_movimiento: "Sin movimiento",
  archivado: "Archivado",
  ilegible: "Ilegible",
};

export function vaultItems(company: ActiveCompany): VaultItem[] {
  const project = new Map(company.projects.map((item) => [item.id, item.name]));
  const tx = new Map(company.transactions.map((item) => [item.id, item]));
  const captures: VaultItem[] = company.app.captures.map((capture) => {
    const linked = capture.transactionId ? tx.get(capture.transactionId) : undefined;
    return {
      id: capture.id,
      type: "capture",
      title: linked ? linked.category : capture.kind === "pdf" ? "Documento PDF" : "Foto de comprobante",
      party: linked?.merchant ?? capture.fileName,
      day: capture.savedAt.slice(0, 10),
      amountCents: linked ? -linked.amountCents : null,
      projectName: linked?.projectId ? project.get(linked.projectId) ?? null : null,
      category: linked?.category ?? null,
      status: capture.status === "ilegible" ? "ilegible" : linked ? "conciliado" : "pendiente",
      transactionId: capture.transactionId,
      preview: capture.preview,
      source: "captura",
      note: linked ? null : "La lectura automática (OCR) aún no está conectada en la demo.",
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
    note: expense.paidWith === "personal" ? "Pagado con tarjeta personal: posible reembolso. Tu contador confirma el tratamiento." : "Falta el comprobante.",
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
  return [...captures, ...expenses, ...demo];
}
