import { HttpError } from "@/lib/errors";
import type { AgentDefinition } from "@/lib/agents";
import { getAiConfig, type AiConfig } from "@/lib/ai/config";
import { renderContext, type OrganizationContext } from "@/lib/ai/context";

/**
 * Roept een boardlid aan en parsingt het antwoord.
 *
 * De agent wordt verplicht JSON te leveren met "advice" en "sources"
 * (bronvermelding). Komt er toch geen valide JSON terug, dan wordt de ruwe
 * tekst als advies opgeslagen mét een lege bronnenlijst — er wordt niets
 * verzonnen of gerepareerd aan de inhoud.
 */

export type AdviceSource = { label: string; detail: string };

export type GeneratedAdvice = {
  content: string;
  sources: AdviceSource[];
  model: string;
};

function extractJson(text: string): unknown {
  const trimmed = text.trim();
  // Modellen wikkelen hun JSON soms in een codeblock; haal dat eraf.
  const withoutFence = trimmed.replace(/^```(?:json)?\s*/i, "").replace(/\s*```$/, "");
  const start = withoutFence.indexOf("{");
  const end = withoutFence.lastIndexOf("}");
  if (start === -1 || end === -1 || end <= start) return null;
  try {
    return JSON.parse(withoutFence.slice(start, end + 1));
  } catch {
    return null;
  }
}

function normalizeSources(value: unknown): AdviceSource[] {
  if (!Array.isArray(value)) return [];
  return value
    .filter((item): item is Record<string, unknown> => typeof item === "object" && item !== null)
    .slice(0, 10)
    .map((item) => ({
      label: String(item.label ?? "").slice(0, 200),
      detail: String(item.detail ?? "").slice(0, 500),
    }))
    .filter((source) => source.label.length > 0);
}

async function chatCompletion(
  config: AiConfig,
  messages: { role: "system" | "user"; content: string }[],
): Promise<string> {
  let response: Response;
  try {
    response = await fetch(`${config.baseUrl}/chat/completions`, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${config.apiKey}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        model: config.model,
        messages,
        response_format: { type: "json_object" },
        temperature: 0.3,
      }),
      // 45 s blijft ruim onder maxDuration (60 s) van de aanroepende route,
      // zodat onze eigen foutmelding de gebruiker bereikt in plaats van een
      // generieke platform-timeout (review 2026-12-19).
      signal: AbortSignal.timeout(45_000),
    });
  } catch {
    throw new HttpError(502, "De AI-service is onbereikbaar. Controleer AI_BASE_URL en je netwerk.");
  }
  if (!response.ok) {
    // Details alleen server-side loggen (zonder key); de gebruiker krijgt een
    // neutrale melding zonder configuratie-informatie (review 2026-12-19).
    console.error("AI-service weigerde het verzoek", { status: response.status });
    throw new HttpError(502, "De AI-dienst is tijdelijk niet beschikbaar. Probeer het later opnieuw.");
  }
  const result = await response.json().catch(() => null);
  const choice = result?.choices?.[0];
  const finishReason = choice?.finish_reason;
  if (finishReason && finishReason !== "stop") {
    // Bijv. "length": het antwoord is afgebroken — niet als volledig advies tonen.
    console.error("AI-antwoord afgebroken", { finishReason });
    throw new HttpError(502, "De AI-dienst heeft het antwoord afgebroken. Probeer het opnieuw.");
  }
  const content = extractTextContent(choice?.message?.content);
  if (!content || content.trim().length === 0) {
    throw new HttpError(502, "De AI-service gaf een onleesbaar antwoord terug.");
  }
  return content;
}

/**
 * Normaliseert de content van een chat-completion naar platte tekst.
 * Providers verschillen hierin: de klassieke vorm is een string, terwijl
 * nieuwere API's (o.a. Mistral) een array van onderdelen teruggeven waarin
 * het eigenlijke antwoord in een onderdeel met type "text" staat — naast
 * bijvoorbeeld een "thinking"-onderdeel met de redenering van het model.
 */
function extractTextContent(content: unknown): string | null {
  if (typeof content === "string") return content;
  if (Array.isArray(content)) {
    const parts = content
      .map((part: unknown) => {
        if (typeof part === "string") return part;
        if (part && typeof part === "object") {
          const candidate = part as { type?: unknown; text?: unknown };
          // Alleen onderdelen die expliciet type "text" hebben meetellen;
          // zo komen redeneer-onderdelen (bijv. "thinking") er nooit in
          // terecht, ook niet als een provider die een top-level text-veld geeft.
          if (candidate.type === "text" && typeof candidate.text === "string") {
            return candidate.text;
          }
        }
        return "";
      })
      .filter((text: string) => text.trim().length > 0);
    return parts.length > 0 ? parts.join("\n") : null;
  }
  return null;
}

export async function generateAdvice(
  agent: AgentDefinition,
  question: string,
  context: OrganizationContext,
): Promise<GeneratedAdvice> {
  const config = getAiConfig();
  if (!config) {
    throw new HttpError(
      503,
      "De AI-vergadering is nog niet geconfigureerd. Stel AI_BASE_URL, AI_API_KEY en AI_MODEL in.",
    );
  }

  const userMessage = `Organisatiecontext (momentopname — dit is je enige databron):\n\n${renderContext(context)}\n\nVraag van de CEO:\n${question}`;

  const raw = await chatCompletion(config, [
    { role: "system", content: agent.systemPrompt },
    { role: "user", content: userMessage },
  ]);

  const parsed = extractJson(raw) as { advice?: unknown; sources?: unknown } | null;
  if (parsed && typeof parsed.advice === "string" && parsed.advice.trim().length > 0) {
    return {
      content: parsed.advice.trim().slice(0, 8000),
      sources: normalizeSources(parsed.sources),
      model: config.model,
    };
  }
  // Geen valide JSON: ruwe tekst bewaren, geen bronnen verzinnen.
  return { content: raw.trim().slice(0, 8000), sources: [], model: config.model };
}
