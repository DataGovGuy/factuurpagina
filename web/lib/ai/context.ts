import { derivedStatus, invoiceInclude } from "@/lib/invoices";
import { prisma } from "@/lib/prisma";
import { formatCurrency, formatDate } from "@/lib/format";

/**
 * Bouwt de organisatiecontext waarmee de boardleden werken.
 *
 * Dit is de enige databron die de agents te zien krijgen. Dezelfde data wordt
 * als JSON-snapshot bij elk advies opgeslagen (Advice.contextSnapshot), zodat
 * een advies altijd controleerbaar is: je ziet exact welke gegevens de agent
 * op dat moment tot zijn beschikking had.
 */

export type OrganizationContext = {
  capturedAt: string;
  organization: { id: string; name: string };
  financials: {
    openInvoicesCents: number;
    openInvoicesCount: number;
    overdueInvoicesCents: number;
    overdueInvoicesCount: number;
    paidThisYearCents: number;
  };
  openInvoices: {
    invoiceNumber: string;
    client: string;
    status: string;
    totalCents: number;
    dueDate: string | null;
  }[];
  objectives: { title: string; status: string; targetDate: string | null }[];
  recentDecisions: { title: string; decidedAt: string }[];
  documents: { name: string; uploadedAt: string }[];
  legalEntities: { name: string; legalForm: string }[];
  members: number;
};

export async function buildOrganizationContext(
  organizationId: string,
  organizationName: string,
): Promise<OrganizationContext> {
  const now = new Date();
  const startOfYear = new Date(now.getFullYear(), 0, 1);

  const [invoices, objectives, decisions, documents, legalEntities, members] = await Promise.all([
    prisma.invoice.findMany({
      where: { organizationId, documentType: "FACTUUR" },
      include: invoiceInclude,
      orderBy: { updatedAt: "desc" },
      take: 50,
    }),
    prisma.objective.findMany({
      where: { organizationId },
      orderBy: { createdAt: "desc" },
      take: 20,
    }),
    prisma.decision.findMany({
      where: { organizationId },
      orderBy: { decidedAt: "desc" },
      take: 10,
    }),
    prisma.document.findMany({
      where: { organizationId },
      orderBy: { createdAt: "desc" },
      take: 20,
    }),
    prisma.legalEntity.findMany({ where: { organizationId } }),
    prisma.membership.count({ where: { organizationId } }),
  ]);

  const open = invoices.filter((invoice) =>
    ["VERZONDEN", "TE_LAAT"].includes(derivedStatus(invoice)),
  );
  const overdue = invoices.filter((invoice) => derivedStatus(invoice) === "TE_LAAT");

  return {
    capturedAt: now.toISOString(),
    organization: { id: organizationId, name: organizationName },
    financials: {
      openInvoicesCents: open.reduce((sum, invoice) => sum + invoice.totalCents, 0),
      openInvoicesCount: open.length,
      overdueInvoicesCents: overdue.reduce((sum, invoice) => sum + invoice.totalCents, 0),
      overdueInvoicesCount: overdue.length,
      paidThisYearCents: invoices
        .filter(
          (invoice) =>
            invoice.status === "BETAALD" && invoice.paidAt !== null && invoice.paidAt >= startOfYear,
        )
        .reduce((sum, invoice) => sum + invoice.totalCents, 0),
    },
    openInvoices: open.slice(0, 15).map((invoice) => ({
      invoiceNumber: invoice.invoiceNumber,
      client: invoice.client.companyName,
      status: derivedStatus(invoice),
      totalCents: invoice.totalCents,
      dueDate: invoice.dueDate ? invoice.dueDate.toISOString().slice(0, 10) : null,
    })),
    objectives: objectives.map((objective) => ({
      title: objective.title,
      status: objective.status,
      targetDate: objective.targetDate ? objective.targetDate.toISOString().slice(0, 10) : null,
    })),
    recentDecisions: decisions.map((decision) => ({
      title: decision.title,
      decidedAt: decision.decidedAt.toISOString().slice(0, 10),
    })),
    documents: documents.map((document) => ({
      name: document.name,
      uploadedAt: document.createdAt.toISOString().slice(0, 10),
    })),
    legalEntities: legalEntities.map((entity) => ({
      name: entity.name,
      legalForm: entity.legalForm,
    })),
    members,
  };
}

/** Rendert de context als compacte tekst voor in de prompt. */
export function renderContext(context: OrganizationContext): string {
  const lines: string[] = [];
  lines.push(`Organisatie: ${context.organization.name}`);
  lines.push(`Momentopname: ${formatDate(context.capturedAt)}`);
  lines.push("");
  lines.push("Financiën:");
  lines.push(
    `- Openstaande facturen: ${context.financials.openInvoicesCount} stuk, totaal ${formatCurrency(context.financials.openInvoicesCents)}`,
  );
  lines.push(
    `- Vervallen facturen: ${context.financials.overdueInvoicesCount} stuk, totaal ${formatCurrency(context.financials.overdueInvoicesCents)}`,
  );
  lines.push(`- Betaald dit kalenderjaar: ${formatCurrency(context.financials.paidThisYearCents)}`);
  if (context.openInvoices.length > 0) {
    lines.push("");
    lines.push("Openstaande facturen (max 15):");
    for (const invoice of context.openInvoices) {
      lines.push(
        `- ${invoice.invoiceNumber} aan ${invoice.client}: ${formatCurrency(invoice.totalCents)}, status ${invoice.status}, vervaldatum ${invoice.dueDate ? formatDate(invoice.dueDate) : "onbekend"}`,
      );
    }
  }
  lines.push("");
  lines.push(
    context.objectives.length > 0
      ? `Doelstellingen:\n${context.objectives
          .map(
            (objective) =>
              `- ${objective.title} (status ${objective.status}${objective.targetDate ? `, streefdatum ${formatDate(objective.targetDate)}` : ""})`,
          )
          .join("\n")}`
      : "Doelstellingen: geen vastgelegd.",
  );
  lines.push("");
  lines.push(
    context.recentDecisions.length > 0
      ? `Eerdere besluiten:\n${context.recentDecisions
          .map((decision) => `- ${decision.title} (${formatDate(decision.decidedAt)})`)
          .join("\n")}`
      : "Eerdere besluiten: geen geregistreerd.",
  );
  lines.push("");
  lines.push(
    context.documents.length > 0
      ? `Documenten in het archief:\n${context.documents
          .map((document) => `- ${document.name} (geüpload ${formatDate(document.uploadedAt)})`)
          .join("\n")}`
      : "Documenten: geen geüpload.",
  );
  lines.push("");
  lines.push(
    context.legalEntities.length > 0
      ? `Juridische entiteiten: ${context.legalEntities.map((entity) => `${entity.name} (${entity.legalForm})`).join(", ")}`
      : "Juridische entiteiten: geen vastgelegd.",
  );
  lines.push(`Teamleden: ${context.members}`);
  return lines.join("\n");
}
