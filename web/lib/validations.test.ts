import { describe, expect, it } from "vitest";
import { expenseInputSchema, invoiceInputSchema, invoiceItemInputSchema } from "./validations";

const validItem = {
  description: "Management fee januari",
  quantity: 1,
  unitPriceCents: 100000,
  vatPercentage: 21,
};

describe("invoiceItemInputSchema", () => {
  it("accepteert een geldige factuurregel", () => {
    expect(invoiceItemInputSchema.parse(validItem)).toMatchObject(validItem);
  });

  it.each([0, 9, 21])("accepteert btw-tarief %i%", (vatPercentage) => {
    expect(invoiceItemInputSchema.parse({ ...validItem, vatPercentage }).vatPercentage).toBe(vatPercentage);
  });

  it.each([5, 19, 20, 22])("weigert onwettig btw-tarief %i%", (vatPercentage) => {
    expect(() => invoiceItemInputSchema.parse({ ...validItem, vatPercentage })).toThrow();
  });

  it("weigert negatieve bedragen en aantallen (creditnota's komen in een aparte flow)", () => {
    expect(() => invoiceItemInputSchema.parse({ ...validItem, unitPriceCents: -100 })).toThrow();
    expect(() => invoiceItemInputSchema.parse({ ...validItem, quantity: -1 })).toThrow();
    expect(() => invoiceItemInputSchema.parse({ ...validItem, quantity: 0 })).toThrow();
  });

  it("weigert een lege omschrijving", () => {
    expect(() => invoiceItemInputSchema.parse({ ...validItem, description: "  " })).toThrow();
  });
});

describe("invoiceInputSchema", () => {
  const validInvoice = {
    clientId: "klant-1",
    issueDate: "2026-12-19",
    documentType: "FACTUUR",
    status: "CONCEPT",
    notes: "",
    paymentReference: "",
    items: [validItem],
    timeEntryIds: [],
  };

  it("accepteert een geldige factuur", () => {
    expect(invoiceInputSchema.parse(validInvoice)).toMatchObject({ clientId: "klant-1" });
  });

  it("weigert een factuur zonder regels", () => {
    expect(() => invoiceInputSchema.parse({ ...validInvoice, items: [] })).toThrow();
  });

  it("weigert een ongeldige datum", () => {
    expect(() => invoiceInputSchema.parse({ ...validInvoice, issueDate: "19-12-2026" })).toThrow();
    expect(() => invoiceInputSchema.parse({ ...validInvoice, issueDate: "2026-02-30" })).toThrow();
  });
});

describe("expenseInputSchema", () => {
  it("accepteert een uitgave met eigen upload-url", () => {
    const result = expenseInputSchema.parse({
      supplier: "Kantoorboekhandel",
      date: "2026-12-19",
      amountExclCents: 5000,
      vatAmountCents: 1050,
      category: "Kantoor",
      receiptImageUrl: "/api/uploads/org-1/abc-123.png",
      status: "TE_CONTROLEREN",
      notes: "",
    });
    expect(result.receiptImageUrl).toBe("/api/uploads/org-1/abc-123.png");
  });
});
