import { NextResponse } from "next/server";
import { errorResponse, HttpError, requireRole } from "@/lib/api";
import { getProvider } from "@/lib/integrations/providers";
import { getIntegrationOr404, requireIntegrationConfig } from "@/lib/integrations/server";
import { prisma } from "@/lib/prisma";
import { logSecurityEvent } from "@/lib/security";

export const runtime = "nodejs";
export const maxDuration = 60;

type Context = { params: Promise<{ key: string }> };

/**
 * Legt een koppeling: verifieert de configuratie tegen de externe dienst
 * via de provider-adapter en registreert de verbinding voor de actieve
 * organisatie. Alleen OWNER en ADMIN. Zonder complete configuratie geeft
 * de route een eerlijke 503; bij "planned" integraties een eerlijke 409.
 */
export async function POST(_request: Request, { params }: Context) {
  try {
    const ctx = await requireRole(["OWNER", "ADMIN"]);
    const { key } = await params;
    const definition = getIntegrationOr404(key);

    // Koppelen gebruikt een globale (platform-brede) configuratie uit env.
    // Daarom is koppelen default-deny: alleen organisaties op
    // INTEGRATION_CONNECT_ALLOWLIST (komma-gescheiden organisatie-ID's) mogen
    // koppelen. Zo kan een willekeurige nieuwe registrant nooit de
    // administratie van de platformeigenaar aan zijn eigen organisatie
    // koppelen (review 2026-12-19). Zonder allowlist is koppelen dus
    // uitgeschakeld met een eerlijke melding.
    const allowlist = (process.env.INTEGRATION_CONNECT_ALLOWLIST ?? "")
      .split(",")
      .map((entry) => entry.trim())
      .filter(Boolean);
    if (!allowlist.includes(ctx.organizationId)) {
      throw new HttpError(
        403,
        "Het koppelen van integraties is voor jouw organisatie nog niet opengesteld. Neem contact op met de platformbeheerder.",
      );
    }

    const existing = await prisma.integrationConnection.findUnique({
      where: {
        organizationId_integrationKey: {
          organizationId: ctx.organizationId,
          integrationKey: key,
        },
      },
    });
    if (existing) {
      throw new HttpError(409, `Er bestaat al een koppeling met ${definition.name}. Verbreek die eerst.`);
    }

    // Eerst controleren of er een adapter is (planned → eerlijke 409),
    // daarna pas de configuratie (available maar incompleet → 503).
    const provider = getProvider(key);
    const config = requireIntegrationConfig(definition);
    const verified = await provider.verifyConnection(config);
    const connection = await prisma.integrationConnection.create({
      data: {
        organizationId: ctx.organizationId,
        integrationKey: key,
        externalRef: verified.externalRef,
        externalLabel: verified.externalLabel,
        createdBy: ctx.userId,
      },
    });
    await logSecurityEvent({
      userId: ctx.userId,
      type: "INTEGRATION_CONNECTED",
      metadata: { integrationKey: key, connectionId: connection.id },
    });

    return NextResponse.json(
      {
        id: connection.id,
        integrationKey: key,
        status: connection.status,
        externalRef: connection.externalRef,
        externalLabel: connection.externalLabel,
        createdAt: connection.createdAt,
      },
      { status: 201 },
    );
  } catch (error) {
    return errorResponse(error);
  }
}

/** Verbreekt de koppeling van de actieve organisatie. Alleen OWNER en ADMIN. */
export async function DELETE(_request: Request, { params }: Context) {
  try {
    const ctx = await requireRole(["OWNER", "ADMIN"]);
    const { key } = await params;
    const definition = getIntegrationOr404(key);

    const existing = await prisma.integrationConnection.findUnique({
      where: {
        organizationId_integrationKey: {
          organizationId: ctx.organizationId,
          integrationKey: key,
        },
      },
    });
    if (!existing) {
      throw new HttpError(404, `Er is geen koppeling met ${definition.name} voor deze organisatie.`);
    }

    await prisma.integrationConnection.delete({ where: { id: existing.id } });
    await logSecurityEvent({
      userId: ctx.userId,
      type: "INTEGRATION_DISCONNECTED",
      metadata: { integrationKey: key, connectionId: existing.id },
    });

    return NextResponse.json({ ok: true });
  } catch (error) {
    return errorResponse(error);
  }
}
