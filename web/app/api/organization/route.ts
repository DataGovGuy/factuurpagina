import { NextResponse } from "next/server";
import { z } from "zod";
import { errorResponse, requireRole, requireUser } from "@/lib/api";
import { HttpError } from "@/lib/errors";
import { prisma } from "@/lib/prisma";
import { isRole, ROLE_LABELS, type Role } from "@/lib/organization";
import { logSecurityEvent } from "@/lib/security";

const updateSchema = z.object({
  name: z.string().trim().min(2, "De organisatienaam moet minimaal 2 tekens bevatten").max(120),
});

async function presentOrganization(organizationId: string, currentUserId: string, role: string) {
  const organization = await prisma.organization.findUnique({
    where: { id: organizationId },
    include: {
      memberships: {
        include: { user: { select: { id: true, name: true, email: true } } },
        orderBy: { createdAt: "asc" },
      },
    },
  });
  if (!organization) throw new HttpError(404, "Organisatie niet gevonden");
  const ownMembership = organization.memberships.find((m) => m.userId === currentUserId);

  // Alle organisaties waar de gebruiker lid van is (voor de wisselaar).
  const myMemberships = await prisma.membership.findMany({
    where: { userId: currentUserId },
    include: { organization: { select: { id: true, name: true } } },
    orderBy: { createdAt: "asc" },
  });

  return {
    organization: { id: organization.id, name: organization.name },
    role: ownMembership?.role ?? "VIEWER",
    roleLabel: ROLE_LABELS[(ownMembership?.role as Role) ?? "VIEWER"] ?? "Alleen-lezen",
    myOrganizations: myMemberships.map((m) => ({
      organizationId: m.organizationId,
      name: m.organization.name,
      role: m.role,
      roleLabel: ROLE_LABELS[isRole(m.role) ? m.role : "VIEWER"] ?? m.role,
      isActive: m.organizationId === organizationId,
    })),
    // Externe adviseurs (ADVISOR) zien conform de doelarchitectuur geen
    // ledenlijst; de organisatie- en wisselaarsgegevens blijven werken.
    members: role === "ADVISOR" ? [] : organization.memberships.map((m) => ({
      membershipId: m.id,
      userId: m.userId,
      name: m.user.name,
      email: m.user.email,
      role: m.role,
      roleLabel: ROLE_LABELS[isRole(m.role) ? m.role : "VIEWER"] ?? m.role,
      isSelf: m.userId === currentUserId,
      createdAt: m.createdAt.toISOString(),
    })),
  };
}

export async function GET() {
  try {
    const ctx = await requireUser();
    return NextResponse.json(await presentOrganization(ctx.organizationId, ctx.userId, ctx.role));
  } catch (error) {
    return errorResponse(error);
  }
}

export async function PATCH(request: Request) {
  try {
    const ctx = await requireRole(["OWNER", "ADMIN"]);
    const input = updateSchema.parse(await request.json());
    const organization = await prisma.organization.update({
      where: { id: ctx.organizationId },
      data: { name: input.name },
    });
    await logSecurityEvent({
      userId: ctx.userId,
      type: "ORG_UPDATED",
      metadata: { organizationId: ctx.organizationId },
    });
    return NextResponse.json({
      organization: { id: organization.id, name: organization.name },
    });
  } catch (error) {
    return errorResponse(error);
  }
}
