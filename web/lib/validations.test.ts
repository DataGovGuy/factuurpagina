import { describe, expect, it } from "vitest";
import {
  expenseInputSchema,
  expensePatchSchema,
  invoiceInputSchema,
  invoiceItemInputSchema,
  legalEntityPatchSchema,
  objectivePatchSchema,
  timeEntryPatchSchema,
} from "./validations";

const validItem = {
  description: "Management fee januari",
  quantity: 1,
  unitPriceCents: 100000,
  vatCategory: "STANDARD",
};

describe("invoiceItemInputSchema", () => {
  it("accepteert een geldige factuurregel", () => {
    expect(invoiceItemInputSchema.parse(validItem)).toMatchObject(validItem);
  });

  it.each(["STANDARD", "REDUCED", "ZERO", "EXEMPT", "REVERSE_CHARGE"] as const)(
    "accepteert btw-categorie %s",
    (vatCategory) => {
      expect(invoiceItemInputSchema.parse({ ...validItem, vatCategory }).vatCategory).toBe(vatCategory);
    },
  );

  it("weigert een onbekende btw-categorie", () => {
    expect(() => invoiceItemInputSchema.parse({ ...validItem, vatCategory: "VERLAAGD" })).toThrow();
  });

  it("weigert een aantal van nul en een lege omschrijving", () => {
    expect(() => invoiceItemInputSchema.parse({ ...validItem, quantity: 0 })).toThrow();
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

  it("weigert negatieve bedragen op een gewone factuur", () => {
    expect(() =>
      invoiceInputSchema.parse({ ...validInvoice, items: [{ ...validItem, unitPriceCents: -100 }] }),
    ).toThrow();
    expect(() =>
      invoiceInputSchema.parse({ ...validInvoice, items: [{ ...validItem, quantity: -1 }] }),
    ).toThrow();
  });

  it("weigert een factuur zonder regels en ongeldige datums", () => {
    expect(() => invoiceInputSchema.parse({ ...validInvoice, items: [] })).toThrow();
    expect(() => invoiceInputSchema.parse({ ...validInvoice, issueDate: "19-12-2026" })).toThrow();
    expect(() => invoiceInputSchema.parse({ ...validInvoice, issueDate: "2026-02-30" })).toThrow();
  });

  it("vereist een originele factuur en negatieve regels bij een creditnota", () => {
    const creditItem = { ...validItem, quantity: -1 };
    // Zonder verwijzing naar een originele factuur:
    expect(() =>
      invoiceInputSchema.parse({ ...validInvoice, documentType: "CREDITNOTA", items: [creditItem] }),
    ).toThrow();
    // Met verwijzing maar positieve regels:
    expect(() =>
      invoiceInputSchema.parse({
        ...validInvoice,
        documentType: "CREDITNOTA",
        creditOfId: "factuur-1",
        items: [validItem],
      }),
    ).toThrow();
    // Geldige creditnota:
    const parsed = invoiceInputSchema.parse({
      ...validInvoice,
      documentType: "CREDITNOTA",
      creditOfId: "factuur-1",
      items: [creditItem],
    });
    expect(parsed.documentType).toBe("CREDITNOTA");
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

describe("gedeeltelijke wijzigingen", () => {
  it("laten velden die niet zijn meegestuurd ongemoeid", () => {
    expect(expensePatchSchema.parse({ status: "VERWERKT" })).toEqual({ status: "VERWERKT" });
    expect(expensePatchSchema.parse({ notes: "Lunch" })).toEqual({ notes: "Lunch" });
    expect(objectivePatchSchema.parse({ status: "BEHAALD" })).toEqual({ status: "BEHAALD" });
    expect(legalEntityPatchSchema.parse({ city: "Utrecht" })).toEqual({ city: "Utrecht" });
    expect(timeEntryPatchSchema.parse({ endTime: "2026-12-19T12:00:00Z" })).toEqual({ endTime: "2026-12-19T12:00:00Z" });
  });

  it("controleren meegestuurde velden nog steeds", () => {
    expect(expensePatchSchema.parse({ notes: " Lunch ", vatAmountCents: 0 })).toEqual({ notes: "Lunch", vatAmountCents: 0 });
    expect(expensePatchSchema.safeParse({ status: "ONZIN" }).success).toBe(false);
    expect(expensePatchSchema.safeParse({ vatAmountCents: -1 }).success).toBe(false);
    expect(objectivePatchSchema.safeParse({ title: "" }).success).toBe(false);
    expect(timeEntryPatchSchema.safeParse({ isBilled: true }).success).toBe(false);
  });
});
