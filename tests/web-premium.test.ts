import { execSync } from "node:child_process";
import { rmSync } from "node:fs";
import { PrismaClient } from "@prisma/client";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { COMPANY, USER } from "@/lib/ids";
import { CATEGORY_TEMPLATES, missingCount } from "@/lib/category-templates";
import { aging, balanceSheet, ledgerInvoices } from "@/lib/report-ledger";
import { buildPulse } from "@/lib/pulse";
import { applyCategoryTemplate, reconcileTransaction, replaceTransactionDocument } from "@/server/domain";
import { listCategoryTree, loadActor, ticketCandidates } from "@/server/queries";
import { createInvoice, invoicePanel } from "@/server/invoices";
import { invoiceProblems, invoiceTotals, nextInvoiceNumber } from "@/lib/invoice-draft";
import { seedDatabase } from "@/server/seed";

const databaseUrl = "file:/tmp/serbell-web-premium.db";
let prisma: PrismaClient;

beforeAll(async () => {
  rmSync("/tmp/serbell-web-premium.db", { force: true });
  execSync("npx prisma db push --skip-generate", {
    cwd: process.cwd(),
    env: { ...process.env, DATABASE_URL: databaseUrl },
    stdio: "pipe",
  });
  prisma = new PrismaClient({ datasources: { db: { url: databaseUrl } } });
  await seedDatabase(prisma);
}, 60000);

afterAll(async () => {
  await prisma?.$disconnect();
});

describe("plantillas de categorías", () => {
  it("ofrece los ocho giros con ingresos y administración", () => {
    expect(CATEGORY_TEMPLATES).toHaveLength(8);
    for (const template of CATEGORY_TEMPLATES) {
      const names = template.categories.map((category) => category.name);
      expect(names).toContain("Ingresos");
      expect(names).toContain("Administración");
    }
  });

  it("agrega sin borrar y no duplica al aplicarse dos veces", async () => {
    const padrino = (await loadActor(prisma, USER.padrino))!;
    const before = await listCategoryTree(prisma, padrino, COMPANY.qpl);
    const beforeIds = new Set(before.flatMap((node) => [node.id, ...node.children.map((child) => child.id)]));
    const template = CATEGORY_TEMPLATES.find((item) => item.id === "transporte")!;
    const expected = missingCount(before, template.categories);

    const first = await applyCategoryTemplate(prisma, padrino, { companyId: COMPANY.qpl, templateId: "transporte" });
    expect(first.added).toBe(expected);

    const after = await listCategoryTree(prisma, padrino, COMPANY.qpl);
    const afterIds = new Set(after.flatMap((node) => [node.id, ...node.children.map((child) => child.id)]));
    for (const id of beforeIds) expect(afterIds.has(id)).toBe(true);
    expect(missingCount(after, template.categories)).toBe(0);

    const second = await applyCategoryTemplate(prisma, padrino, { companyId: COMPANY.qpl, templateId: "transporte" });
    expect(second.added).toBe(0);
  });

  it("rechaza una plantilla que no existe", async () => {
    const padrino = (await loadActor(prisma, USER.padrino))!;
    await expect(applyCategoryTemplate(prisma, padrino, { companyId: COMPANY.qpl, templateId: "nada" })).rejects.toThrow("plantilla");
  });
});

describe("cuentas por cobrar y por pagar", () => {
  const today = "2026-10-29";
  const receivables = ledgerInvoices("receivable", today);

  it("calcula saldos, impuestos y estados de forma consistente", () => {
    for (const invoice of receivables) {
      expect(invoice.totalCents).toBe(invoice.subtotalCents + invoice.taxCents);
      expect(invoice.openCents).toBe(invoice.totalCents - invoice.paidCents);
      if (invoice.status === "vencida") expect(invoice.daysOverdue).toBeGreaterThan(0);
      if (invoice.status === "pagada") expect(invoice.openCents).toBe(0);
    }
    expect(receivables.some((invoice) => invoice.status === "vencida")).toBe(true);
    expect(receivables.some((invoice) => invoice.status === "pagada")).toBe(true);
  });

  it("la antigüedad suma lo abierto", () => {
    const open = receivables.reduce((sum, invoice) => sum + invoice.openCents, 0);
    expect(aging(receivables).reduce((sum, bucket) => sum + bucket.cents, 0)).toBe(open);
  });
});

describe("balance general", () => {
  it("cuadra activo = pasivo + capital", () => {
    const today = "2026-10-29";
    const sheet = balanceSheet({
      accounts: [
        { kind: "bank", availableBalanceCents: 1_862_500, net: 10_000 },
        { kind: "card", availableBalanceCents: 420_000, net: -7_460 },
      ],
      receivables: ledgerInvoices("receivable", today),
      payables: ledgerInvoices("payable", today),
      monthlyInflowsCents: 472_000,
      periodNetCents: 48_846,
    });
    expect(sheet.balanced).toBe(true);
    expect(sheet.totalAssetsCents).toBe(sheet.assets.reduce((sum, group) => sum + group.totalCents, 0));
    expect(sheet.totalLiabilitiesCents).toBe(sheet.liabilities.reduce((sum, group) => sum + group.totalCents, 0));
    expect(sheet.totalAssetsCents).toBe(sheet.totalLiabilitiesCents + sheet.totalEquityCents);
    const cards = sheet.liabilities[0]?.lines.find((line) => line.label === "Tarjetas de crédito");
    expect(cards?.cents).toBe(7_460);
    expect(sheet.equity.lines.find((line) => line.label === "Utilidad del periodo")?.cents).toBe(48_846);
  });
});

describe("inicio", () => {
  it("compara ingresos y gastos con el mes anterior", () => {
    const pulse = buildPulse({
      companyName: "Quick Pick Logistics",
      balanceCents: 3_336_624,
      monthLabel: "Octubre",
      priorBalanceCents: null,
      priorInflows: 433_000,
      priorOutflows: 403_000,
      receivableCents: 0,
      receivableCount: 0,
      payableCents: 0,
      payableCount: 0,
      payableSoon: 0,
      duplicate: null,
      debtor: null,
      reconciled: 0,
      categorized: 0,
      linked: 0,
      uncategorized: 0,
      inflows: 472_000,
      outflows: 423_154,
      net: 48_846,
    });
    expect(pulse.inflowsNote).toBe("+9% vs. mes anterior");
    expect(pulse.outflowsNote).toBe("+5% vs. mes anterior");
  });
});

describe("comprobantes en el sistema para un movimiento sin ticket", () => {
  it("sugiere primero el del mismo importe y proveedor y al elegirlo concilia", async () => {
    const actor = (await loadActor(prisma, USER.padrino))!;
    const candidates = await ticketCandidates(prisma, actor, "tx_qpl_x17");
    expect(candidates[0]).toMatchObject({ id: "doc_x_flyingj", exact: true, sameMerchant: true });
    expect(candidates.every((item) => item.id !== "doc_qpl_dup_21148")).toBe(true);

    await replaceTransactionDocument(prisma, actor, "tx_qpl_x17", "doc_x_flyingj");
    await reconcileTransaction(prisma, actor, "tx_qpl_x17");
    const movement = await prisma.bankTransaction.findUniqueOrThrow({ where: { id: "tx_qpl_x17" } });
    expect(movement).toMatchObject({ documentState: "Linked", reconciliationState: "Reconciled" });
    expect(await ticketCandidates(prisma, actor, "tx_qpl_x17")).toEqual([]);
    expect((await ticketCandidates(prisma, actor, "tx_qpl_x06")).some((item) => item.id === "doc_x_flyingj")).toBe(false);
  });
});

describe("nueva factura desde la hoja", () => {
  const draft = {
    customer: "Transportes Norte",
    customerEmail: "pagos@norte.com",
    issuedOn: "2026-12-17",
    termsDays: 30,
    taxRate: 8.25,
    notes: "Gracias",
    lines: [
      { description: "Flete Dallas – Houston", quantity: 3, unitCents: 85000 },
      { description: "", quantity: 1, unitCents: 0 },
    ],
  };

  it("calcula totales, folio y faltantes", () => {
    expect(invoiceTotals(draft.lines, 8.25)).toEqual({ subtotalCents: 255000, taxCents: 21038, totalCents: 276038 });
    expect(nextInvoiceNumber(["FAC-101", "FAC-602", "otro"])).toBe("FAC-603");
    expect(invoiceProblems({ ...draft, customer: "", lines: [] }).map((item) => item.field)).toEqual(["customer", "lines"]);
  });

  it("emite la factura en Por cobrar con sus conceptos y crea al cliente", async () => {
    const actor = (await loadActor(prisma, USER.padrino))!;
    const id = await createInvoice(prisma, actor, COMPANY.qpl, draft);
    const panel = await invoicePanel(prisma, actor, id);
    expect(panel).toMatchObject({ direction: "receivable", partyName: "Transportes Norte", amountCents: 276038, dueOn: "2027-01-16" });
    expect(panel.details?.lines).toHaveLength(1);
    await expect(createInvoice(prisma, actor, COMPANY.qpl, { ...draft, lines: [] })).rejects.toThrow("concepto");
  });
});
