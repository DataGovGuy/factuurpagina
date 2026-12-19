/**
 * Configuratie van de AI-provider voor het virtuele managementteam.
 *
 * De integratie is bewust provider-agnostisch: elke aanbieder die de
 * OpenAI-chats-completions-API spreekt werkt (Mistral, OpenAI, OpenRouter,
 * een eigen gateway, ...). Je stelt alleen drie omgevingsvariabelen in:
 *
 *   AI_BASE_URL  bijvoorbeeld https://api.mistral.ai/v1
 *   AI_API_KEY   de API-sleutel (blijft server-side, nooit naar de client)
 *   AI_MODEL     bijvoorbeeld mistral-large-latest
 *
 * Zolang één van de drie ontbreekt zijn de AI-functies uitgeschakeld en geeft de
 * API een eerlijke 503-melding. Er wordt nooit een antwoord gesimuleerd.
 */

export type AiConfig = {
  baseUrl: string;
  apiKey: string;
  model: string;
};

export function getAiConfig(): AiConfig | null {
  const baseUrl = process.env.AI_BASE_URL?.trim();
  const apiKey = process.env.AI_API_KEY?.trim();
  const model = process.env.AI_MODEL?.trim();
  if (!baseUrl || !apiKey || !model) return null;
  return { baseUrl: baseUrl.replace(/\/+$/, ""), apiKey, model };
}

export function isAiConfigured(): boolean {
  return getAiConfig() !== null;
}
