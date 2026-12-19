import type { DocumentType, VatCategory, VatPercentage } from "@/types";

/**
 * Pure factuurregels zonder database-afhankelijkheid, zodat ze unit-testbaar
 * zijn. Gebruikt door lib/invoices.ts (server) en de UI.
 */

/** BTW-percentage dat bij een categorie hoort. */
export const VAT_CATEGORY_PERCENTAGE: Record<VatCategory, VatPercentage> = {
  STANDARD: 21,
  REDUCED: 9,
  ZERO: 0,
  EXEMPT: 0,
  REVERSE_CHARGE: 0,
};

/** Leidt de categorie af uit een legacy percentage (backfill/migratie). */
export function vatCategoryForPercentage(percentage: number): VatCategory {
  if (percentage === 9) return "REDUCED";
  if (percentage === 0) return "ZERO";
  return "STANDARD";
}

/** Nummer-prefix per documenttype: facturen "2026-0001", offertes "OF-2026-0001", creditnota's "CR-2026-0001". */
export function numberPrefix(documentType: DocumentType): string {
  if (documentType === "OFFERTE") return "OF-";
  if (documentType === "CREDITNOTA") return "CR-";
  return "";
}

export function formatInvoiceNumber(year: number, sequence: number, documentType: DocumentType): string {
  return `${numberPrefix(documentType)}${year}-${String(sequence).padStart(4, "0")}`;
}

const NUMBER_PATTERN = /^(?:(OF|CR)-)?(\d{4})-(\d+)$/;

export function parseInvoiceNumber(invoiceNumber: string): { year: number; sequence: number } | null {
  const match = NUMBER_PATTERN.exec(invoiceNumber);
  if (!match) return null;
  return { year: Number(match[2]), sequence: Number(match[3]) };
}

/**
 * Velden die na verzending nog gewijzigd mogen worden. Alles daarbuiten is
 * geblokkeerd: een uitgereikte factuur is fiscaal onveranderlijk en
 * correcties lopen via een creditnota.
 */
export const MUTABLE_AFTER_SEND = ["status", "notes", "paymentReference"] as const;

/**
 * Geeft de patch-velden terug die na verzending NIET gewijzigd mogen worden.
 * Een lege array betekent dat de wijziging is toegestaan. De aanroeper
 * (lib/invoices.ts) vertaalt dit naar een HttpError 409.
 */
export function immutableViolation(status: string, patchKeys: string[]): string[] {
  if (status === "CONCEPT") return [];
  return patchKeys.filter((key) => !(MUTABLE_AFTER_SEND as readonly string[]).includes(key));
}
