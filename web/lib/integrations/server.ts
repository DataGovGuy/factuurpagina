import { HttpError } from "@/lib/errors";
import { getIntegration, type IntegrationDefinition } from "@/lib/integrations/registry";

/**
 * Server-only configuratie en provider-contract voor integraties.
 *
 * Beveiligingsregels:
 * - Secrets leven uitsluitend in omgevingsvariabelen; ze worden nooit in de
 *   database opgeslagen, nooit naar de client gestuurd en nooit gelogd.
 * - De API meldt alleen WELKE variabelen ontbreken (namen, geen waarden).
 * - Elke provider wordt aangeroepen vanuit de server, nooit vanuit de browser.
 */

export type IntegrationConfig = Record<string, string>;

/** Resultaat van een geslaagde verificatie tegen de externe dienst. */
export type VerifiedConnection = {
  /** Niet-geheime referentie naar het externe account (bijv. administratie-ID). */
  externalRef: string;
  /** Menselijke naam van het externe account (bijv. administratienaam). */
  externalLabel: string;
};

/**
 * Contract waar elke provider-adapter aan voldoet. Nieuwe koppelingen
 * implementeren dit contract en worden geregistreerd in providers.ts.
 * Uitbreidingen (bijv. facturen pushen, betalingen synchroniseren) worden
 * aan dit contract toegevoegd zodra een adapter ze echt implementeert.
 */
export type IntegrationProvider = {
  key: string;
  verifyConnection(config: IntegrationConfig): Promise<VerifiedConnection>;
};

/** Leest de vereiste configuratie voor een integratie uit de omgeving. */
export function getIntegrationConfig(
  definition: IntegrationDefinition,
): { config: IntegrationConfig; missing: string[] } {
  const config: IntegrationConfig = {};
  const missing: string[] = [];
  for (const field of definition.requiredConfig) {
    const value = process.env[field.env]?.trim();
    if (value) {
      config[field.env] = value;
    } else {
      missing.push(field.env);
    }
  }
  return { config, missing };
}

/** Gooit een eerlijke 503 als de configuratie onvolledig is. */
export function requireIntegrationConfig(definition: IntegrationDefinition): IntegrationConfig {
  const { config, missing } = getIntegrationConfig(definition);
  if (missing.length > 0) {
    throw new HttpError(
      503,
      `De koppeling met ${definition.name} is nog niet geconfigureerd. Ontbrekende omgevingsvariabelen: ${missing.join(", ")}. Stel ze in bij de hostingprovider.`,
    );
  }
  return config;
}

export function getIntegrationOr404(key: string): IntegrationDefinition {
  const definition = getIntegration(key);
  if (!definition) throw new HttpError(404, "Integratie niet gevonden");
  return definition;
}
