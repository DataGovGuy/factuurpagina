import { HttpError } from "@/lib/errors";
import type { IntegrationConfig, IntegrationProvider, VerifiedConnection } from "@/lib/integrations/server";

/**
 * Moneybird-adapter (eerste echte boekhoudkoppeling).
 *
 * Authenticatie: persoonlijke API-token als Bearer-token in de Authorization-header
 * (https://developer.moneybird.com/authentication). De basis-URL is
 * overschrijfbaar via MONEYBIRD_BASE_URL, zodat de adapter tegen een stub
 * getest kan worden zonder echte API-calls.
 *
 * Voorlopig implementeert de adapter de verificatie van de verbinding
 * (welke administraties bij de token horen). Facturen pushen en
 * betalingen synchroniseren zijn voorbereide vervolgstappen — zie
 * docs/integratiearchitectuur.md.
 */

const defaultBaseUrl = "https://moneybird.com/api/v2";

type MoneybirdAdministration = {
  id: string;
  name: string;
};

async function moneybirdGet(config: IntegrationConfig, path: string): Promise<unknown> {
  // De base-URL-override is een adapter-intern detail (voor tests tegen een
  // stub) en staat bewust NIET in het register; lees hem direct uit env.
  const baseUrl = (process.env.MONEYBIRD_BASE_URL || defaultBaseUrl).replace(/\/+$/, "");
  const token = config.MONEYBIRD_API_TOKEN;
  if (!token) throw new HttpError(503, "MONEYBIRD_API_TOKEN ontbreekt");

  let response: Response;
  try {
    response = await fetch(`${baseUrl}${path}`, {
      headers: { Authorization: `Bearer ${token}`, Accept: "application/json" },
      signal: AbortSignal.timeout(30_000),
    });
  } catch {
    throw new HttpError(502, "Moneybird is onbereikbaar. Controleer je netwerk en MONEYBIRD_BASE_URL.");
  }

  if (response.status === 401 || response.status === 403) {
    throw new HttpError(502, "Moneybird weigerde de API-token. Controleer MONEYBIRD_API_TOKEN.");
  }
  if (!response.ok) {
    throw new HttpError(502, `Moneybird gaf een fout terug (HTTP ${response.status}).`);
  }
  return response.json().catch(() => {
    throw new HttpError(502, "Moneybird gaf een onleesbaar antwoord terug.");
  });
}

export const moneybirdProvider: IntegrationProvider = {
  key: "moneybird",

  async verifyConnection(config: IntegrationConfig): Promise<VerifiedConnection> {
    const data = await moneybirdGet(config, "/administrations.json");
    if (!Array.isArray(data)) {
      throw new HttpError(502, "Moneybird gaf een onverwacht antwoord terug.");
    }
    const administrations = data as MoneybirdAdministration[];
    const wantedId = config.MONEYBIRD_ADMINISTRATION_ID;
    const administration = wantedId
      ? administrations.find((item) => String(item.id) === String(wantedId))
      : administrations[0];
    if (!administration) {
      throw new HttpError(
        502,
        wantedId
          ? `Administratie ${wantedId} is niet gevonden met deze token. Controleer MONEYBIRD_ADMINISTRATION_ID.`
          : "Deze token heeft geen administraties in Moneybird.",
      );
    }
    return {
      externalRef: String(administration.id),
      externalLabel: administration.name,
    };
  },
};
