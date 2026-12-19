import { NextResponse } from "next/server";
import { errorResponse, requireUser } from "@/lib/api";
import { agents } from "@/lib/agents";
import { isAiConfigured } from "@/lib/ai/config";

/**
 * Lijst de boardleden en of de AI-provider geconfigureerd is.
 * Bevat nooit geheimen: alleen de boolean of de config compleet is.
 */
export async function GET() {
  try {
    await requireUser();
    return NextResponse.json({
      configured: isAiConfigured(),
      agents: agents.map((agent) => ({
        key: agent.key,
        name: agent.name,
        role: agent.role,
        description: agent.description,
      })),
    });
  } catch (error) {
    return errorResponse(error);
  }
}
