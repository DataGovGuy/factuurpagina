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

## Fase 3 — CEO Cockpit — nog niet gestart

## Fase 4 — Virtueel managementteam — nog niet gestart

## Fase 5 — Integraties en uitbreiding — nog niet gestart
