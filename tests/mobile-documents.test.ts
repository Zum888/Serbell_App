import { describe, expect, it } from "vitest";
import { docState, type VaultItem } from "@/components/mobile/vault";

const doc = (patch: Partial<VaultItem>): VaultItem => ({
  id: "d1",
  type: "ticket",
  title: "Materiales",
  party: "Home Depot",
  day: "2026-12-10",
  amountCents: 12_500,
  projectName: null,
  category: null,
  status: "conciliado",
  transactionId: null,
  preview: null,
  source: "demo",
  note: null,
  ...patch,
});

describe("document state", () => {
  it("separates money owed to you from money you owe instead of a shared 'pending'", () => {
    expect(docState(doc({ type: "invoice", status: "pendiente" })).label).toBe("Por cobrar");
    expect(docState(doc({ type: "bill", status: "pendiente" })).label).toBe("Por pagar");
    expect(docState(doc({ type: "invoice", status: "conciliado" })).label).toBe("Cobrada");
    expect(docState(doc({ type: "bill", status: "conciliado" })).label).toBe("Pagada");
  });

  it("only asks for action on photos and expenses that still need the owner", () => {
    expect(docState(doc({ type: "capture", status: "pendiente" }))).toMatchObject({ label: "Sin ligar", needsAction: true });
    expect(docState(doc({ type: "capture", status: "ilegible" }))).toMatchObject({ label: "Foto ilegible", needsAction: true });
    expect(docState(doc({ type: "expense", status: "pendiente" }))).toMatchObject({ label: "Falta comprobante", needsAction: true });
    expect(docState(doc({ type: "capture", status: "conciliado", transactionId: "tx1" }))).toMatchObject({ label: "Ligado al banco", needsAction: false });
    expect(docState(doc({ type: "invoice", status: "pendiente" })).needsAction).toBe(false);
    expect(docState(doc({ type: "contract", status: "archivado" }))).toMatchObject({ label: null, needsAction: false });
  });
});
