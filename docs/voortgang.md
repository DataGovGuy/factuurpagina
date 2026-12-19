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

## Fase 4 — Virtueel managementteam ✅ gebouwd en getest (PR in review, gestacked op fase 3)

### Opgeleverd

- **Agentframework** (`lib/agents.ts`): boardlid-definities in reviewbare code (net als het moduleregister), client-safe. Eerste twee boardleden: **CFO** (cashflow, debiteuren, BTW, kosten) en **strategisch adviseur** (koers, doelen, besluiten). System prompts verplichten Nederlands, uitsluitende reasoning over de aangeleverde context, JSON-antwoordvorm en bronvermelding.
- **Provider-agnostische AI-laag** (`lib/ai/`): werkt met elke aanbieder die de OpenAI chat-completions-API spreekt (Mistral, OpenAI, OpenRouter, eigen gateway) via drie omgevingsvariabelen: `AI_BASE_URL`, `AI_API_KEY`, `AI_MODEL` (gedocumenteerd in `.env.example`, standaard leeg). De sleutel blijft server-side. Zolang de configuratie ontbreekt geeft de run-route een eerlijke **503** — er wordt nooit een antwoord gesimuleerd.
- **Organisatiecontext** (`lib/ai/context.ts`): de enige databron voor de agents — financiële momentopname (openstaande/vervallen/betaalde facturen), openstaande facturen, doelen, eerdere besluiten, documentarchief, juridische entiteiten en teamgrootte. Dezelfde data wordt als JSON-snapshot bij elk advies opgeslagen.
- **Datamodel**: `Meeting` (vraag, deelnemende boardleden als JSON, status OPEN/AFGEROND, completedAt) en `Advice` (boardlid, inhoud, bronnen als JSON, context-snapshot, gebruikt model) — organisationscoped, cascade-delete. Migratie `20261219160000_ai_board_meetings_advices` rechtstreeks gegenereerd met `prisma migrate diff`.
- **Controleerbare adviezen**: elk advies slaat de exacte context-snapshot en modelnaam op; de UI toont per advies de bronvermelding. Komt er geen valide JSON van de provider, dan wordt de ruwe tekst bewaard zónder verzonnen bronnen.
- **API**: `GET /api/agents` (boardleden + configuratiestatus, geen geheimen), `GET/POST /api/meetings`, `GET/DELETE /api/meetings/[id]`, `POST /api/meetings/[id]/run` (alle boardleden parallel via `Promise.allSettled`; gedeeltelijk falen blokkeert de anderen niet; afgeronde vergadering herstarten geeft 409). Volgorde van checks: authenticatie → eigendomscheck (404) → AI-configuratie (503) — een kruis-organisatie-probe lekt zo niets.
- **Schermen**: `/vergadering` (nieuwe vergadering met boardlid-selectie, eerlijke "nog niet geconfigureerd"-banner, eerdere vergaderingen) en `/vergadering/[id]` (vraag, start-knop, adviezen per boardlid met bronvermelding en modelvermelding). Header-icoon op desktop; module `ai-board` staat nu op `active` in het moduleregister.
- **Audit**: MEETING_CREATED / MEETING_COMPLETED / MEETING_DELETED (alleen id's en aantallen, geen adviesinhoud).

### Tests (allemaal geslaagd)

- `npm run build`, `npm run typecheck`, `npm run lint`: groen.
- **54/54 e2e-tests** in twee fases tegen een lokale dev-server:
  - **Zonder AI-configuratie (23)**: agents-endpoint meldt `configured: false`, vergadering-CRUD, validatie (400), run geeft eerlijke 503 en vergadering blijft OPEN, organisatie-isolatie (404 op detail/run/delete), VIEWER read-only (403), anoniem 401, delete.
  - **Met stub-LLM (31)**: echte flow tegen een lokale OpenAI-compatibele stub — beide adviezen opgeslagen met geparseerde bronnen, model vastgelegd, context-snapshot in de database, stub ontving de echte system- en user-prompts (met organisatiecontext en de vraag), `response_format: json_object` gezet, API-key alleen naar de provider; fallback-pad (gewone tekst → bewaard zonder verzonnen bronnen); faalpad (provider 500 → 502, vergadering blijft OPEN, niets opgeslagen); 409 bij herstart; isolatie van adviezen; audit-events.
- Pagina-smoke-test: `/vergadering` en `/vergadering/[id]` redirecten anoniem naar `/login` (307).
- Onderweg gevonden en gefixt: de run-route checkte oorspronkelijk de AI-configuratie vóór de eigendomscheck (cross-org 503 i.p.v. 404); de volgorde is nu authenticatie → 404 → 503.

### Bekende beperkingen (bewuste scope)

- Zonder AI-sleutel werkt alles behalve het laten geven van adviezen; de gebruiker moet zelf `AI_BASE_URL`/`AI_API_KEY`/`AI_MODEL` bij de hostingprovider instellen (bewust open gelaten in afwachting van een providerkeuze).
- Geen streaming of tussentijdse voortgang; een vergadering duurt zo lang als de traagste provider-call (timeout 60 s per call, route maxDuration 60).
- Geen rate limiting op de run-route beyond de rol-check (writers binnen een organisatie worden vertrouwd); kostenbeheersing per organisatie is een vervolgstap.
- De context is een momentopname van max. 50 facturen/20 doelen/10 besluiten/20 documenten; document-inhouden worden niet aan de provider gevoerd (alleen metadata).
- Prompt-injectie via organisatiefgegevens (bijv. klantnamen) is voor v1 een geaccepteerd risico: leden van de eigen organisatie worden vertrouwd; systeem-prompts instrueren de agent de context als data te behandelen.

## Fase 5 — Integraties en uitbreiding — nog niet gestart
