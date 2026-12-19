import { HttpError } from "@/lib/errors";
import { moneybirdProvider } from "@/lib/integrations/moneybird";
import type { IntegrationProvider } from "@/lib/integrations/server";

/**
 * Server-side register van werkende provider-adapters. Alleen integraties
 * met een adapter hier zijn echt te koppelen; "planned" integraties uit
 * het registry hebben bewust géén entry en worden eerlijk geweigerd.
 */

const providers: Record<string, IntegrationProvider> = {
  moneybird: moneybirdProvider,
};

export function getProvider(key: string): IntegrationProvider {
  const provider = providers[key];
  if (!provider) {
    throw new HttpError(
      409,
      "De adapter voor deze integratie is nog in ontwikkeling. De architectuur is voorbereid; de koppeling volgt in een volgende release.",
    );
  }
  return provider;
}
