import { NextResponse } from "next/server";
import { errorResponse, HttpError, requireUser } from "@/lib/api";
import { deleteInvoice, ensureProfile, invoiceInclude, presentInvoice, updateInvoice } from "@/lib/invoices";
import { prisma } from "@/lib/prisma";
import { invoicePatchSchema } from "@/lib/validations";

type Context = { params: Promise<{ id: string }> };

export async function GET(_request: Request, { params }: Context) {
  try {
    const user = await requireUser();
    const { id } = await params;
    const [invoice, profile] = await Promise.all([
      prisma.invoice.findFirst({ where: { id, userId: user.id }, include: invoiceInclude }),
      ensureProfile(user.id),
    ]);
    if (!invoice) throw new HttpError(404, "Factuur niet gevonden");
    return NextResponse.json(presentInvoice(invoice, profile));
  } catch (error) {
    return errorResponse(error);
  }
}

export async function PATCH(request: Request, { params }: Context) {
  try {
    const user = await requireUser();
    const { id } = await params;
    const input = invoicePatchSchema.parse(await request.json());
    return NextResponse.json(await updateInvoice(id, user.id, input));
  } catch (error) {
    return errorResponse(error);
  }
}

export async function DELETE(_request: Request, { params }: Context) {
  try {
    const user = await requireUser();
    const { id } = await params;
    await deleteInvoice(id, user.id);
    return NextResponse.json({ ok: true });
  } catch (error) {
    return errorResponse(error);
  }
}
