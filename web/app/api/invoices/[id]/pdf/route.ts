import { createElement, type ReactElement } from "react";
import { NextResponse } from "next/server";
import { renderToBuffer, type DocumentProps } from "@react-pdf/renderer";
import { InvoicePDF } from "@/components/invoice-pdf";
import { errorResponse, HttpError, requireUser } from "@/lib/api";
import { ensureProfile, invoiceInclude, presentInvoice } from "@/lib/invoices";
import { prisma } from "@/lib/prisma";
import { isOwnedUploadUrl, readUpload } from "@/lib/storage";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const user = await requireUser();
    const { id } = await params;
    const [invoice, profile] = await Promise.all([
      prisma.invoice.findFirst({ where: { id, userId: user.id }, include: invoiceInclude }),
      ensureProfile(user.id),
    ]);
    if (!invoice) throw new HttpError(404, "Factuur niet gevonden");
    const presented = presentInvoice(invoice, profile);
    const logoUrl = presented.seller ? presented.seller.logoUrl : profile.logoUrl;
    let logoDataUrl: string | undefined;
    if (logoUrl && isOwnedUploadUrl(user.id, logoUrl, true)) {
      const parts = logoUrl.split("/");
      const file = await readUpload(user.id, parts.at(-2) || "", parts.at(-1) || "");
      logoDataUrl = `data:${file.contentType};base64,${file.data.toString("base64")}`;
    }
    const document = createElement(InvoicePDF, {
      invoice: presented,
      profile,
      logoDataUrl,
    }) as ReactElement<DocumentProps>;
    const buffer = await renderToBuffer(document);
    return new NextResponse(new Uint8Array(buffer), {
      headers: {
        "Content-Type": "application/pdf",
        "Content-Disposition": `inline; filename="${invoice.documentType === "OFFERTE" ? "offerte" : "factuur"}-${invoice.invoiceNumber}.pdf"`,
        "Cache-Control": "private, no-store",
      },
    });
  } catch (error) {
    return errorResponse(error);
  }
}
