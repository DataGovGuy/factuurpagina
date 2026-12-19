import { describe, expect, it } from "vitest";
import { daysBetween } from "./dates";
import { summarizeReceivables, type ReceivableDocument } from "./receivables";

const now = new Date("2026-12-19T12:00:00Z");

function doc(overrides: Partial<ReceivableDocument>): ReceivableDocument {
  return {
    id: "f1",
    documentType: "FACTUUR",
    status: "VERZONDEN",
    dueDate: new Date("2027-01-10T12:00:00Z"),
    paidAt: null,
    totalCents: 10000,
    creditOfId: null,
    ...overrides,
  };
}

describe("summarizeReceivables", () => {
  it("telt concepten en offertes niet mee", () => {
    const result = summarizeReceivables([doc({ status: "CONCEPT" }), doc({ id: "o", documentType: "OFFERTE" })], now);
    expect(result).toMatchObject({ openCents: 0, openCount: 0, overdueCents: 0, receivedThisYearCents: 0 });
  });

  it("noemt een factuur pas de dag na de vervaldatum te laat", () => {
    const today = doc({ dueDate: new Date("2026-12-19T12:00:00Z") });
    const yesterday = doc({ id: "f2", dueDate: new Date("2026-12-18T12:00:00Z"), totalCents: 2500 });
    const result = summarizeReceivables([today, yesterday], now);
    expect(result).toMatchObject({ openCents: 12500, openCount: 2, overdueCents: 2500, overdueCount: 1 });
  });

  it("trekt creditnota's af van de openstaande factuur", () => {
    const overdue = doc({ dueDate: new Date("2026-12-01T12:00:00Z") });
    const credit = doc({ id: "c1", documentType: "CREDITNOTA", totalCents: -4000, creditOfId: "f1" });
    expect(summarizeReceivables([overdue, credit], now)).toMatchObject({ openCents: 6000, overdueCents: 6000 });
  });

  it("meldt een volledig gecrediteerde factuur niet als te laat", () => {
    const overdue = doc({ dueDate: new Date("2026-12-01T12:00:00Z") });
    const credit = doc({ id: "c1", documentType: "CREDITNOTA", totalCents: -10000, creditOfId: "f1" });
    expect(summarizeReceivables([overdue, credit], now)).toMatchObject({ openCents: 0, openCount: 0, overdueCount: 0 });
  });

  it("verwerkt creditnota's op een betaalde factuur als terug te betalen of verrekend", () => {
    const paid = doc({ status: "BETAALD", paidAt: new Date("2026-11-01T12:00:00Z") });
    const credit = doc({ id: "c1", documentType: "CREDITNOTA", totalCents: -3000, creditOfId: "f1" });
    expect(summarizeReceivables([paid, credit], now)).toMatchObject({ openCents: -3000, receivedThisYearCents: 10000 });
    const settled = { ...credit, status: "BETAALD", paidAt: new Date("2026-12-01T12:00:00Z") };
    expect(summarizeReceivables([paid, settled], now)).toMatchObject({ openCents: 0, receivedThisYearCents: 7000 });
  });

  it("telt ontvangsten per kalenderjaar in Nederlandse tijd", () => {
    const newYear = doc({ status: "BETAALD", paidAt: new Date("2025-12-31T23:30:00Z") });
    const lastYear = doc({ id: "f2", status: "BETAALD", paidAt: new Date("2025-12-31T12:00:00Z") });
    expect(summarizeReceivables([newYear, lastYear], now)).toMatchObject({
      receivedThisYearCents: 10000,
      receivedCents: 20000,
    });
  });
});

describe("daysBetween", () => {
  it("telt kalenderdagen, ook over de zomertijd heen", () => {
    expect(daysBetween("2026-12-09", "2026-12-19")).toBe(10);
    expect(daysBetween("2027-03-27", "2027-03-29")).toBe(2);
  });
});
