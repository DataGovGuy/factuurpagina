import { NextResponse } from "next/server";
import { errorResponse, requireUser, requireWriter } from "@/lib/api";
import { prisma } from "@/lib/prisma";
import { clientInputSchema } from "@/lib/validations";

const clientInclude = {
  invoices: { select: { documentType: true, status: true, totalCents: true, dueDate: true } },
} as const;

function presentClient(client: {
  id: string;
  companyName: string;
  contactPerson: string;
  email: string;
  address: string;
  postalCode: string;
  city: string;
  kvkNumber: string;
  vatNumber: string;
  invoices: { documentType: string; status: string; totalCents: number; dueDate: Date }[];
}) {
  return {
    id: client.id,
    companyName: client.companyName,
    contactPerson: client.contactPerson,
    email: client.email,
    address: client.address,
    postalCode: client.postalCode,
    city: client.city,
    kvkNumber: client.kvkNumber,
    vatNumber: client.vatNumber,
    totalRevenueCents: client.invoices
      .filter((invoice) => invoice.documentType === "FACTUUR" && invoice.status === "BETAALD")
      .reduce((sum, invoice) => sum + invoice.totalCents, 0),
    outstandingCents: client.invoices
      .filter((invoice) => invoice.documentType === "FACTUUR" && (invoice.status === "VERZONDEN" || invoice.status === "TE_LAAT"))
      .reduce((sum, invoice) => sum + invoice.totalCents, 0),
  };
}

export async function GET() {
  try {
    const ctx = await requireUser();
    const clients = await prisma.client.findMany({
      where: { organizationId: ctx.organizationId },
      include: clientInclude,
      orderBy: { companyName: "asc" },
    });
    return NextResponse.json(clients.map(presentClient));
  } catch (error) {
    return errorResponse(error);
  }
}

export async function POST(request: Request) {
  try {
    const ctx = await requireWriter();
    const input = clientInputSchema.parse(await request.json());
    const client = await prisma.client.create({
      data: { ...input, userId: ctx.userId, organizationId: ctx.organizationId },
      include: clientInclude,
    });
    return NextResponse.json(presentClient(client), { status: 201 });
  } catch (error) {
    return errorResponse(error);
  }
}
