import { NextResponse } from "next/server";
import { errorResponse, requireUser, requireWriter } from "@/lib/api";
import { createInvoice, ensureProfile, invoiceInclude, presentInvoice } from "@/lib/invoices";
import { prisma } from "@/lib/prisma";
import { Prisma } from "@/lib/generated/prisma/client";
import { invoiceInputSchema } from "@/lib/validations";

export async function GET(request: Request) {
  try {
    const ctx = await requireUser();
    const { searchParams } = new URL(request.url);
    const status = searchParams.get("status");
    const clientId = searchParams.get("clientId");
    const where: Prisma.InvoiceWhereInput = { organizationId: ctx.organizationId };
    if (clientId) where.clientId = clientId;
    const [invoices, profile] = await Promise.all([
      prisma.invoice.findMany({ where, include: invoiceInclude, orderBy: { issueDate: "desc" } }),
      ensureProfile(ctx),
    ]);
    const presented = invoices.map((invoice) => presentInvoice(invoice, profile));
    return NextResponse.json(status ? presented.filter((invoice) => invoice.status === status) : presented);
  } catch (error) {
    return errorResponse(error);
  }
}

export async function POST(request: Request) {
  try {
    const ctx = await requireWriter();
    const input = invoiceInputSchema.parse(await request.json());
    const invoice = await createInvoice(ctx, input);
    return NextResponse.json(invoice, { status: 201 });
  } catch (error) {
    return errorResponse(error);
  }
}
