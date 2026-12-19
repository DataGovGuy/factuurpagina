import { NextResponse } from "next/server";
import { errorResponse, requireRole } from "@/lib/api";
import { HttpError } from "@/lib/errors";
import { prisma } from "@/lib/prisma";
import { logSecurityEvent } from "@/lib/security";

type Context = { params: Promise<{ id: string }> };

/** Trekt een openstaande uitnodiging in. Alleen OWNER en ADMIN. */
export async function DELETE(_request: Request, { params }: Context) {
  try {
    const ctx = await requireRole(["OWNER", "ADMIN"]);
    const { id } = await params;
    const invitation = await prisma.organizationInvitation.findFirst({
      where: { id, organizationId: ctx.organizationId, acceptedAt: null },
    });
    if (!invitation) throw new HttpError(404, "Uitnodiging niet gevonden.");

    await prisma.organizationInvitation.delete({ where: { id: invitation.id } });
    await logSecurityEvent({
      userId: ctx.userId,
      type: "ORG_INVITATION_REVOKED",
      metadata: { organizationId: ctx.organizationId, invitationId: invitation.id },
    });
    return NextResponse.json({ ok: true });
  } catch (error) {
    return errorResponse(error);
  }
}
