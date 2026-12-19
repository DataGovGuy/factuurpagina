# Voortgang Diplobots-implementatie

Living document naast `docs/implementatieplan.md`. Laatst bijgewerkt: 19 december 2026.

## Fase 1 — Analyse en architectuur ✅ (PR #6, in review)

Opgeleverd: codebase-analyse, pragmatische doelarchitectuur, implementatieplan en 12 ADR's (`docs/adr/`).

## Fase 2 — Platformfundament ✅ gebouwd en getest (PR in review)

### Opgeleverd

- **Datamodel**: `Organization` (tenant) en `Membership` (user ↔ organisatie met rol) in beide Prisma-schema's; `organizationId` op UserProfile, Client, Invoice, Expense, TimeEntry en InvoiceCounter. Rollen: OWNER, ADMIN, FINANCE, VIEWER (`lib/roles.ts`).
- **Migratie met backfill** (`prisma/migrations/postgresql/20261219152755_organization_tenancy/`): elke bestaande gebruiker krijgt een standaardorganisatie (naam afgeleid van het bedrijfsprofiel) met rol OWNER; alle bestaande data wordt gekoppeld. Nummering en unieke constraints zijn verlegd van gebruikers- naar organisationscope.
- **Autorisatie**: `requireUser()` levert organisatiecontext + rol; `requireWriter()` dwingt schrijftrechten af (VIEWER is read-only); `requireRole()` voor gevoelige acties. Alle API-routes scoppen op `organizationId`.
- **Signup-hook**: nieuwe registraties krijgen automatisch een eigen organisatie (Better Auth `databaseHooks`).
- **Organisatie-wisselaar**: actieve organisatie via httpOnly-cookie + `POST /api/organization/switch` (server controleert lidmaatschap).
- **Schermen**: `/organisatie` met organisatieprofiel, ledenbeheer (toevoegen van bestaande gebruikers, rol wijzigen, verwijderen), organisationswisselaar en het moduleregister.
- **Moduleregister** (`lib/modules.ts`, ADR-0011): `cfo-facturatie` als actieve module, platformmodules en geplande modules.
- **Opslag**: uploads gescoped op organisatie, met legacy-fallback zodat bestaande uploads van de uploader leesbaar blijven.
- **Audit**: nieuwe security-events voor organisatie- en lidwijzigingen.

### Tests (allemaal geslaagd)

- `npm run build`, `npm run typecheck`, `npm run lint`: groen.
- **18/18 e2e-tests** tegen lokale dev-server: demo-login met geseede data, signup-hook, organisatie-isolatie (404 cross-org), lid toevoegen, organisationswissel, VIEWER read-only (403), FINANCE mag schrijven, laatste-OWNER-bescherming (409), factuurnummering per organisatie, wissel naar vreemde organisatie geweigerd (403).
- **8/8 backfill-tests** tegen een gesimuleerde legacy-database: organisatie aanmaak met bedrijfsnaam, OWNER-membership, koppeling van profiel/klant/factuur/teller, behoud van factuurnummer en tellerstand, idempotentie.
- Migratie-SQL gevalideerd tegen `prisma migrate diff`.

### Bekende beperkingen (bewuste scope)

- Uitnodigen van gebruikers zónder account (e-mail met signup-link) is nog niet gebouwd; leden toevoegen werkt voor bestaande accounts.
- Legacy uploads (onder userId-prefix) blijven alleen voor de oorspronkelijke uploader zichtbaar.
- Eén actieve organisatie tegelijk per gebruiker (wisselen via de cookie); geen "gecombineerd overzicht" over organisaties heen.
- Factuurnummering en juridische snapshots zijn nu per organisatie; verfijning naar per LegalEntity volgt in een latere fase (conflict 3 uit het architectuuurrapport).

## Fase 3 — CEO Cockpit ✅ gebouwd en getest (PR in review, gestacked op fase 2)

### Opgeleverd

- **Datamodel**: vier nieuwe modellen in beide Prisma-schema's, allemaal organisationscoped met cascade-delete: `LegalEntity` (juridische entiteiten met KvK/BTW-id en standaardvlag), `Document` (metadata van geüploade bestanden), `Objective` (doelstellingen met status ACTIEF/BEHAALD/GEPARKEERD en streefdatum) en `Decision` (besluitlogboek met context en besluitdatum).
- **Migratie** (`prisma/migrations/postgresql/20261219154613_cockpit_dossier_documenten_strategie/`): 4 tabellen + indexen + foreign keys; SQL gevalideerd tegen `prisma migrate diff` (identiek).
- **API** (alle routes organisationscoped, writes via `requireWriter()`):
  - `/api/legal-entities` (GET/POST) en `[id]` (PATCH/DELETE); bij `isDefault=true` wordt de vorige standaard entiteit in dezelfde transactie afgezet.
  - `/api/documents` (GET/POST multipart via `saveUpload`) en `[id]` (DELETE incl. het bestand via nieuwe `deleteUpload` in `lib/storage.ts`).
  - `/api/objectives` (GET/POST) en `[id]` (PATCH/DELETE).
  - `/api/decisions` (GET/POST) en `[id]` (DELETE).
  - `/api/cockpit` (GET): geaggregeerde KPI's (openstaande/vervallen/betaalde facturen, aantallen documenten/entiteiten/besluiten/leden, doelen per status), recente facturen en het moduleregister.
- **Schermen**: `/cockpit` (KPI-kaarten, modulekaart-overzicht met status, dossier/team-tellers, recent bijgewerkte facturen), `/dossier` (CRUD juridische entiteiten), `/documenten` (upload/lijst/download/verwijder), `/strategie` (doelstellingen met statuswijziging + besluitlogboek).
- **Navigatie**: bottom-nav "Home" vervangen door "Cockpit" (dashboard blijft bereikbaar via logo en modulekaart); header-iconen voor dossier/documenten/strategie (desktop; mobiel via de cockpit-modulekaarten).
- **Moduleregister** (`lib/modules.ts`): `ceo-cockpit`, `bedrijfsdossier` en `strategie` staan nu op `active` met eigen datamodellen.
- **Audit**: nieuwe security-events (LEGAL_ENTITY_*, DOC_*, OBJECTIVE_*, DECISION_*) gelogd zonder gevoelige data.
- **E-mail**: `EMAIL_TRANSPORT=log` in development zodat tests geen echte mail versturen (Resend-daglimiet); productie verstuurt altijd echt.

### Tests (allemaal geslaagd)

- `npm run build`, `npm run typecheck`, `npm run lint`: groen.
- **58/58 e2e-tests** tegen lokale dev-server: CRUD voor alle vier modellen, default-entiteit-wissel in transactie, validatie-fouten (400), document upload/download/delete (byte-identiek, bestand weg na delete), cockpit-KPI's en module-statussen, organisatie-isolatie (B ziet niets van A; cross-org writes/downloads 404), VIEWER read-only (lezen 200, writes 403), anoniem 401, audit-events aanwezig.
- Pagina-smoke-test: `/cockpit`, `/dossier`, `/documenten`, `/strategie` redirecten anonieme bezoekers naar `/login` (307).

### Bekende beperkingen (bewuste scope)

- Document-upload accepteert jpg/png/webp/pdf tot 8 MB (bestaande opslaglimieten); geen mapstructuur of versiebeheer van documenten.
- Besluitlogboek is append-only in de UI (alleen aanmaken en verwijderen); wijzigen van een geregistreerd besluit gebeurt bewust niet.
- Factuurnummering blijft per organisatie; koppeling aan een specifieke LegalEntity volgt in een latere fase.

## Fase 4 — Virtueel managementteam — nog niet gestart

## Fase 5 — Integraties en uitbreiding — nog niet gestart
