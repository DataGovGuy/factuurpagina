import { NextResponse } from "next/server";
import { errorResponse, requireUser } from "@/lib/api";
import { integrations } from "@/lib/integrations/registry";
import { getIntegrationConfig } from "@/lib/integrations/server";
import { prisma } from "@/lib/prisma";

/**
 * Catalogus van integraties met per integratie de configuratiestatus
 * (welke omgevingsvariabelen zijn ingesteld — nooit waarden of secrets)
 * en de eventuele verbinding van de actieve organisatie.
 */
export async function GET() {
  try {
    const ctx = await requireUser();
    const connections = await prisma.integrationConnection.findMany({
      where: { organizationId: ctx.organizationId },
    });
    const byKey = new Map(connections.map((connection) => [connection.integrationKey, connection]));

    return NextResponse.json({
      role: ctx.role,
      integrations: integrations.map((definition) => {
        const { missing } = getIntegrationConfig(definition);
        const connection = byKey.get(definition.key);
        return {
          key: definition.key,
          name: definition.name,
          description: definition.description,
          category: definition.category,
          status: definition.status,
          docsUrl: definition.docsUrl ?? null,
          requiredConfig: definition.requiredConfig.map((field) => ({
            env: field.env,
            label: field.label,
            secret: field.secret,
            configured: !missing.includes(field.env),
          })),
          configured: missing.length === 0,
          connection: connection
            ? {
                id: connection.id,
                status: connection.status,
                externalRef: connection.externalRef,
                externalLabel: connection.externalLabel,
                createdAt: connection.createdAt,
              }
            : null,
        };
      }),
    });
  } catch (error) {
    return errorResponse(error);
  }
}
