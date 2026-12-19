# Integratiearchitectuur (fase 5)

Dit document legt vast hoe externe koppelingen in het Diplobots-platform
werken en hoe een nieuwe integratie wordt toegevoegd. Het is de
praktische uitwerking van de integratie-richting uit de
doelarchitectuur (versieerde HTTP/JSON-koppelingen, autorisatie per
tenant, secrets buiten de repo).

## Principes

1. **Registry in code, niet in de database.** De catalogus van
   integraties staat in `web/lib/integrations/registry.ts` — net als het
   moduleregister en de agent-definities. Een nieuwe integratie toevoegen
   is een reviewbare code-wijziging.
2. **Secrets leven alleen in omgevingsvariabelen.** API-tokens en
   client-secrets worden nooit in de database opgeslagen, nooit naar de
   client gestuurd en nooit gelogd. De database bewaart hooguit een
   niet-geheime referentie (bijv. een administratie-ID en -naam).
3. **Eerlijk over status.** Een integratie is `available` (werkende
   adapter) of `planned` (architectuur voorbereid, adapter volgt). De API
   weigert geplande koppelingen en onvolledige configuratie met een
   duidelijke melding; er wordt niets gesimuleerd.
4. **Tenant-scoping overal.** Verbindingen (`IntegrationConnection`)
   hangen aan de organisatie; elke route scopet op `organizationId` en
   cross-organisatie-toegang geeft 404.
5. **Alleen OWNER en ADMIN beheren koppelingen.** Lezen mag elke rol;
   koppelen en verbreken vereist `requireRole(["OWNER", "ADMIN"])`.
6. **Audit.** Het koppelen en verbreken wordt gelogd
   (`INTEGRATION_CONNECTED` / `INTEGRATION_DISCONNECTED`) met alleen
   id's — nooit tokens of geheimen.

## Onderdelen

| Onderdeel | Locatie | Rol |
| --- | --- | --- |
| Registry (catalogus) | `web/lib/integrations/registry.ts` | Definities: naam, categorie, status, benodigde env-variabelen |
| Config + contract | `web/lib/integrations/server.ts` | Leest env-config, gooit eerlijke 503, definieert `IntegrationProvider` |
| Providers | `web/lib/integrations/providers.ts` | Register van werkende adapters |
| Moneybird-adapter | `web/lib/integrations/moneybird.ts` | Eerste echte boekhoudkoppeling (Bearer-token) |
| Verbinding-model | `IntegrationConnection` in beide Prisma-schema's | Org-gebonden verbindingsrecord |
| API | `web/app/api/integrations/**` | Catalogus (GET), koppelen (POST), verbreken (DELETE) |
| Scherm | `/integraties` | Catalogus met configuratiestatus en koppelknoppen |

## Levenscyclus van een koppeling

1. De beheerder zet de benodigde omgevingsvariabelen bij de
   hostingprovider (bijv. Vercel) — zie `.env.example`.
2. In `/integraties` ziet hij per variabele of die is ingesteld (alleen
   de naam, nooit de waarde).
3. Bij **Koppelen** verifieert de server de configuratie tegen de externe
   dienst via de provider-adapter (`verifyConnection`). Pas bij succes
   wordt het verbindingsrecord aangemaakt.
4. Bij **Verbreken** wordt het record verwijderd. De externe dienst
   blijft ongemoeid; er worden geen data teruggezet of verwijderd.

## Een nieuwe integratie toevoegen (checklist)

1. Voeg een definitie toe aan `registry.ts` met `status: "planned"` en de
   benodigde env-variabelen.
2. Implementeer een adapter die `IntegrationProvider` volgt
   (`verifyConnection` verplicht; breid het contract pas uit als de
   adapter de functie echt heeft).
3. Registreer de adapter in `providers.ts` en zet de status op
   `available`.
4. Documenteer de env-variabelen in `.env.example`.
5. Test de adapter tegen een stub (patroon: `MONEYBIRD_BASE_URL`-override
   + lokale stub, zie de fase-5 e2e-tests in de git-geschiedenis).

## Roadmap (bewuste vervolgstappen)

- **Credentials per organisatie.** Nu komen tokens uit deployment-brede
  omgevingsvariabelen — prima voor een eigen installatie met één of enkele
  organisaties, maar voor echte multi-tenant SaaS moet elke organisatie
  haar eigen token (versleuteld) kunnen opslaan. Het
  verbindingsmodel is hier al op voorbereid (per organisatie een eigen
  record met externe referentie); alleen de credential-bron verschuift
  dan van env naar een versleutelde koloms. Bewuste volgstap.
- **Facturen pushen en betalingen synchroniseren** naar de boekhouding.
  Vereist een sync-state-model (welke factuur is al pushed, met welke
  externe referentie) om duplicaten te voorkomen — daarom bewust nog
  niet gebouwd.
- **Exact Online** via OAuth 2.0 (authorization-code-flow met callback-
  routes en token-refresh). Daarom staat hij op `planned` terwijl
  Moneybird (eenvoudige Bearer-token) al werkt.
- **eBoekhouden**-adapter.
- **Bankkoppelingen (PSD2, bijv. Rabobank)** via een erkende PSD2-provider;
  category `bank` is al gereserveerd in het register.
- **Rate limiting en kostenbeheersing** per organisatie op koppelacties.

## Relatie met andere architectuurlagen

- De AI-laag (fase 4) volgt hetzelfde patroon: provider-agnostisch
  contract, config via env, eerlijke niet-geconfigureerd-status.
- Externe adviseurs (rol `ADVISOR`, fase 5) zijn read-only en zien geen
  ledenlijst — conform "externe rollen expliciet beperkt" uit de
  doelarchitectuur.
