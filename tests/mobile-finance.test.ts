import { describe, expect, it } from "vitest";
import { checkUpload } from "@/lib/mobile/capture";
import { answer, topicIntro } from "@/lib/mobile/chat";
import { addDays, daysBetween, relativeDue } from "@/lib/mobile/dates";
import { buildDemo } from "@/lib/mobile/demo";
import {
  accountActivity,
  ledgerRange,
  ledgerSeries,
  moneyOutlook,
  balanceHistory,
  bankSummary,
  invoiceStatus,
  missingReceipts,
  netChange,
  payables,
  periodSummary,
  priorities,
  projectProfit,
  receivables,
} from "@/lib/mobile/finance";
import { formatBps, formatMoney, formatSignedMoney, marginBps } from "@/lib/mobile/money";
import { basicsSchema, companySchema, passwordProblems } from "@/lib/mobile/onboarding";

const TODAY = "2026-12-15";
const demo = buildDemo(TODAY);

describe("Constructora New York demo matches the product brief", () => {
  it("has USD 84,250 available across Chase, Bank of America and Mercury, with the card kept apart", () => {
    const bank = bankSummary(demo.accounts);
    expect(bank.cashCents).toBe(8_425_000);
    expect(bank.cashCount).toBe(3);
    expect(bank.institutions).toEqual(["Chase", "Bank of America", "Mercury"]);
    expect(bank.creditOwedCents).toBe(428_000);
  });

  it("is owed USD 32,400 with USD 12,400 overdue from two customers", () => {
    const ar = receivables(demo.invoices, TODAY);
    expect(ar.openCents).toBe(3_240_000);
    expect(ar.overdueCents).toBe(1_240_000);
    expect(ar.overdueCustomers).toHaveLength(2);
  });

  it("owes USD 18,600 with USD 6,800 due this week", () => {
    const ap = payables(demo.bills, TODAY);
    expect(ap.openCents).toBe(1_860_000);
    expect(ap.dueSoonCents).toBe(680_000);
    expect(ap.dueSoonCount).toBe(3);
    expect(ap.overdueCents).toBe(0);
  });

  it("reports project direct profit as in the brief", () => {
    const casaY = projectProfit(demo.projects.find((project) => project.id === "prj_casa_y")!, demo.invoices);
    const casaX = projectProfit(demo.projects.find((project) => project.id === "prj_casa_x")!, demo.invoices);
    expect([casaY.invoicedCents, casaY.directCostCents, casaY.directProfitCents]).toEqual([4_500_000, 3_250_000, 1_250_000]);
    expect([casaX.invoicedCents, casaX.directCostCents, casaX.directProfitCents]).toEqual([4_000_000, 3_380_000, 620_000]);
    expect(formatBps(casaX.marginBps)).toBe("15.5%");
    expect(casaX.overBudgetCents).toBe(280_000);
    expect(casaY.overBudgetCents).toBe(0);
  });

  it("has four purchases without a receipt for USD 2,140", () => {
    const missing = missingReceipts(demo.transactions);
    expect(missing.count).toBe(4);
    expect(missing.totalCents).toBe(214_000);
  });

  it("moved the balance up USD 4,120 this week and the history ends on today's balance", () => {
    expect(netChange(demo.transactions, TODAY, 7)).toBe(412_000);
    const history = balanceHistory(demo.transactions, TODAY, 8_425_000);
    expect(history).toHaveLength(30);
    expect(history.at(-1)).toBe(8_425_000);
    expect(history.at(-1)! - history.at(-8)!).toBe(412_000);
  });
});

describe("priorities", () => {
  it("shows receivables, payables and receipts first, and at most three", () => {
    const items = priorities(demo, TODAY);
    expect(items.map((item) => item.id)).toEqual(["receivables", "payables", "receipts"]);
    expect(items[0]).toMatchObject({ title: "Por cobrar $32,400", detail: "$12,400 vencido · 2 clientes", tone: "error" });
    expect(items[1]).toMatchObject({ title: "Por pagar $18,600", detail: "$6,800 esta semana", tone: "warning" });
    expect(items[2]).toMatchObject({ title: "4 compras sin comprobante", detail: "$2,140 por identificar" });
  });

  it("raises the over-budget project once a receipt problem is solved", () => {
    const solved = { ...demo, transactions: demo.transactions.map((tx) => ({ ...tx, hasReceipt: true })) };
    expect(priorities(solved, TODAY).map((item) => item.id)).toEqual(["receivables", "payables", "budget"]);
  });

  it("puts a liquidity risk first when what is due exceeds the cash", () => {
    const thin = { ...demo, accounts: demo.accounts.filter((account) => account.id === "acct_mercury").map((account) => ({ ...account, balanceCents: 500_000 })) };
    expect(priorities(thin, TODAY)[0].id).toBe("liquidity");
  });

  it("is calm when nothing needs attention", () => {
    const calm = {
      ...demo,
      invoices: [],
      bills: [],
      projects: [],
      transactions: demo.transactions.map((tx) => ({ ...tx, hasReceipt: true })),
    };
    expect(priorities(calm, TODAY)).toEqual([]);
  });
});

describe("statuses and periods", () => {
  it("labels invoices as overdue, partially paid, sent or paid", () => {
    const status = Object.fromEntries(demo.invoices.map((invoice) => [invoice.number, invoiceStatus(invoice, TODAY)]));
    expect(status["INV-1042"]).toBe("overdue");
    expect(status["INV-1048"]).toBe("sent");
    expect(status["INV-1030"]).toBe("paid");
    expect(invoiceStatus({ ...demo.invoices[2], paidCents: 100_000 }, TODAY)).toBe("partially_paid");
  });

  it("summarizes the last 30 days from bank movements", () => {
    const month = periodSummary(demo.transactions, TODAY, 30);
    expect(month.revenueCents).toBe(3_590_000);
    expect(month.costCents).toBe(1_269_500);
    expect(month.opexCents).toBe(487_000);
    expect(month.operatingCents).toBe(month.revenueCents - month.costCents - month.opexCents);
    expect(month.marginBps).toBe(marginBps(month.operatingCents, month.revenueCents));
  });
});

describe("formatting and dates", () => {
  it("formats whole dollars without cents and keeps cents otherwise", () => {
    expect(formatMoney(8_425_000)).toBe("$84,250");
    expect(formatMoney(12_345)).toBe("$123.45");
    expect(formatSignedMoney(412_000)).toBe("+$4,120");
    expect(formatSignedMoney(-412_000)).toBe("−$4,120");
    expect(formatMoney(150_000, "MXN")).toBe("$1,500");
  });

  it("computes margins in basis points without floating point drift", () => {
    expect(marginBps(620_000, 4_000_000)).toBe(1550);
    expect(marginBps(1, 0)).toBeNull();
    expect(formatBps(2778)).toBe("27.8%");
  });

  it("does day math across month and year ends", () => {
    expect(addDays("2026-12-30", 3)).toBe("2027-01-02");
    expect(daysBetween("2026-12-15", "2026-12-08")).toBe(-7);
    expect(relativeDue(TODAY, "2026-12-18")).toBe("vence en 3 días");
    expect(relativeDue(TODAY, "2026-12-09")).toBe("venció hace 6 días");
  });
});

describe("chat answers come from the same numbers", () => {
  it("answers who owes money and how much", () => {
    const reply = answer("¿Cuánto me deben mis clientes?", demo, TODAY);
    expect(reply.text).toContain("$32,400");
    expect(reply.text).toContain("$12,400");
    expect(reply.rows).toHaveLength(4);
  });

  it("answers spending with a vendor", () => {
    const reply = answer("¿Cuánto gasté en Home Depot?", demo, TODAY);
    expect(reply.text).toContain("$1,190");
    expect(reply.rows).toHaveLength(2);
  });

  it("names the most profitable project", () => {
    expect(answer("¿Cuál proyecto es más rentable?", demo, TODAY).text).toMatch(/^Alberca Casa Y es el más rentable/);
  });

  it("asks for what is missing instead of inventing", () => {
    expect(answer("¿Puedo contratar dos empleados?", demo, TODAY).text).toContain("necesito el sueldo");
    expect(answer("¿Cuál es el precio del acero en China?", demo, TODAY).text).toContain("no puedo responder");
  });

  it("opens the weekly summary with this week's numbers", () => {
    expect(topicIntro("semanal", demo, TODAY).text).toContain("cobraste $8,500");
  });
});

describe("onboarding and capture checks", () => {
  it("applies Cognito's default password policy", () => {
    expect(passwordProblems("serbell")).toEqual(["8 caracteres", "una mayúscula", "un número", "un símbolo"]);
    expect(passwordProblems("Serbell#2026")).toEqual([]);
  });

  it("validates basics and company details", () => {
    expect(basicsSchema.safeParse({ firstName: "Padrino", lastName: "", phone: "+1 (212) 555-0142", role: "Dueño" }).success).toBe(true);
    expect(basicsSchema.safeParse({ firstName: "", lastName: "", phone: "123", role: "Dueño" }).success).toBe(false);
    expect(companySchema.safeParse({ legalName: "Constructora New York", state: "New York", ein: "12-3456789", currency: "USD", quickbooks: false }).success).toBe(true);
    expect(companySchema.safeParse({ legalName: "Constructora New York", state: "New York", ein: "123", currency: "USD", quickbooks: false }).success).toBe(false);
  });

  it("rejects wrong files and flags photos too small to read", () => {
    expect(checkUpload({ type: "text/plain", size: 10 }, null)).toMatchObject({ ok: false, reason: "tipo" });
    expect(checkUpload({ type: "image/jpeg", size: 11 * 1024 * 1024 }, { width: 3000, height: 4000 })).toMatchObject({ ok: false, reason: "tamano" });
    expect(checkUpload({ type: "image/jpeg", size: 50_000 }, { width: 320, height: 240 })).toMatchObject({ ok: false, reason: "ilegible" });
    expect(checkUpload({ type: "image/jpeg", size: 900_000 }, { width: 3024, height: 4032 })).toEqual({ ok: true, kind: "foto" });
    expect(checkUpload({ type: "application/pdf", size: 200_000 }, null)).toEqual({ ok: true, kind: "pdf" });
  });
});

describe("account activity", () => {
  const demo = buildDemo(TODAY);
  it("adds what came in and went out of one account in the window", () => {
    const chase = accountActivity(demo.transactions, "acct_chase", TODAY, 30);
    const all = accountActivity(demo.transactions, null, TODAY, 30);
    const boa = accountActivity(demo.transactions, "acct_boa", TODAY, 30);
    const mercury = accountActivity(demo.transactions, "acct_mercury", TODAY, 30);
    expect(chase.inCents).toBe(2_990_000);
    expect(chase.outCents).toBe(962_000);
    expect(chase.inCents + boa.inCents + mercury.inCents).toBe(all.inCents);
    expect(chase.outCents + boa.outCents + mercury.outCents).toBe(all.outCents);
    expect(accountActivity(demo.transactions, "acct_chase_ink", TODAY, 30).count).toBe(0);
  });
});

describe("money outlook", () => {
  it("ends with cash plus receivables minus bills and card balances", () => {
    const outlook = moneyOutlook(buildDemo(TODAY), TODAY);
    expect(outlook).toMatchObject({ cashCents: 8_425_000, inCents: 3_240_000, overdueInCents: 1_240_000, billsCents: 1_860_000, creditCents: 428_000 });
    expect(outlook.projectedCents).toBe(8_425_000 + 3_240_000 - 1_860_000 - 428_000);
  });
});

describe("bank ledger", () => {
  it("covers the chosen span ending today", () => {
    expect(ledgerRange(TODAY, "7")).toEqual({ start: "2026-12-09", end: TODAY });
    expect(ledgerRange(TODAY, "year")).toEqual({ start: "2026-01-01", end: TODAY });
  });

  it("builds lines that end at the totals and today's balance", () => {
    const demo = buildDemo(TODAY);
    const { start, end } = ledgerRange(TODAY, "30");
    const activity = accountActivity(demo.transactions, null, TODAY, 30);
    const series = ledgerSeries(demo.transactions, start, end, 8_425_000);
    expect(series.balances).toHaveLength(30);
    expect(series.inflows.at(-1)).toBe(activity.inCents);
    expect(series.outflows.at(-1)).toBe(activity.outCents);
    expect(series.balances.at(-1)).toBe(8_425_000);
    expect(series.balances[0]).toBe(balanceHistory(demo.transactions, TODAY, 8_425_000, 30)[0]);
  });
});
