import type { VatPercentage } from "@/types";

export interface TotalItem {
  description: string;
  quantity: number;
  unitPriceCents: number;
  vatPercentage: VatPercentage;
}

export function calculateTotals<T extends TotalItem>(items: T[]) {
  const lines = items.map((item) => ({
    ...item,
    lineTotalCents: Math.round(item.quantity * item.unitPriceCents),
  }));
  const subtotalCents = lines.reduce((sum, item) => sum + item.lineTotalCents, 0);
  const rates = [0, 9, 21] as const;
  const vatBreakdown = rates.map((rate) => {
    const base = lines
      .filter((item) => item.vatPercentage === rate)
      .reduce((sum, item) => sum + item.lineTotalCents, 0);
    return { rate, amountCents: Math.round((base * rate) / 100) };
  }).filter((entry) =>
    entry.amountCents > 0 || lines.some((item) => item.vatPercentage === entry.rate),
  );
  const vatCents = vatBreakdown.reduce((sum, entry) => sum + entry.amountCents, 0);
  return {
    lines,
    subtotalCents,
    vatCents,
    totalCents: subtotalCents + vatCents,
    vatBreakdown,
  };
}
