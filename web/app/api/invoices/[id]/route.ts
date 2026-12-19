import { NextResponse } from "next/server";
import { errorResponse, HttpError, requireUser, requireWriter } from "@/lib/api";
import { deleteInvoice, ensureProfile, invoiceInclude, presentInvoice, updateInvoice } from "@/lib/invoices";
import { prisma } from "@/lib/prisma";
import { invoicePatchSchema } from "@/lib/validations";

type Context = { params: Promise<{ id: string }> };

export async function GET(_request: Request, { params }: Context) {
  try {
    const ctx = await requireUser();
    const { id } = await params;
    const [invoice, profile] = await Promise.all([
      prisma.invoice.findFirst({ where: { id, organizationId: ctx.organizationId }, include: invoiceInclude }),
      ensureProfile(ctx),
    ]);
    if (!invoice) throw new HttpError(404, "Factuur niet gevonden");
    return NextResponse.json(presentInvoice(invoice, profile));
  } catch (error) {
    return errorResponse(error);
  }
}

export async function PATCH(request: Request, { params }: Context) {
  try {
    const ctx = await requireWriter();
    const { id } = await params;
    const input = invoicePatchSchema.parse(await request.json());
    return NextResponse.json(await updateInvoice(id, ctx, input));
  } catch (error) {
    return errorResponse(error);
  }
}

export async function DELETE(_request: Request, { params }: Context) {
  try {
    const ctx = await requireWriter();
    const { id } = await params;
    await deleteInvoice(id, ctx);
    return NextResponse.json({ ok: true });
  } catch (error) {
    return errorResponse(error);
  }
}
