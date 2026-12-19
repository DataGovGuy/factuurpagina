import { dayKey } from "./dates";

/**
 * Debiteurencijfers voor de cockpit, het administratie-overzicht en de
 * relaties. Alle schermen gebruiken deze functie, zodat ze altijd dezelfde bedragen tonen.
 * Alle bedragen zijn inclusief btw. Creditnota's hebben een negatief totaal:
 * - van een openstaande factuur gaan de verzonden creditnota's af;
 * - een open creditnota op een al betaalde factuur is geld dat nog terug moet
 *   en verlaagt het openstaande saldo;
 * - een verrekende creditnota op een betaalde factuur verlaagt het ontvangen bedrag.
 */
export type ReceivableDocument = {
  id: string;
  documentType: string;
  status: string;
  dueDate: Date;
  paidAt: Date | null;
  totalCents: number;
  creditOfId: string | null;
};

export function summarizeReceivables<T extends ReceivableDocument>(documents: T[], now = new Date()) {
  const today = dayKey(now);
  const year = today.slice(0, 4);
  const sent = documents.filter((document) => document.status !== "CONCEPT");
  const invoices = sent.filter((document) => document.documentType === "FACTUUR");
  const credits = sent.filter((document) => document.documentType === "CREDITNOTA");

  const open = invoices
    .filter((invoice) => invoice.status !== "BETAALD")
    .map((invoice) => ({
      invoice,
      dueDay: dayKey(invoice.dueDate),
      amountCents: credits
        .filter((credit) => credit.creditOfId === invoice.id)
        .reduce((sum, credit) => sum + credit.totalCents, invoice.totalCents),
    }));
  const openIds = new Set(open.map((item) => item.invoice.id));
  const otherCredits = credits.filter((credit) => !credit.creditOfId || !openIds.has(credit.creditOfId));
  const toRefund = otherCredits.filter((credit) => credit.status !== "BETAALD");

  // Een volledig gecrediteerde factuur hoeft niemand meer te betalen.
  const payable = open.filter((item) => item.amountCents > 0);
  const overdue = payable
    .filter((item) => item.dueDay < today)
    .sort((a, b) => a.dueDay.localeCompare(b.dueDay));
  const received = [...invoices, ...otherCredits].filter((document) => document.status === "BETAALD");
  const receivedThisYear = received.filter(
    (document) => document.paidAt !== null && dayKey(document.paidAt).startsWith(year),
  );

  const total = (items: { amountCents: number }[]) => items.reduce((sum, item) => sum + item.amountCents, 0);
  return {
    openCents: total(open) + toRefund.reduce((sum, credit) => sum + credit.totalCents, 0),
    openCount: payable.length,
    overdueCents: total(overdue),
    overdueCount: overdue.length,
    overdue,
    receivedCents: received.reduce((sum, document) => sum + document.totalCents, 0),
    receivedThisYearCents: receivedThisYear.reduce((sum, document) => sum + document.totalCents, 0),
  };
}
