import { HttpError } from "./errors";
import { prisma } from "./prisma";
import { Prisma } from "./generated/prisma/client";
import type { Client, UserProfile } from "./generated/prisma/client";
import type { CompanySnapshot, DocumentType, InvoiceDTO, InvoiceStatus, VatCategory, VatPercentage } from "@/types";
import type { z } from "zod";
import type { invoiceInputSchema, invoicePatchSchema } from "./validations";
import { calculateTotals } from "./totals";
import {
  VAT_CATEGORY_PERCENTAGE,
  formatInvoiceNumber,
  immutableViolation,
  parseInvoiceNumber,
  vatCategoryForPercentage,
} from "./invoice-rules";

export { calculateTotals } from "./totals";

/**
 * De actor die een actie uitvoert: de ingelogde gebruiker plus de organisatie
 * (tenant) waarin hij werkt. Alle data-toegang scopet op organizationId;
 * userId wordt meegeschreven als audit-informatie (wie maakte het aan).
 */
export type Actor = { userId: string; organizationId: string };

export const invoiceInclude = {
  client: true,
  items: { orderBy: { sortOrder: "asc" } },
  timeEntries: { select: { id: true } },
} satisfies Prisma.InvoiceInclude;

export type InvoiceWithRelations = Prisma.InvoiceGetPayload<{ include: typeof invoiceInclude }>;
type InvoiceInput = z.infer<typeof invoiceInputSchema>;
type InvoicePatch = z.infer<typeof invoicePatchSchema>;
type Totals = ReturnType<typeof calculateTotals>;

const MAX_DATABASE_INT = 2_000_000_000;
const TIME_ZONE = "Europe/Amsterdam";

function dayKey(date: Date) {
  const parts = new Intl.DateTimeFormat("en", {
    timeZone: TIME_ZONE,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(date);
  const value = (type: Intl.DateTimeFormatPartTypes) =>
    parts.find((part) => part.type === type)?.value || "";
  return `${value("year")}-${value("month")}-${value("day")}`;
}

export function isOverdue(dueDate: Date, now = new Date()) {
  return dayKey(dueDate) < dayKey(now);
}

export function derivedStatus(
  invoice: Pick<InvoiceWithRelations, "status" | "dueDate" | "documentType">,
): InvoiceStatus {
  if (invoice.status === "CONCEPT" || invoice.status === "BETAALD") return invoice.status;
  // Offertes en creditnota's kennen geen "te laat": een creditnota verlaagt
  // juist de openstaande post en heeft geen vervaldatum-risico.
  if (invoice.documentType === "OFFERTE" || invoice.documentType === "CREDITNOTA") return "VERZONDEN";
  return isOverdue(invoice.dueDate) ? "TE_LAAT" : "VERZONDEN";
}

export function legalWarnings(
  invoice: {
    invoiceNumber: string;
    issueDate: Date;
    dueDate: Date;
    items: { description: string; vatCategory?: string }[];
    client: { companyName: string; address: string; postalCode: string; city: string; vatNumber?: string };
  },
  profile: (UserProfile & { korApplied?: boolean }) | null,
) {
  const warnings: string[] = [];
  if (!profile?.companyName) warnings.push("Uw bedrijfsnaam ontbreekt bij Factuurgegevens.");
  if (!profile?.address || !profile?.postalCode || !profile?.city) warnings.push("Uw volledige adres ontbreekt.");
  if (!profile?.kvkNumber) warnings.push("Uw KVK-nummer ontbreekt.");
  // Bij KOR is de onderneming vrijgesteld van btw en is een BTW-id niet verplicht.
  if (!profile?.vatId && !profile?.korApplied) warnings.push("Uw BTW-id ontbreekt.");
  if (!invoice.client.companyName) warnings.push("De klantnaam ontbreekt.");
  if (!invoice.client.address || !invoice.client.postalCode || !invoice.client.city) {
    warnings.push("Het volledige adres van de klant ontbreekt.");
  }
  // Bij BTW verlegd is het BTW-nummer van de afnemer verplicht op de factuur.
  if (invoice.items.some((item) => item.vatCategory === "REVERSE_CHARGE") && !invoice.client.vatNumber) {
    warnings.push("Bij BTW verlegd is het BTW-nummer van de klant verplicht.");
  }
  if (!invoice.invoiceNumber) warnings.push("Het documentnummer ontbreekt.");
  if (!invoice.issueDate || !invoice.dueDate) warnings.push("Documentdatum en verval- of geldigheidsdatum zijn verplicht.");
  if (!invoice.items.length || invoice.items.some((item) => !item.description.trim())) {
    warnings.push("Elke documentregel heeft een omschrijving.");
  }
  return warnings;
}

type LegalSnapshot = {
  company: CompanySnapshot;
  client: NonNullable<InvoiceDTO["client"]>;
};

function createLegalSnapshot(profile: UserProfile, client: Client) {
  const snapshot: LegalSnapshot = {
    company: {
      companyName: profile.companyName,
      address: profile.address,
      postalCode: profile.postalCode,
      city: profile.city,
      country: profile.country,
      kvkNumber: profile.kvkNumber,
      vatId: profile.vatId,
      iban: profile.iban,
      bic: profile.bic,
      email: profile.email,
      phone: profile.phone,
      logoUrl: profile.logoUrl,
      defaultInvoiceTerms: profile.defaultInvoiceTerms,
    },
    client: {
      id: client.id,
      companyName: client.companyName,
      contactPerson: client.contactPerson,
      email: client.email,
      address: client.address,
      postalCode: client.postalCode,
      city: client.city,
      kvkNumber: client.kvkNumber,
      vatNumber: client.vatNumber,
    },
  };
  return JSON.stringify(snapshot);
}

function readLegalSnapshot(value: string | null): LegalSnapshot | null {
  if (!value) return null;
  try {
    const parsed = JSON.parse(value) as LegalSnapshot;
    return parsed.company && parsed.client ? parsed : null;
  } catch {
    return null;
  }
}

/** Enrich een item-invoer met het BTW-percentage dat bij de categorie hoort. */
function toTotalItem(item: { description: string; quantity: number; unitPriceCents: number; vatCategory: VatCategory }) {
  return {
    description: item.description,
    quantity: item.quantity,
    unitPriceCents: item.unitPriceCents,
    vatCategory: item.vatCategory,
    vatPercentage: VAT_CATEGORY_PERCENTAGE[item.vatCategory],
  };
}

/** De categorie van een opgeslagen regel (valt terug op het percentage voor legacy-data). */
function storedVatCategory(item: { vatPercentage: number; vatCategory?: string | null }): VatCategory {
  const value = item.vatCategory;
  if (value === "STANDARD" || value === "REDUCED" || value === "ZERO" || value === "EXEMPT" || value === "REVERSE_CHARGE") {
    return value;
  }
  return vatCategoryForPercentage(item.vatPercentage);
}

export function presentInvoice(invoice: InvoiceWithRelations, profile?: UserProfile | null): InvoiceDTO {
  const totals = calculateTotals(
    invoice.items.map((item) => ({
      description: item.description,
      quantity: item.quantity,
      unitPriceCents: item.unitPriceCents,
      vatPercentage: item.vatPercentage as VatPercentage,
    })),
  );
  const snapshot = readLegalSnapshot(invoice.legalSnapshot);
  return {
    id: invoice.id,
    invoiceNumber: invoice.invoiceNumber,
    clientId: invoice.clientId,
    client: snapshot?.client ?? {
      id: invoice.client.id,
      companyName: invoice.client.companyName,
      contactPerson: invoice.client.contactPerson,
      email: invoice.client.email,
      address: invoice.client.address,
      postalCode: invoice.client.postalCode,
      city: invoice.client.city,
      kvkNumber: invoice.client.kvkNumber,
      vatNumber: invoice.client.vatNumber,
    },
    seller: snapshot?.company ?? null,
    timeEntryIds: invoice.timeEntries.map((entry) => entry.id),
    issueDate: invoice.issueDate.toISOString(),
    dueDate: invoice.dueDate.toISOString(),
    supplyDate: invoice.supplyDate ? invoice.supplyDate.toISOString() : null,
    documentType: invoice.documentType as DocumentType,
    creditOfId: invoice.creditOfId ?? null,
    creditOfNumber: invoice.creditOfNumber ?? null,
    status: derivedStatus(invoice),
    paidAt: invoice.paidAt?.toISOString() ?? null,
    subtotalCents: invoice.subtotalCents,
    vatCents: invoice.vatCents,
    totalCents: invoice.totalCents,
    currency: invoice.currency,
    notes: invoice.notes,
    paymentReference: invoice.paymentReference,
    items: invoice.items.map((item) => ({
      id: item.id,
      description: item.description,
      quantity: item.quantity,
      unitPriceCents: item.unitPriceCents,
      vatPercentage: item.vatPercentage as VatPercentage,
      vatCategory: storedVatCategory(item),
      lineTotalCents: item.lineTotalCents,
    })),
    vatBreakdown: totals.vatBreakdown as { rate: VatPercentage; amountCents: number }[],
    legalWarnings: profile ? legalWarnings(invoice, profile) : undefined,
    updatedAt: invoice.updatedAt.toISOString(),
  };
}

/** Het bedrijfsprofiel hoort bij de organisatie (tenant), niet bij één user. */
export async function ensureProfile(actor: Actor) {
  return prisma.userProfile.upsert({
    where: { organizationId: actor.organizationId },
    create: { userId: actor.userId, organizationId: actor.organizationId },
    update: {},
  });
}

function asDate(value: string) {
  return new Date(`${value}T12:00:00Z`);
}

function addDays(value: Date, days: number) {
  const result = new Date(value);
  result.setUTCDate(result.getUTCDate() + days);
  return result;
}

function assertTotals(totals: Totals) {
  const values = [
    totals.subtotalCents,
    totals.vatCents,
    totals.totalCents,
    ...totals.lines.map((line) => line.lineTotalCents),
    ...totals.vatBreakdown.map((entry) => entry.amountCents),
  ];
  // Negatieve bedragen zijn toegestaan (creditnota's), maar wel begrensd.
  if (values.some((value) => !Number.isSafeInteger(value) || Math.abs(value) > MAX_DATABASE_INT)) {
    throw new HttpError(400, "Een regel- of totaalbedrag is te groot. Verlaag het aantal of de prijs.");
  }
}

async function highestExistingNumber(
  tx: Prisma.TransactionClient,
  organizationId: string,
  year: number,
  documentType: DocumentType,
) {
  const documents = await tx.invoice.findMany({
    where: { organizationId, documentType },
    select: { invoiceNumber: true },
  });
  return documents.reduce((highest, document) => {
    const parsed = parseInvoiceNumber(document.invoiceNumber);
    return parsed && parsed.year === year ? Math.max(highest, parsed.sequence) : highest;
  }, 0);
}

async function findOrBackfillCounter(
  tx: Prisma.TransactionClient,
  actor: Actor,
  year: number,
  documentType: DocumentType,
) {
  const existing = await tx.invoiceCounter.findUnique({
    where: { organizationId_year_documentType: { organizationId: actor.organizationId, year, documentType } },
  });
  if (existing) return existing;
  const lastNumber = await highestExistingNumber(tx, actor.organizationId, year, documentType);
  return tx.invoiceCounter.create({
    data: { userId: actor.userId, organizationId: actor.organizationId, year, documentType, lastNumber },
  });
}

async function allocateInvoiceNumber(
  tx: Prisma.TransactionClient,
  actor: Actor,
  year: number,
  documentType: DocumentType,
) {
  const counter = await findOrBackfillCounter(tx, actor, year, documentType);
  const highest = await highestExistingNumber(tx, actor.organizationId, year, documentType);
  const nextNumber = Math.max(counter.lastNumber, highest) + 1;
  const updated = await tx.invoiceCounter.updateMany({
    where: { id: counter.id, lastNumber: counter.lastNumber },
    data: { lastNumber: nextNumber },
  });
  if (updated.count !== 1) throw new HttpError(409, "De nummering is ondertussen gewijzigd. Probeer opnieuw.");
  return formatInvoiceNumber(year, nextNumber, documentType);
}

async function markTimeEntriesBilled(
  tx: Prisma.TransactionClient,
  actor: Actor,
  clientId: string,
  invoiceId: string,
  ids: string[],
) {
  const uniqueIds = [...new Set(ids)];
  if (!uniqueIds.length) return;
  const result = await tx.timeEntry.updateMany({
    where: {
      id: { in: uniqueIds },
      organizationId: actor.organizationId,
      clientId,
      isBilled: false,
      invoiceId: null,
      endTime: { not: null },
    },
    data: { isBilled: true, invoiceId },
  });
  if (result.count !== uniqueIds.length) {
    throw new HttpError(400, "Een of meer uren zijn al gefactureerd, gekoppeld of horen bij een andere klant.");
  }
}

async function unlinkTimeEntries(tx: Prisma.TransactionClient, invoiceId: string) {
  await tx.timeEntry.updateMany({
    where: { invoiceId },
    data: { invoiceId: null, isBilled: false },
  });
}

function assertTimeLinks(documentType: DocumentType, ids: string[] | undefined) {
  if (documentType !== "FACTUUR" && ids?.length) {
    throw new HttpError(400, "Uren kunnen alleen aan een factuur worden gekoppeld, niet aan een offerte of creditnota.");
  }
}

function assertTransition(current: string, next: InvoiceInput["status"], documentType: DocumentType) {
  if (current === "BETAALD") throw new HttpError(409, "Betaalde facturen zijn vergrendeld.");
  if (documentType === "OFFERTE" && next === "BETAALD") {
    throw new HttpError(400, "Een offerte kan niet als betaald worden gemarkeerd.");
  }
  if (current === "CONCEPT") {
    if (next === "BETAALD") throw new HttpError(400, "Markeer het document eerst als verzonden.");
    return;
  }
  if (next === "CONCEPT") {
    throw new HttpError(409, "Een verzonden document kan niet terug naar concept.");
  }
}

function itemCreateData(totals: Totals) {
  return totals.lines.map((item, index) => ({
    description: item.description,
    quantity: item.quantity,
    unitPriceCents: item.unitPriceCents,
    vatPercentage: item.vatPercentage,
    vatCategory: (item as { vatCategory?: VatCategory }).vatCategory ?? vatCategoryForPercentage(item.vatPercentage),
    lineTotalCents: item.lineTotalCents,
    sortOrder: index,
  }));
}

export async function createInvoice(actor: Actor, input: InvoiceInput) {
  if (input.status === "BETAALD") {
    throw new HttpError(400, "Een document kan niet direct als betaald worden aangemaakt.");
  }
  assertTimeLinks(input.documentType, input.timeEntryIds);
  const client = await prisma.client.findFirst({ where: { id: input.clientId, organizationId: actor.organizationId } });
  if (!client) throw new HttpError(404, "Klant niet gevonden");

  // Creditnota's verwijzen verplicht naar een verzonden factuur van dezelfde klant.
  let creditOf: { id: string; invoiceNumber: string } | null = null;
  if (input.documentType === "CREDITNOTA") {
    if (!input.creditOfId) throw new HttpError(400, "Een creditnota moet verwijzen naar een originele factuur.");
    const original = await prisma.invoice.findFirst({
      where: { id: input.creditOfId, organizationId: actor.organizationId },
    });
    if (!original) throw new HttpError(404, "De originele factuur is niet gevonden.");
    if (original.documentType !== "FACTUUR") {
      throw new HttpError(400, "Een creditnota kan alleen bij een factuur horen, niet bij een offerte of andere creditnota.");
    }
    if (original.status === "CONCEPT") {
      throw new HttpError(400, "Een conceptfactuur kan niet gecrediteerd worden; markeer hem eerst als verzonden.");
    }
    if (original.clientId !== client.id) {
      throw new HttpError(400, "De creditnota moet bij dezelfde klant horen als de originele factuur.");
    }
    creditOf = { id: original.id, invoiceNumber: original.invoiceNumber };
  }

  const profile = await ensureProfile(actor);
  const issueDate = asDate(input.issueDate);
  const dueDate = input.dueDate ? asDate(input.dueDate) : addDays(issueDate, profile.paymentTermDays);
  const supplyDate = input.supplyDate ? asDate(input.supplyDate) : null;
  const totals = calculateTotals(input.items.map(toTotalItem));
  assertTotals(totals);

  const invoice = await prisma.$transaction(async (tx) => {
    const invoiceNumber = await allocateInvoiceNumber(
      tx,
      actor,
      issueDate.getFullYear(),
      input.documentType,
    );
    const candidate = { invoiceNumber, issueDate, dueDate, items: totals.lines, client };
    if (input.status === "VERZONDEN") {
      const warnings = legalWarnings(candidate, profile);
      if (warnings.length) throw new HttpError(400, warnings.join(" "));
    }
    const created = await tx.invoice.create({
      data: {
        userId: actor.userId,
        organizationId: actor.organizationId,
        clientId: client.id,
        invoiceNumber,
        issueDate,
        dueDate,
        supplyDate,
        creditOfId: creditOf?.id ?? null,
        creditOfNumber: creditOf?.invoiceNumber ?? null,
        documentType: input.documentType,
        status: input.status,
        subtotalCents: totals.subtotalCents,
        vatCents: totals.vatCents,
        totalCents: totals.totalCents,
        notes: input.notes,
        paymentReference: input.paymentReference || invoiceNumber,
        legalSnapshot: input.status === "VERZONDEN" ? createLegalSnapshot(profile, client) : null,
        items: { create: itemCreateData(totals) },
      },
      include: invoiceInclude,
    });
    if (input.documentType === "FACTUUR") {
      await markTimeEntriesBilled(tx, actor, client.id, created.id, input.timeEntryIds);
      if (input.timeEntryIds.length) {
        return tx.invoice.findFirstOrThrow({ where: { id: created.id }, include: invoiceInclude });
      }
    }
    return created;
  });
  return presentInvoice(invoice, profile);
}

export async function updateInvoice(id: string, actor: Actor, input: InvoicePatch) {
  const existing = await prisma.invoice.findFirst({ where: { id, organizationId: actor.organizationId }, include: invoiceInclude });
  if (!existing) throw new HttpError(404, "Document niet gevonden");
  if (existing.status === "BETAALD") throw new HttpError(409, "Betaalde facturen zijn vergrendeld.");
  const documentType = existing.documentType as DocumentType;

  // Een verzonden document is fiscaal onveranderlijk (review 2026-12-19):
  // alleen status, notities en betalingskenmerk mogen nog wijzigen.
  const patchKeys = (Object.keys(input) as (keyof InvoicePatch)[]).filter((key) => input[key] !== undefined);
  const violation = immutableViolation(existing.status, patchKeys);
  if (violation.length > 0) {
    throw new HttpError(
      409,
      "Een verzonden document is onveranderlijk. Wijzig alleen de status, notities of het betalingskenmerk; maak een creditnota voor inhoudelijke correcties.",
    );
  }

  assertTimeLinks(documentType, input.timeEntryIds);
  const profile = await ensureProfile(actor);
  const client = input.clientId
    ? await prisma.client.findFirst({ where: { id: input.clientId, organizationId: actor.organizationId } })
    : existing.client;
  if (!client) throw new HttpError(404, "Klant niet gevonden");
  const issueDate = input.issueDate ? asDate(input.issueDate) : existing.issueDate;
  const numberingYear = parseInvoiceNumber(existing.invoiceNumber)?.year ?? Number(existing.invoiceNumber.slice(0, 4));
  if (issueDate.getFullYear() !== numberingYear) {
    throw new HttpError(400, "Het jaar van de documentdatum kan niet worden gewijzigd. Maak een nieuw document voor dit jaar.");
  }
  const dueDate = input.dueDate ? asDate(input.dueDate) : existing.dueDate;
  const itemInputs = input.items
    ? input.items.map(toTotalItem)
    : existing.items.map((item) => ({
        description: item.description,
        quantity: item.quantity,
        unitPriceCents: item.unitPriceCents,
        vatCategory: storedVatCategory(item),
        vatPercentage: item.vatPercentage as VatPercentage,
      }));
  // Tekencontrole op regelniveau (de schema-controle kent het documenttype niet bij patches).
  if (input.items) {
    for (const item of input.items) {
      const lineTotal = item.quantity * item.unitPriceCents;
      if (documentType === "CREDITNOTA" && lineTotal >= 0) {
        throw new HttpError(400, "Regels van een creditnota moeten een negatief bedrag hebben.");
      }
      if (documentType !== "CREDITNOTA" && (item.quantity <= 0 || item.unitPriceCents < 0)) {
        throw new HttpError(400, "Aantal en prijs moeten positief zijn; negatieve bedragen horen bij een creditnota.");
      }
    }
  }
  const totals = calculateTotals(itemInputs);
  assertTotals(totals);
  const status = (input.status ?? (existing.status === "TE_LAAT" ? "VERZONDEN" : existing.status)) as InvoiceInput["status"];
  assertTransition(existing.status, status, documentType);
  const relinkRequired = input.timeEntryIds !== undefined || client.id !== existing.clientId;

  const invoice = await prisma.$transaction(async (tx) => {
    const current = await tx.invoice.findFirst({ where: { id, organizationId: actor.organizationId }, include: invoiceInclude });
    if (!current) throw new HttpError(404, "Document niet gevonden");
    if (current.updatedAt.getTime() !== existing.updatedAt.getTime()) {
      throw new HttpError(409, "Dit document is ondertussen gewijzigd. Ververs de pagina en probeer opnieuw.");
    }
    if (current.status === "BETAALD") throw new HttpError(409, "Betaalde facturen zijn vergrendeld.");
    const candidate = {
      invoiceNumber: current.invoiceNumber,
      issueDate,
      dueDate,
      items: totals.lines,
      client,
    };
    if (status === "VERZONDEN" || status === "BETAALD") {
      const warnings = legalWarnings(candidate, profile);
      if (warnings.length) throw new HttpError(400, warnings.join(" "));
    }
    if (relinkRequired) {
      await unlinkTimeEntries(tx, id);
      if (documentType === "FACTUUR" && input.timeEntryIds) {
        await markTimeEntriesBilled(tx, actor, client.id, id, input.timeEntryIds);
      }
    }
    if (input.items) await tx.invoiceItem.deleteMany({ where: { invoiceId: id } });
    return tx.invoice.update({
      where: { id },
      data: {
        clientId: client.id,
        issueDate,
        dueDate,
        status,
        paidAt: status === "BETAALD" ? current.paidAt ?? new Date() : current.paidAt,
        subtotalCents: totals.subtotalCents,
        vatCents: totals.vatCents,
        totalCents: totals.totalCents,
        notes: input.notes ?? current.notes,
        paymentReference: input.paymentReference ?? current.paymentReference,
        // De wettelijke snapshot wordt alleen bij het verzenden aangemaakt en
        // daarna NOOIT meer overschreven (review 2026-12-19).
        legalSnapshot: current.legalSnapshot ?? (status === "VERZONDEN" ? createLegalSnapshot(profile, client) : null),
        items: input.items ? { create: itemCreateData(totals) } : undefined,
      },
      include: invoiceInclude,
    });
  });
  return presentInvoice(invoice, profile);
}

export async function deleteInvoice(id: string, actor: Actor) {
  await prisma.$transaction(async (tx) => {
    const existing = await tx.invoice.findFirst({ where: { id, organizationId: actor.organizationId } });
    if (!existing) throw new HttpError(404, "Document niet gevonden");
    if (existing.status !== "CONCEPT") {
      throw new HttpError(409, "Alleen conceptdocumenten kunnen worden verwijderd.");
    }
    const documentType = existing.documentType as DocumentType;
    const year = parseInvoiceNumber(existing.invoiceNumber)?.year ?? Number(existing.invoiceNumber.slice(0, 4));
    const counter = await findOrBackfillCounter(tx, actor, year, documentType);
    const latestNumber = formatInvoiceNumber(year, counter.lastNumber, documentType);
    if (existing.invoiceNumber !== latestNumber) {
      throw new HttpError(409, "Alleen het nieuwste concept kan worden verwijderd om de nummering aaneengesloten te houden.");
    }
    await unlinkTimeEntries(tx, id);
    const deleted = await tx.invoice.deleteMany({ where: { id, organizationId: actor.organizationId, status: "CONCEPT" } });
    if (deleted.count !== 1) throw new HttpError(409, "Het document is ondertussen verzonden of verwijderd.");
    const updated = await tx.invoiceCounter.updateMany({
      where: { id: counter.id, lastNumber: counter.lastNumber },
      data: { lastNumber: { decrement: 1 } },
    });
    if (updated.count !== 1) throw new HttpError(409, "De nummering is ondertussen gewijzigd. Probeer opnieuw.");
  });
}
