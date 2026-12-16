import { describe, expect, it } from "vitest";
import { docState, type VaultItem } from "@/components/mobile/vault";
import { buildDemo } from "@/lib/mobile/demo";
import { matchTransaction, SAMPLE_RECEIPTS, subtotalCents, totalCents } from "@/lib/mobile/sample-receipts";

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

describe("sample receipts", () => {
  const demo = buildDemo("2026-12-15");

  it("add up to the cent and match a bank purchase that has no receipt", () => {
    for (const receipt of SAMPLE_RECEIPTS) {
      const tx = matchTransaction(receipt, demo.transactions);
      expect(tx, receipt.merchant).toBeDefined();
      expect(-tx!.amountCents).toBe(subtotalCents(receipt) + receipt.taxCents);
    }
  });

  it("charge New York sales tax on materials and none on fuel", () => {
    const [homeDepot, lowes, shell] = SAMPLE_RECEIPTS;
    for (const receipt of [homeDepot, lowes]) expect(receipt.taxCents).toBe(Math.round(subtotalCents(receipt) * 0.08875));
    expect(shell.taxCents).toBe(0);
    expect(totalCents(homeDepot)).toBe(78_000);
  });

  it("stop matching once the purchase already has its receipt", () => {
    const linked = demo.transactions.map((tx) => ({ ...tx, hasReceipt: true }));
    expect(matchTransaction(SAMPLE_RECEIPTS[0], linked)).toBeUndefined();
  });
});
