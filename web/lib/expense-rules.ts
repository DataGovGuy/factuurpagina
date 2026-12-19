import type { ExpenseStatus } from "@/types";

/**
 * Regels voor bonnen en uitgaven, vrij van database-afhankelijkheid zodat ze
 * unit-testbaar zijn en de UI dezelfde regels volgt als de server.
 *
 * TE_CONTROLEREN → VERWERKT → VERVALLEN. Een verwerkte bon hoort bij de
 * administratie (fiscale bewaarplicht) en ligt vast: corrigeren gaat via
 * vervallen verklaren en opnieuw invoeren.
 */

/** Een bon mag alleen weg zolang hij nog niet is verwerkt. */
export function canDeleteExpense(status: ExpenseStatus) {
  return status === "TE_CONTROLEREN";
}

export function isExpenseLocked(status: ExpenseStatus) {
  return status !== "TE_CONTROLEREN";
}

const nextStatuses: Record<ExpenseStatus, ExpenseStatus[]> = {
  TE_CONTROLEREN: ["TE_CONTROLEREN", "VERWERKT"],
  VERWERKT: ["VERWERKT", "VERVALLEN"],
  VERVALLEN: ["VERVALLEN"],
};

/**
 * Geeft de reden waarom een wijziging niet mag, of null als hij mag.
 * Op een vastgelegde bon zijn alleen de notities nog aan te passen.
 */
export function expenseChangeError(
  current: ExpenseStatus,
  patch: { status?: ExpenseStatus } & Record<string, unknown>,
): string | null {
  if (patch.status !== undefined && !nextStatuses[current].includes(patch.status)) {
    if (current === "TE_CONTROLEREN") return "Alleen een verwerkte bon kan vervallen worden verklaard. Deze bon kun je verwijderen.";
    return current === "VERWERKT"
      ? "Een verwerkte bon kan niet terug naar controle. Verklaar hem vervallen en voer hem opnieuw in."
      : "Een vervallen bon kan niet opnieuw in gebruik worden genomen.";
  }
  if (!isExpenseLocked(current)) return null;
  const changesContent = Object.entries(patch).some(
    ([key, value]) => value !== undefined && key !== "status" && key !== "notes",
  );
  return changesContent
    ? "Deze bon ligt vast; alleen de notities zijn nog aan te passen. Verklaar hem vervallen en voer hem opnieuw in om te corrigeren."
    : null;
}
