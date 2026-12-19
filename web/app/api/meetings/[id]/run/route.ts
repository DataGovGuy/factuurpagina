import { NextResponse } from "next/server";
import { errorResponse, HttpError, requireWriter } from "@/lib/api";
import { getAgent } from "@/lib/agents";
import { buildOrganizationContext } from "@/lib/ai/context";
import { isAiConfigured } from "@/lib/ai/config";
import { generateAdvice } from "@/lib/ai/run";
import { prisma } from "@/lib/prisma";
import { logSecurityEvent } from "@/lib/security";

export const runtime = "nodejs";
export const maxDuration = 60;

type Context = { params: Promise<{ id: string }> };

/**
 * Start de digitale managementvergadering: elk gekozen boardlid krijgt de
 * vraag plus een momentopname van de organisatiecontext en levert een advies
 * met bronvermelding. Elk advies wordt opgeslagen mét de exacte
 * context-snapshot en het gebruikte model, zodat het controleerbaar is.
 *
 * Zonder AI-configuratie (AI_BASE_URL/AI_API_KEY/AI_MODEL) geeft deze route
 * een eerlijke 503 — er wordt nooit een antwoord gesimuleerd.
 */
export async function POST(_request: Request, { params }: Context) {
  try {
    const ctx = await requireWriter();
    const { id } = await params;

    const meeting = await prisma.meeting.findFirst({
      where: { id, organizationId: ctx.organizationId },
    });
    if (!meeting) throw new HttpError(404, "Vergadering niet gevonden");

    if (!isAiConfigured()) {
      throw new HttpError(
        503,
        "De AI-vergadering is nog niet geconfigureerd. Stel AI_BASE_URL, AI_API_KEY en AI_MODEL in bij de hostingprovider.",
      );
    }

    if (meeting.status === "AFGEROND") {
      throw new HttpError(409, "Deze vergadering is al afgerond. Start een nieuwe vergadering voor een nieuwe ronde.");
    }
    if (meeting.status === "BEZIG") {
      throw new HttpError(409, "Deze vergadering wordt al uitgevoerd. Wacht tot de ronde klaar is.");
    }

    let agentKeys: string[] = [];
    try {
      const parsed = JSON.parse(meeting.agentKeys);
      if (Array.isArray(parsed)) agentKeys = parsed.filter((key) => typeof key === "string");
    } catch {
      agentKeys = [];
    }
    const selected = agentKeys
      .map((key) => getAgent(key))
      .filter((agent): agent is NonNullable<typeof agent> => Boolean(agent));
    if (selected.length === 0) {
      throw new HttpError(400, "Er zijn geen geldige boardleden geselecteerd voor deze vergadering.");
    }

    const context = await buildOrganizationContext(ctx.organizationId, ctx.organizationName);
    const contextSnapshot = JSON.stringify(context);

    // Atomair claimen (review 2026-12-19): alleen de request die de status
    // van OPEN naar BEZIG zet voert de ronde uit. Zo voorkomen we dat twee
    // gelijktijdige klikken dubbele AI-rondes en dubbele kosten veroorzaken.
    const claim = await prisma.meeting.updateMany({
      where: { id: meeting.id, organizationId: ctx.organizationId, status: "OPEN" },
      data: { status: "BEZIG" },
    });
    if (claim.count === 0) {
      throw new HttpError(409, "Deze vergadering wordt al uitgevoerd of is al afgerond.");
    }

    // Alle boardleden tegelijk aan het werk; een storing bij één lid
    // blokkeert de anderen niet.
    const results = await Promise.allSettled(
      selected.map((agent) => generateAdvice(agent, meeting.question, context)),
    );

    const stored: { agentKey: string; adviceId: string }[] = [];
    const failures: { agentKey: string; error: string }[] = [];

    for (let index = 0; index < results.length; index++) {
      const agent = selected[index];
      const result = results[index];
      if (result.status === "fulfilled") {
        const advice = await prisma.advice.create({
          data: {
            meetingId: meeting.id,
            organizationId: ctx.organizationId,
            agentKey: agent.key,
            agentName: agent.name,
            content: result.value.content,
            sources: JSON.stringify(result.value.sources),
            contextSnapshot,
            model: result.value.model,
          },
        });
        stored.push({ agentKey: agent.key, adviceId: advice.id });
      } else {
        const message =
          result.reason instanceof Error ? result.reason.message : "Onbekende fout";
        failures.push({ agentKey: agent.key, error: message });
      }
    }

    if (stored.length > 0) {
      await prisma.meeting.update({
        where: { id: meeting.id },
        data: { status: "AFGEROND", completedAt: new Date() },
      });
      await logSecurityEvent({
        userId: ctx.userId,
        type: "MEETING_COMPLETED",
        metadata: { meetingId: meeting.id, adviceCount: stored.length, failureCount: failures.length },
      });
    }

    if (stored.length === 0) {
      // Totale mislukking: claim terugdraaien zodat opnieuw proberen kan.
      await prisma.meeting.updateMany({
        where: { id: meeting.id, status: "BEZIG" },
        data: { status: "OPEN" },
      });
      throw new HttpError(
        502,
        `Geen enkel boardlid kon een advies geven: ${failures.map((failure) => failure.error).join("; ")}`,
      );
    }

    return NextResponse.json({ ok: true, stored, failures });
  } catch (error) {
    return errorResponse(error);
  }
}
