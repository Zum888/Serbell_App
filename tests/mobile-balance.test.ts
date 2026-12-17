import { describe, expect, it } from "vitest";
import { balanceSheet } from "@/lib/mobile/balance";
import { applyTxEdits, DEFAULT_CATEGORIES } from "@/lib/mobile/categories";
import { buildDemo } from "@/lib/mobile/demo";

const TODAY = "2026-12-16";
const demo = buildDemo(TODAY);
const input = { ...demo, categories: DEFAULT_CATEGORIES, taxOwedCents: 0 };

describe("balance sheet", () => {
  const sheet = balanceSheet(input, TODAY);

  it("adds banks and open invoices as current assets, and classified purchases as fixed assets", () => {
    expect(sheet.assets.currentCents).toBe(8_425_000 + 3_240_000);
    expect(sheet.assets.fixed).toEqual([{ id: "cat:Equipo y maquinaria", name: "Equipo y maquinaria", cents: 2_850_000, detail: "1 movimiento" }]);
    expect(sheet.assets.totalCents).toBe(14_515_000);
  });

  it("splits what is owed into short term and loans, net of what was already paid", () => {
    expect(sheet.liabilities.shortTermCents).toBe(1_860_000 + 428_000);
    expect(sheet.liabilities.longTerm.map((line) => [line.name, line.cents])).toEqual([["Préstamos", 4_000_000 - 85_000]]);
    expect(sheet.liabilities.totalCents).toBe(6_203_000);
  });

  it("always balances, with owner draws and the year's profit inside equity", () => {
    expect(sheet.assets.totalCents).toBe(sheet.liabilities.totalCents + sheet.equity.totalCents);
    const lines = Object.fromEntries(sheet.equity.lines.map((line) => [line.name, line.cents]));
    expect(lines["Retiro del dueño"]).toBe(-300_000);
    expect(lines["Utilidad de 2026"]).toBe(3_093_500);
    expect(sheet.equity.lines.reduce((total, line) => total + line.cents, 0)).toBe(sheet.equity.totalCents);
  });

  it("moves a movement into the balance sheet when the owner reclassifies it", () => {
    const shell = demo.transactions.find((tx) => tx.merchant === "Shell")!;
    const transactions = applyTxEdits(demo.transactions, { [shell.id]: { category: "Vehículos" } }, DEFAULT_CATEGORIES);
    const after = balanceSheet({ ...input, transactions }, TODAY);
    expect(after.assets.fixed.find((line) => line.name === "Vehículos")?.cents).toBe(30_500);
    expect(after.assets.totalCents).toBe(after.liabilities.totalCents + after.equity.totalCents);
  });

  it("shows sales tax collected as owed", () => {
    const withTax = balanceSheet({ ...input, taxOwedCents: 12_345 }, TODAY);
    expect(withTax.liabilities.shortTerm.at(-1)).toMatchObject({ id: "tax", cents: 12_345 });
  });
});
