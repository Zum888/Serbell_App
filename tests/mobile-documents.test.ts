import { describe, expect, it } from "vitest";
import { docState, type VaultItem } from "@/components/mobile/vault";
import { buildDemo } from "@/lib/mobile/demo";
import { matchReading, matchTransaction, readingOf, SAMPLE_RECEIPTS, subtotalCents, totalCents } from "@/lib/mobile/sample-receipts";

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

describe("correcting a reading", () => {
  const TODAY = "2026-12-15";
  const demo = buildDemo(TODAY);
  const shell = SAMPLE_RECEIPTS.find((receipt) => receipt.merchant === "Shell")!;

  it("flags the faded total and finds no purchase until it is fixed", () => {
    const { reading, doubtful } = readingOf(shell, demo.transactions, TODAY);
    expect(doubtful).toEqual(["totalCents"]);
    expect(reading.totalCents).toBe(36_500);
    expect(matchReading(reading, demo.transactions).exact).toBeUndefined();
    expect(matchReading({ ...reading, totalCents: 30_500 }, demo.transactions).exact?.merchant).toBe("Shell");
  });

  it("matches the merchant loosely but the amount exactly", () => {
    const base = { day: TODAY, category: "Materiales" };
    expect(matchReading({ ...base, merchant: "THE HOME DEPOT #6177", totalCents: 78_000 }, demo.transactions).exact?.merchant).toBe("Home Depot");
    expect(matchReading({ ...base, merchant: "home depot", totalCents: 78_000 }, demo.transactions).exact?.amountCents).toBe(-78_000);
    expect(matchReading({ ...base, merchant: "Home Depot", totalCents: 78_001 }, demo.transactions).exact).toBeUndefined();
  });

  it("keeps the purchase a document is already linked to among the options", () => {
    const linked = demo.transactions.map((tx) => (tx.merchant === "Lowe's" ? { ...tx, hasReceipt: true } : tx));
    const lowes = linked.find((tx) => tx.merchant === "Lowe's")!;
    const reading = { merchant: "Lowe's", day: TODAY, totalCents: 64_500, category: "Materiales" };
    expect(matchReading(reading, linked).exact).toBeUndefined();
    expect(matchReading(reading, linked, lowes.id).exact?.id).toBe(lowes.id);
  });
});
