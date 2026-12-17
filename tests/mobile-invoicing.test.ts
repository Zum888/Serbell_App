import { describe, expect, it } from "vitest";
import { buildDemo } from "@/lib/mobile/demo";
import { receivables } from "@/lib/mobile/finance";
import { demoDraft, invoiceDueOn, invoiceProblems, invoiceTotals, nextInvoiceNumber, NY_SALES_TAX, toReceivable, type InvoiceDraft } from "@/lib/mobile/invoicing";

const TODAY = "2026-12-15";
const demo = buildDemo(TODAY);
const draft = demoDraft(demo.projects, TODAY);

describe("invoicing", () => {
  it("adds the lines in cents and rounds tax once on the subtotal", () => {
    expect(invoiceTotals(draft.lines, 0)).toEqual({ subtotalCents: 1_342_000, taxCents: 0, totalCents: 1_342_000 });
    expect(invoiceTotals([{ description: "Pintura", quantity: 3, unitCents: 3_333 }], NY_SALES_TAX)).toEqual({ subtotalCents: 9_999, taxCents: 887, totalCents: 10_886 });
    expect(invoiceTotals([{ description: "Horas", quantity: 2.5, unitCents: 8_500 }], 0).totalCents).toBe(21_250);
  });

  it("numbers the next invoice after the highest one already used", () => {
    expect(nextInvoiceNumber(demo.invoices.map((invoice) => invoice.number))).toBe("INV-1055");
    expect(nextInvoiceNumber([])).toBe("INV-1001");
    expect(nextInvoiceNumber(["INV-1009", "borrador", "INV-1100"])).toBe("INV-1101");
  });

  it("computes the due date from the payment terms", () => {
    expect(invoiceDueOn({ issuedOn: TODAY, termsDays: 30 })).toBe("2027-01-14");
    expect(invoiceDueOn({ issuedOn: TODAY, termsDays: 0 })).toBe(TODAY);
  });

  it("blocks an invoice without a customer, description or price", () => {
    expect(invoiceProblems(draft)).toEqual([]);
    const broken: InvoiceDraft = { ...draft, customer: " ", customerEmail: "ap@", lines: [{ description: "", quantity: 1, unitCents: 5_000 }, { description: "Extra", quantity: 0, unitCents: 0 }] };
    expect(invoiceProblems(broken)).toEqual([
      "Elige o escribe el cliente.",
      "Revisa el correo del cliente.",
      "Cada concepto necesita una descripción.",
      "La cantidad debe ser mayor a cero.",
      "Cada concepto necesita un precio mayor a cero.",
    ]);
    expect(invoiceProblems({ ...draft, lines: [{ description: "", quantity: 1, unitCents: 0 }] })).toEqual(["Agrega al menos un concepto."]);
  });

  it("adds an issued invoice to receivables for its full total until it is paid", () => {
    const issued = toReceivable({ ...draft, id: "inv_app_1", number: "INV-1055" });
    const before = receivables(demo.invoices, TODAY).openCents;
    expect(receivables([issued, ...demo.invoices], TODAY).openCents - before).toBe(1_342_000);
    expect(issued.dueOn).toBe("2026-12-30");
  });
});
