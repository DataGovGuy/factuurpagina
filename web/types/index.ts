export const INVOICE_STATUSES = ["CONCEPT", "VERZONDEN", "BETAALD", "TE_LAAT"] as const;
export type InvoiceStatus = (typeof INVOICE_STATUSES)[number];
export type DocumentType = "FACTUUR" | "OFFERTE";
export type ExpenseStatus = "TE_CONTROLEREN" | "VERWERKT";
export type VatPercentage = 0 | 9 | 21;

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
  totalRevenueCents?: number;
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
  documentType: DocumentType;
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
