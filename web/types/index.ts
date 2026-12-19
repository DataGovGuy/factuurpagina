export const INVOICE_STATUSES = ["CONCEPT", "VERZONDEN", "BETAALD", "TE_LAAT"] as const;
export type InvoiceStatus = (typeof INVOICE_STATUSES)[number];
export type DocumentType = "FACTUUR" | "OFFERTE" | "CREDITNOTA";
export type ExpenseStatus = "TE_CONTROLEREN" | "VERWERKT" | "VERVALLEN";
export type VatPercentage = 0 | 9 | 21;

/**
 * BTW-categorie per factuurregel (NL wetsvereisten).
 * STANDARD/REDUCED/ZERO hebben een percentage; EXEMPT (vrijgesteld, o.a. KOR)
 * en REVERSE_CHARGE (BTW verlegd) hebben 0% maar vereisen een verplichte
 * vermelding op de factuur.
 */
export const VAT_CATEGORIES = ["STANDARD", "REDUCED", "ZERO", "EXEMPT", "REVERSE_CHARGE"] as const;
export type VatCategory = (typeof VAT_CATEGORIES)[number];

export const VAT_CATEGORY_LABELS: Record<VatCategory, string> = {
  STANDARD: "21% (standaard)",
  REDUCED: "9% (verlaagd)",
  ZERO: "0%",
  EXEMPT: "Vrijgesteld van btw",
  REVERSE_CHARGE: "BTW verlegd",
};

export interface ClientDTO {
  id: string;
  companyName: string;
  contactPerson: string;
  email: string;
  address: string;
  postalCode: string;
  city: string;
  kvkNumber: string;
  vatNumber: string;
  receivedCents?: number;
  outstandingCents?: number;
}

export interface ProfileDTO {
  companyName: string;
  address: string;
  postalCode: string;
  city: string;
  country: string;
  kvkNumber: string;
  vatId: string;
  /** KOR toegepast: de onderneming is vrijgesteld van btw; BTW-id is dan optioneel. */
  korApplied: boolean;
  iban: string;
  bic: string;
  email: string;
  phone: string;
  logoUrl: string | null;
  defaultInvoiceTerms: string;
  paymentTermDays: number;
  defaultHourlyRateCents: number;
}

export interface CompanySnapshot {
  companyName: string;
  address: string;
  postalCode: string;
  city: string;
  country: string;
  kvkNumber: string;
  vatId: string;
  iban: string;
  bic: string;
  email: string;
  phone: string;
  logoUrl: string | null;
  defaultInvoiceTerms: string;
}

export interface InvoiceItemDTO {
  id?: string;
  description: string;
  quantity: number;
  unitPriceCents: number;
  vatPercentage: VatPercentage;
  vatCategory: VatCategory;
  lineTotalCents?: number;
}

export interface InvoiceDTO {
  id: string;
  invoiceNumber: string;
  clientId: string;
  client?: ClientDTO;
  seller: CompanySnapshot | null;
  timeEntryIds: string[];
  issueDate: string;
  dueDate: string;
  /** Datum van levering/dienst; verplicht te vermelden als hij afwijkt van de factuurdatum. */
  supplyDate: string | null;
  documentType: DocumentType;
  /** Bij een creditnota: verwijzing naar de originele factuur. */
  creditOfId: string | null;
  creditOfNumber: string | null;
  status: InvoiceStatus;
  paidAt: string | null;
  subtotalCents: number;
  vatCents: number;
  totalCents: number;
  currency: string;
  notes: string;
  paymentReference: string;
  items: InvoiceItemDTO[];
  vatBreakdown?: { rate: VatPercentage; amountCents: number }[];
  legalWarnings?: string[];
  updatedAt: string;
}

export interface ExpenseDTO {
  id: string;
  supplier: string;
  date: string;
  amountExclCents: number;
  vatAmountCents: number;
  totalCents: number;
  category: string;
  receiptImageUrl: string | null;
  status: ExpenseStatus;
  notes: string;
  updatedAt: string;
}

export interface TimeEntryDTO {
  id: string;
  clientId: string;
  client?: Pick<ClientDTO, "id" | "companyName">;
  projectName: string;
  description: string;
  startTime: string;
  endTime: string | null;
  durationMinutes: number | null;
  hourlyRateCents: number;
  isBilled: boolean;
  invoiceId: string | null;
}

export interface DashboardDTO {
  openInvoicesCents: number;
  overdueInvoicesCents: number;
  paidThisYearCents: number;
  unbilledHours: number;
  activeTimer: TimeEntryDTO | null;
  recentInvoices: InvoiceDTO[];
  recentExpenses: ExpenseDTO[];
}
