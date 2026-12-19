import { z } from "zod";

const text = (max = 500) => z.string().trim().max(max).default("");
const email = z.union([z.literal(""), z.string().trim().email("Ongeldig e-mailadres")]).default("");
const dateString = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}$/, "Gebruik een geldige datum")
  .refine((value) => {
    const date = new Date(`${value}T12:00:00`);
    if (Number.isNaN(date.getTime())) return false;
    // JS rolt ongeldige datums door (bijv. 30 februari -> 2 maart);
    // vergelijk daarom de afzonderlijke componenten (test 2026-12-19).
    const [year, month, day] = value.split("-").map(Number);
    return date.getFullYear() === year && date.getMonth() === month - 1 && date.getDate() === day;
  }, "Ongeldige datum");
const money = z.coerce.number().int().min(0).max(1_000_000_000);
const vatPercentage = z.union([z.literal(0), z.literal(9), z.literal(21)]);

export const clientInputSchema = z.object({
  companyName: z.string().trim().min(1, "Bedrijfsnaam is verplicht").max(200),
  contactPerson: text(200),
  email,
  address: text(300),
  postalCode: text(50),
  city: text(100),
  kvkNumber: text(50),
  vatNumber: text(50),
});

export const profileInputSchema = z.object({
  companyName: text(200),
  address: text(300),
  postalCode: text(50),
  city: text(100),
  country: text(100),
  kvkNumber: text(50),
  vatId: text(50),
  iban: text(100),
  bic: text(50),
  email,
  phone: text(100),
  logoUrl: z.string().max(2048).nullable().optional(),
  defaultInvoiceTerms: text(2000),
  paymentTermDays: z.coerce.number().int().min(0).max(365).default(30),
  defaultHourlyRateCents: money.default(8500),
});

export const invoiceItemInputSchema = z.object({
  description: z.string().trim().min(1, "Omschrijving is verplicht").max(1000),
  quantity: z.coerce.number().positive().max(1_000_000),
  unitPriceCents: money,
  vatPercentage,
});

export const invoiceInputSchema = z.object({
  clientId: z.string().min(1, "Selecteer een klant"),
  issueDate: dateString,
  dueDate: dateString.optional(),
  documentType: z.enum(["FACTUUR", "OFFERTE"]).default("FACTUUR"),
  status: z.enum(["CONCEPT", "VERZONDEN", "BETAALD"]).default("CONCEPT"),
  notes: text(2000),
  paymentReference: text(200),
  items: z.array(invoiceItemInputSchema).min(1, "Voeg minimaal één factuurregel toe").max(200),
  timeEntryIds: z.array(z.string()).max(500).default([]),
});

export const invoicePatchSchema = z
  .object({
    clientId: z.string().min(1).optional(),
    issueDate: dateString.optional(),
    dueDate: dateString.optional(),
    status: z.enum(["CONCEPT", "VERZONDEN", "BETAALD"]).optional(),
    notes: z.string().trim().max(2000).optional(),
    paymentReference: z.string().trim().max(200).optional(),
    items: z.array(invoiceItemInputSchema).min(1).max(200).optional(),
    timeEntryIds: z.array(z.string()).max(500).optional(),
  })
  .refine((value) => Object.keys(value).length > 0, "Geen wijzigingen opgegeven");

export const expenseInputSchema = z.object({
  supplier: z.string().trim().min(1, "Leverancier is verplicht").max(200),
  date: dateString,
  amountExclCents: money,
  vatAmountCents: money.default(0),
  category: text(100),
  receiptImageUrl: z.string().max(2048).nullable().optional(),
  status: z.enum(["TE_CONTROLEREN", "VERWERKT"]).default("TE_CONTROLEREN"),
  notes: text(2000),
});

export const expensePatchSchema = expenseInputSchema.partial();

export const timeEntryInputSchema = z.object({
  clientId: z.string().min(1, "Selecteer een klant"),
  projectName: text(200),
  description: z.string().trim().min(1, "Omschrijving is verplicht").max(1000),
  startTime: z.string().min(1),
  endTime: z.string().nullable().optional(),
  durationMinutes: z.coerce.number().int().min(0).max(100_000).nullable().optional(),
  hourlyRateCents: money,
}).strict();

export const timeEntryPatchSchema = timeEntryInputSchema.partial();

export const legalEntityInputSchema = z.object({
  name: z.string().trim().min(1, "Naam is verplicht").max(200),
  legalForm: text(50).default("BV"),
  kvkNumber: text(50),
  vatId: text(50),
  address: text(300),
  postalCode: text(50),
  city: text(100),
  isDefault: z.boolean().default(false),
});

export const legalEntityPatchSchema = legalEntityInputSchema.partial();

export const objectiveInputSchema = z.object({
  title: z.string().trim().min(1, "Titel is verplicht").max(200),
  description: text(2000),
  status: z.enum(["ACTIEF", "BEHAALD", "GEPARKEERD"]).default("ACTIEF"),
  targetDate: dateString.nullable().optional(),
});

export const objectivePatchSchema = objectiveInputSchema.partial();

export const decisionInputSchema = z.object({
  title: z.string().trim().min(1, "Titel is verplicht").max(200),
  context: text(4000),
  decision: z.string().trim().min(1, "Besluit is verplicht").max(4000),
  decidedAt: dateString.optional(),
});
