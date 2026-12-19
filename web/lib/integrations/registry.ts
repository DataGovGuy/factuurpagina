/**
 * Integratieregister van het Diploboard-platform (fase 5).
 *
 * Net als het moduleregister (lib/modules.ts) en de agent-definities
 * (lib/agents.ts) staan integraties in reviewbare code, niet in de database.
 * Dit bestand is client-safe: de UI leest hier de catalogus uit. Secrets
 * horen NOOIT in dit register of in de database — die leven uitsluitend in
 * omgevingsvariabelen bij de hostingprovider (zie lib/integrations/server.ts).
 *
 * Status "available"  = er is een werkende provider-adapter (zie
 *                       lib/integrations/providers.ts).
 * Status "planned"    = voorbereid in de architectuur, adapter volgt nog.
 *                       De API weigert verbinding eerlijk; er wordt niets
 *                       gesimuleerd.
 */

export type IntegrationCategory = "boekhouding" | "bank" | "overig";

export type IntegrationStatus = "available" | "planned";

export type IntegrationConfigField = {
  /** Naam van de omgevingsvariabele bij de hostingprovider. */
  env: string;
  /** Menselijke omschrijving voor in de UI. */
  label: string;
  /** Of deze variabele geheim is (nooit tonen of loggen). */
  secret: boolean;
};

export type IntegrationDefinition = {
  key: string;
  name: string;
  description: string;
  category: IntegrationCategory;
  status: IntegrationStatus;
  requiredConfig: IntegrationConfigField[];
  docsUrl?: string;
};

export const integrations: IntegrationDefinition[] = [
  {
    key: "moneybird",
    name: "Moneybird",
    description:
      "Koppel je Moneybird-administratie om facturen en betalingen uit te wisselen met je boekhouding.",
    category: "boekhouding",
    status: "available",
    requiredConfig: [
      {
        env: "MONEYBIRD_API_TOKEN",
        label: "Persoonlijke API-token uit Moneybird (Instellingen → API)",
        secret: true,
      },
      {
        env: "MONEYBIRD_ADMINISTRATION_ID",
        label: "Administratie-ID waartegen gekoppeld wordt",
        secret: false,
      },
    ],
    docsUrl: "https://developer.moneybird.com",
  },
  {
    key: "exact-online",
    name: "Exact Online",
    description:
      "Koppeling met Exact Online via OAuth 2.0. De adapter is in voorbereiding; de architectuur is er klaar voor.",
    category: "boekhouding",
    status: "planned",
    requiredConfig: [
      {
        env: "EXACT_ONLINE_CLIENT_ID",
        label: "OAuth-client-ID van de Exact Online-app",
        secret: false,
      },
      {
        env: "EXACT_ONLINE_CLIENT_SECRET",
        label: "OAuth-client-secret van de Exact Online-app",
        secret: true,
      },
    ],
    docsUrl: "https://support.exactonline.com/community/nl/Developers/frm/",
  },
  {
    key: "eboekhouden",
    name: "eBoekhouden",
    description:
      "Koppeling met eBoekhouden.nl. De adapter is in voorbereiding; de architectuur is er klaar voor.",
    category: "boekhouding",
    status: "planned",
    requiredConfig: [
      {
        env: "EBOEKHOUDEN_API_TOKEN",
        label: "API-token uit eBoekhouden",
        secret: true,
      },
    ],
    docsUrl: "https://www.eboekhouden.nl",
  },
];

export function getIntegration(key: string): IntegrationDefinition | undefined {
  return integrations.find((integration) => integration.key === key);
}
