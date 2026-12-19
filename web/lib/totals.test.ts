import { describe, expect, it } from "vitest";
import { calculateTotals } from "./totals";

describe("calculateTotals", () => {
  it("berekent subtotal, btw en totaal voor één tarief (21%)", () => {
    const result = calculateTotals([
      { description: "Management fee", quantity: 1, unitPriceCents: 100000, vatPercentage: 21 },
    ]);
    expect(result.subtotalCents).toBe(100000);
    expect(result.vatCents).toBe(21000);
    expect(result.totalCents).toBe(121000);
    expect(result.vatBreakdown).toEqual([{ rate: 21, amountCents: 21000 }]);
  });

  it("splitst de btw-uitsplitsing over meerdere tarieven", () => {
    const result = calculateTotals([
      { description: "A", quantity: 1, unitPriceCents: 10000, vatPercentage: 21 },
      { description: "B", quantity: 1, unitPriceCents: 10000, vatPercentage: 9 },
      { description: "C", quantity: 1, unitPriceCents: 10000, vatPercentage: 0 },
    ]);
    expect(result.subtotalCents).toBe(30000);
    expect(result.vatCents).toBe(2100 + 900);
    expect(result.totalCents).toBe(33000);
    expect(result.vatBreakdown).toEqual([
      { rate: 0, amountCents: 0 },
      { rate: 9, amountCents: 900 },
      { rate: 21, amountCents: 2100 },
    ]);
  });

  it("rondt regelaantallen af op hele centen", () => {
    const result = calculateTotals([
      { description: "Uren", quantity: 1.5, unitPriceCents: 8333, vatPercentage: 21 },
    ]);
    // 1,5 x 8333 = 12499,5 -> 12500 centen
    expect(result.lines[0].lineTotalCents).toBe(12500);
    expect(result.subtotalCents).toBe(12500);
  });

  it("laat tarieven zonder regels weg uit de uitsplitsing", () => {
    const result = calculateTotals([
      { description: "A", quantity: 2, unitPriceCents: 5000, vatPercentage: 9 },
    ]);
    expect(result.vatBreakdown).toEqual([{ rate: 9, amountCents: 900 }]);
  });

  it("verwerkt een lege regelset", () => {
    const result = calculateTotals([]);
    expect(result.subtotalCents).toBe(0);
    expect(result.vatCents).toBe(0);
    expect(result.totalCents).toBe(0);
    expect(result.vatBreakdown).toEqual([]);
  });
});
