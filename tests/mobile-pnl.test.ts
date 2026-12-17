import { describe, expect, it } from "vitest";
import { buildDemo } from "@/lib/mobile/demo";
import { changeBps, monthlyFlows, monthWindows, profitAndLoss, spendingByCategory, topCustomers } from "@/lib/mobile/pnl";

const TODAY = "2026-12-16";
const { transactions } = buildDemo(TODAY);

describe("income statement", () => {
  const [from, to, previousFrom, previousTo] = ["2026-11-17", TODAY, "2026-10-18", "2026-11-16"];

  it("goes from sales to net profit through project costs and overhead", () => {
    const pnl = profitAndLoss(transactions, from, to);
    expect(pnl.revenueCents).toBe(3_590_000);
    expect(pnl.costCents).toBe(1_269_500);
    expect(pnl.grossCents).toBe(3_590_000 - 1_269_500);
    expect(pnl.opexCents).toBe(487_000);
    expect(pnl.netCents).toBe(3_590_000 - 1_269_500 - 487_000);
    expect(pnl.cost[0]).toEqual({ name: "Materiales", cents: 696_500 });
    expect(pnl.cost.reduce((total, line) => total + line.cents, 0)).toBe(pnl.costCents);
  });

  it("compares with the window right before", () => {
    const before = profitAndLoss(transactions, previousFrom, previousTo);
    expect(before.revenueCents).toBe(2_500_000);
    expect(changeBps(3_590_000, before.revenueCents)).toBe(4_360);
    expect(changeBps(10, 0)).toBeNull();
  });
});

describe("rankings and monthly flows", () => {
  const [from, to] = ["2026-11-17", TODAY];

  it("ranks customers by what they paid", () => {
    expect(topCustomers(transactions, from, to).map((row) => [row.name, row.cents])).toEqual([
      ["Hudson Yards Homes", 2_140_000],
      ["Park Slope Residence", 850_000],
      ["Queens Dental Group", 600_000],
    ]);
  });

  it("starts the monthly chart at the first month with bank data", () => {
    const months = monthlyFlows(transactions, TODAY);
    expect(months.map((row) => row.label)).toEqual(["oct", "nov", "dic"]);
    const total = months.reduce((acc, row) => acc + row.inCents, 0);
    expect(total).toBe(transactions.filter((tx) => tx.kind === "income").reduce((acc, tx) => acc + tx.amountCents, 0));
    expect(monthlyFlows(transactions, TODAY, 2).map((row) => row.label)).toEqual(["nov", "dic"]);
  });
});

describe("monthWindows", () => {
  it("compares a month in progress with the same days of the month before", () => {
    expect(monthWindows("2026-12", "2026-12-17")).toMatchObject({ from: "2026-12-01", to: "2026-12-17", previousFrom: "2026-11-01", previousTo: "2026-11-17", partial: true, name: "diciembre" });
  });

  it("uses whole months once they are over, and clamps to shorter months", () => {
    expect(monthWindows("2026-03", "2026-12-17")).toMatchObject({ to: "2026-03-31", previousTo: "2026-02-28", partial: false });
    expect(monthWindows("2026-01", "2026-12-17")).toMatchObject({ previousFrom: "2025-12-01", previousName: "diciembre" });
  });
});

describe("spendingByCategory", () => {
  it("folds the smaller categories into Otros", () => {
    const tx = ["A", "B", "C", "D", "E", "F", "G"].map((category, index) => ({ id: category, day: "2026-12-02", amountCents: -(index + 1) * 100, category, merchant: category, kind: "opex", accountId: "a", hasReceipt: true }));
    const lines = spendingByCategory(tx as never, "2026-12-01", "2026-12-31", 5);
    expect(lines.map((line) => line.name)).toEqual(["G", "F", "E", "D", "C", "Otros"]);
    expect(lines.at(-1)!.cents).toBe(300);
  });
});
