import type { ExpenseStatus, InvoiceStatus } from "@/types";

export const invoiceStatusLabels: Record<InvoiceStatus, string> = {
  CONCEPT: "Concept",
  VERZONDEN: "Verzonden",
  BETAALD: "Betaald",
  TE_LAAT: "Te laat",
};

export const invoiceStatusStyles: Record<InvoiceStatus, string> = {
  CONCEPT: "bg-slate-100 text-slate-700 border-slate-200",
  VERZONDEN: "bg-blue-50 text-blue-700 border-blue-200",
  BETAALD: "bg-brand-100 text-brand-800 border-brand-200",
  TE_LAAT: "bg-red-50 text-red-700 border-red-200",
};

export const expenseStatusLabels: Record<ExpenseStatus, string> = {
  TE_CONTROLEREN: "Te controleren",
  VERWERKT: "Verwerkt",
  VERVALLEN: "Vervallen",
};

export const expenseCategories = [
  "Algemeen",
  "Kantoor",
  "Software",
  "Reizen",
  "Marketing",
  "Vakliteratuur",
  "Telecommunicatie",
  "Overig",
];
