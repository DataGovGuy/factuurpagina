import { describe, expect, it } from "vitest";
import { canDeleteExpense, expenseChangeError } from "./expense-rules";

describe("canDeleteExpense", () => {
  it("staat verwijderen alleen toe vóór verwerking", () => {
    expect(canDeleteExpense("TE_CONTROLEREN")).toBe(true);
    expect(canDeleteExpense("VERWERKT")).toBe(false);
    expect(canDeleteExpense("VERVALLEN")).toBe(false);
  });
});

describe("expenseChangeError", () => {
  it("laat een bon in controle vrij wijzigen en verwerken", () => {
    expect(expenseChangeError("TE_CONTROLEREN", { supplier: "NS", amountExclCents: 100 })).toBeNull();
    expect(expenseChangeError("TE_CONTROLEREN", { supplier: "NS", status: "VERWERKT" })).toBeNull();
  });

  it("legt de inhoud van een verwerkte bon vast, behalve notities", () => {
    expect(expenseChangeError("VERWERKT", { notes: "Toelichting" })).toBeNull();
    for (const patch of [{ amountExclCents: 1 }, { vatAmountCents: 0 }, { date: "2026-01-01" }, { supplier: "X" }, { category: "Reizen" }, { receiptImageUrl: null }]) {
      expect(expenseChangeError("VERWERKT", patch)).toContain("ligt vast");
    }
  });

  it("weigert inhoud te wijzigen samen met vervallen verklaren", () => {
    expect(expenseChangeError("VERWERKT", { status: "VERVALLEN" })).toBeNull();
    expect(expenseChangeError("VERWERKT", { status: "VERVALLEN", amountExclCents: 1 })).toContain("ligt vast");
  });

  it("kent geen weg terug", () => {
    expect(expenseChangeError("VERWERKT", { status: "TE_CONTROLEREN" })).not.toBeNull();
    expect(expenseChangeError("VERVALLEN", { status: "VERWERKT" })).not.toBeNull();
    expect(expenseChangeError("VERVALLEN", { status: "TE_CONTROLEREN" })).not.toBeNull();
    expect(expenseChangeError("TE_CONTROLEREN", { status: "VERVALLEN" })).not.toBeNull();
  });
});
