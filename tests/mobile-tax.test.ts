import { describe, expect, it } from "vitest";
import { demoDraft } from "@/lib/mobile/invoicing";
import { buildDemo } from "@/lib/mobile/demo";
import type { Capture, ManualExpense } from "@/lib/mobile/store";
import { NY_SALES_TAX, salesTaxSummary, taxIncluded } from "@/lib/mobile/tax";

const TODAY = "2026-12-15";

const capture = (patch: Partial<Capture>): Capture => ({
  id: "cap",
  fileName: "IMG.jpg",
  kind: "foto",
  savedAt: `${TODAY}T12:00:00.000Z`,
  status: "pendiente",
  preview: null,
  transactionId: null,
  ...patch,
});

describe("sales tax", () => {
  it("backs the NY tax out of a total that already includes it", () => {
    expect(taxIncluded(78_000, NY_SALES_TAX)).toBe(6_358);
    expect(taxIncluded(64_500, NY_SALES_TAX)).toBe(5_258);
    expect(taxIncluded(0, NY_SALES_TAX)).toBe(0);
  });

  it("adds tax paid on tickets and expenses and tax charged on invoices", () => {
    const expense: ManualExpense = { id: "e", vendor: "Shell", amountCents: 10_000, day: TODAY, category: "Combustible", paidWith: "empresa", taxCents: 815 };
    const draft = demoDraft(buildDemo(TODAY).projects, TODAY);
    const summary = salesTaxSummary({
      captures: [
        capture({ reading: { merchant: "Home Depot", day: TODAY, totalCents: 78_000, category: "Materiales", taxCents: 6_358 } }),
        capture({ status: "ilegible", reading: { merchant: "x", day: TODAY, totalCents: 1_000, category: "Otro", taxCents: 80 } }),
        capture({ reading: { merchant: "Lowe's", day: TODAY, totalCents: 64_500, category: "Materiales" } }),
      ],
      expenses: [expense],
      invoices: [
        { ...draft, id: "i1", number: "INV-1", taxRate: NY_SALES_TAX },
        { ...draft, id: "i2", number: "INV-2", taxRate: 0 },
      ],
    });
    expect(summary).toEqual({ paidCents: 7_173, paidCount: 2, chargedCents: 119_103, chargedCount: 1 });
  });
});
