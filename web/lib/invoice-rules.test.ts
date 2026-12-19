import { describe, expect, it } from "vitest";
import {
  VAT_CATEGORY_PERCENTAGE,
  formatInvoiceNumber,
  immutableViolation,
  parseInvoiceNumber,
  vatCategoryForPercentage,
} from "./invoice-rules";

describe("VAT_CATEGORY_PERCENTAGE", () => {
  it("mapt categorieën op de juiste percentages", () => {
    expect(VAT_CATEGORY_PERCENTAGE.STANDARD).toBe(21);
    expect(VAT_CATEGORY_PERCENTAGE.REDUCED).toBe(9);
    expect(VAT_CATEGORY_PERCENTAGE.ZERO).toBe(0);
    expect(VAT_CATEGORY_PERCENTAGE.EXEMPT).toBe(0);
    expect(VAT_CATEGORY_PERCENTAGE.REVERSE_CHARGE).toBe(0);
  });

  it("leidt legacy percentages terug naar categorieën", () => {
    expect(vatCategoryForPercentage(21)).toBe("STANDARD");
    expect(vatCategoryForPercentage(9)).toBe("REDUCED");
    expect(vatCategoryForPercentage(0)).toBe("ZERO");
  });
});

describe("documentnummering", () => {
  it("formatteert nummers met prefix per documenttype", () => {
    expect(formatInvoiceNumber(2026, 1, "FACTUUR")).toBe("2026-0001");
    expect(formatInvoiceNumber(2026, 12, "OFFERTE")).toBe("OF-2026-0012");
    expect(formatInvoiceNumber(2026, 3, "CREDITNOTA")).toBe("CR-2026-0003");
  });

  it("parseert nummers met en zonder prefix", () => {
    expect(parseInvoiceNumber("2026-0001")).toEqual({ year: 2026, sequence: 1 });
    expect(parseInvoiceNumber("OF-2026-0012")).toEqual({ year: 2026, sequence: 12 });
    expect(parseInvoiceNumber("CR-2025-0003")).toEqual({ year: 2025, sequence: 3 });
    expect(parseInvoiceNumber("onleesbaar")).toBeNull();
  });
});

describe("immutableViolation (vergrendeling na verzending)", () => {
  it("staat alles toe bij een concept", () => {
    expect(immutableViolation("CONCEPT", ["clientId", "items", "issueDate"])).toEqual([]);
  });

  it("staat alleen status, notities en betalingskenmerk toe na verzending", () => {
    expect(immutableViolation("VERZONDEN", ["status"])).toEqual([]);
    expect(immutableViolation("VERZONDEN", ["notes", "paymentReference"])).toEqual([]);
    expect(immutableViolation("TE_LAAT", ["status"])).toEqual([]);
  });

  it("blokkeert inhoudelijke wijzigingen na verzending", () => {
    expect(immutableViolation("VERZONDEN", ["items"])).toEqual(["items"]);
    expect(immutableViolation("VERZONDEN", ["clientId", "issueDate"])).toEqual(["clientId", "issueDate"]);
    expect(immutableViolation("BETAALD", ["dueDate"])).toEqual(["dueDate"]);
  });
});
