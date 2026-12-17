import { describe, expect, it } from "vitest";
import { buildDemo } from "@/lib/mobile/demo";
import { changeBps, monthlyFlows, pnlWindows, profitAndLoss, topCustomers, topExpenses } from "@/lib/mobile/pnl";

const TODAY = "2026-12-16";
const { transactions } = buildDemo(TODAY);

describe("income statement", () => {
  const { from, to, previousFrom, previousTo } = pnlWindows(TODAY, 30);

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
    expect({ previousFrom, previousTo }).toEqual({ previousFrom: "2026-10-18", previousTo: "2026-11-16" });
    const before = profitAndLoss(transactions, previousFrom, previousTo);
    expect(before.revenueCents).toBe(2_500_000);
    expect(changeBps(3_590_000, before.revenueCents)).toBe(4_360);
    expect(changeBps(10, 0)).toBeNull();
  });
});

describe("rankings and monthly flows", () => {
  const { from, to } = pnlWindows(TODAY, 30);

  it("ranks customers by what they paid", () => {
    expect(topCustomers(transactions, from, to).map((row) => [row.name, row.cents])).toEqual([
      ["Hudson Yards Homes", 2_140_000],
      ["Park Slope Residence", 850_000],
      ["Queens Dental Group", 600_000],
    ]);
  });

  it("ranks the biggest expenses by vendor", () => {
    const top = topExpenses(transactions, from, to);
    expect(top.map((row) => row.name)).toEqual(["Gusto · Nómina", "Brooklyn Lumber Co.", "Renta de oficina", "Ferguson Plumbing Supply", "NY Equipment Rental"]);
    expect(top[0]).toMatchObject({ cents: 448_000, category: "Mano de obra" });
  });

  it("starts the monthly chart at the first month with bank data", () => {
    const months = monthlyFlows(transactions, TODAY);
    expect(months.map((row) => row.label)).toEqual(["oct", "nov", "dic"]);
    const total = months.reduce((acc, row) => acc + row.inCents, 0);
    expect(total).toBe(transactions.filter((tx) => tx.amountCents > 0).reduce((acc, tx) => acc + tx.amountCents, 0));
    expect(monthlyFlows(transactions, TODAY, 2).map((row) => row.label)).toEqual(["nov", "dic"]);
  });
});
