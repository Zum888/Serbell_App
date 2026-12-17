import { describe, expect, it } from "vitest";
import { answer } from "@/lib/mobile/chat";
import { invoiceCardTotal, isInvoiceRequest, linkCards, parseAmountCents, parseInvoiceRequest, reminderCards } from "@/lib/mobile/chat-actions";
import { buildDemo } from "@/lib/mobile/demo";
import { SAMPLE_RECEIPTS, readingOf } from "@/lib/mobile/sample-receipts";
import type { Capture } from "@/lib/mobile/store";

const TODAY = "2026-10-20";
const demo = buildDemo(TODAY);

describe("invoices by talking", () => {
  it("recognizes a request to invoice and not a question about invoices", () => {
    expect(isInvoiceRequest("Factúrale $8,500 a Hudson Yards Homes")).toBe(true);
    expect(isInvoiceRequest("hazme una factura para Brooklyn")).toBe(true);
    expect(isInvoiceRequest("¿Cuánto me deben mis clientes?")).toBe(false);
    expect(isInvoiceRequest("¿Qué facturas están vencidas?")).toBe(false);
  });

  it("reads amounts in dollars, with commas, cents or 'mil'", () => {
    expect(parseAmountCents("$13,420")).toBe(1_342_000);
    expect(parseAmountCents("por 250.50 dólares")).toBe(25_050);
    expect(parseAmountCents("5 mil")).toBe(500_000);
    expect(parseAmountCents("sin monto")).toBeNull();
  });

  it("finds the customer and the concept", () => {
    const request = parseInvoiceRequest("Factúrale $8,500 a Hudson por la segunda etapa de la alberca", demo);
    expect(request).toMatchObject({ customer: "Hudson Yards Homes", amountCents: 850_000, concept: "Segunda etapa de la alberca" });
  });

  it("answers with a draft card using the next invoice number", () => {
    const reply = answer("Factúrale $8,500 a Hudson Yards Homes por la segunda etapa", demo, TODAY);
    const card = reply.cards?.[0];
    expect(card?.kind).toBe("invoice");
    if (card?.kind !== "invoice") return;
    expect(card.number).toBe("INV-1055");
    expect(card.status).toBe("draft");
    expect(invoiceCardTotal(card)).toBe(850_000);
  });

  it("asks for what is missing instead of guessing", () => {
    const noCustomer = answer("Hazme una factura por $500", demo, TODAY);
    expect(noCustomer.cards).toBeUndefined();
    expect(noCustomer.chips?.[0]).toMatch(/^Factúrale \$500 a /);
    expect(answer("Factúrale a Hudson Yards Homes", demo, TODAY).text).toContain("¿Por cuánto");
  });
});

describe("cards in other answers", () => {
  it("offers a ready reminder for each overdue invoice", () => {
    const cards = reminderCards(demo, "Padrino", TODAY);
    expect(cards.map((card) => card.customer)).toContain("Hudson Yards Homes");
    expect(cards[0].text).toContain("Padrino");
    expect(answer("¿Quién me debe?", demo, TODAY, { captures: [], ownerName: "Padrino" }).cards?.length).toBe(cards.length);
  });

  it("offers to link a saved ticket that matches a purchase exactly", () => {
    const sample = SAMPLE_RECEIPTS.find((receipt) => receipt.id.includes("depot")) ?? SAMPLE_RECEIPTS[0];
    const { reading } = readingOf(sample, demo.transactions, TODAY);
    const capture = { id: "cap_1", status: "leido", reading, transactionId: null } as unknown as Capture;
    const cards = linkCards([capture], demo);
    expect(cards).toHaveLength(1);
    expect(cards[0].title).toContain(reading.merchant);
    expect(linkCards([{ ...capture, transactionId: cards[0].transactionId }], demo)).toHaveLength(0);
  });

  it("follows each topic with tappable next questions", () => {
    expect(answer("¿Cuánto tengo en bancos?", demo, TODAY).chips?.length).toBeGreaterThan(0);
    expect(answer("¿Qué pago esta semana?", demo, TODAY).text).toContain("Debes");
  });
});
