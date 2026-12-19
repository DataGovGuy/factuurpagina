# Diplobots implementatieplan

Living document — wordt na iedere fase bijgewerkt. Laatst bijgewerkt: 19 december 2026 (start Fase 1).

Werkwijze: iedere fase wordt op een eigen branch gebouwd, getest (build + typecheck + lint + e2e waar van toepassing) en als PR opgeleverd. De app blijft na iedere fase werkend. Mergen naar `main` = productie-deploy en is een productmoment voor de opdrachtgever.

## Fase 1 — Analyse en architectuur ✅ afgerond (PR in review)

- [x] Codebase en infrastructuur analyseren → `docs/analyse-huidige-codebase.md`
- [x] Herbruikbare onderdelen bepalen → zie analyse, hoofdstuk 2
- [x] Pragmatische doelarchitectuur uitwerken → `docs/architectuur-implementatie.md`
- [x] Gefaseerd implementatieplan → dit document
- [x] Architectuurkeuzes vastleggen → `docs/adr/` (ADR-0001 t/m 0012)

## Fase 2 — Platformfundament (gepland, start na review Fase 1)

Doel: organisaties, gebruikers, rollen en autorisaties; factuurapp als zelfstandige module; alle bestaande functionaliteit en gegevens behouden.

- [ ] Datamodel: `Organization`, `Membership`, rol-enum; `organizationId` op alle domeindata (beide Prisma-schema's)
- [ ] Migratie + backfill: standaardorganisatie per bestaande gebruiker, alle bestaande rows gekoppeld (PostgreSQL-migratie + SQLite push)
- [ ] Autorisatie: `requireUser` levert organisatiecontext; `requireRole` voor gevoelige acties; VIEWER read-only
- [ ] Alle API-routes scoppen op `organizationId` i.p.v. `userId`
- [ ] Moduleregister (`lib/modules.ts`) met `cfo-facturatie` als actieve module
- [ ] Schermen: organisatieprofiel + ledenoverzicht met rollen (minimaal: bekijken, hernoemen, bestaande gebruiker toevoegen met rol)
- [ ] Seed bijwerken (demo-organisatie)
- [ ] Tests: build/typecheck/lint + e2e (bestaande flows ongewijzigd, rol-handhaving, data-isolatie tussen organisaties)
- [ ] Documentatie bijwerken (plan + voortgang + ADR's)

## Fase 3 — CEO Cockpit (gepland)

- [ ] Centrale cockpit en navigatie (module-overzicht, KPI's uit domeinen)
- [ ] Bedrijfsdossier (organisatiegegevens, juridische entiteiten, KVK/BTW/IBAN)
- [ ] Documentbeheer (upload, koppeling aan Blob, tenant-geïsoleerd)
- [ ] Strategie, doelstellingen en besluitregistratie (met auditlog)

## Fase 4 — Virtueel managementteam (gepland)

- [ ] Generiek agentframework (`lib/ai/`): gateway-interface, provider erachter, tool-calling
- [ ] CFO-agent en strategisch adviseur als eerste agents
- [ ] Digitale managementvergadering (agenda, inbreng per agent, notulen)
- [ ] Bronvermelding en controleerbare adviezen (human-in-the-loop)

## Fase 5 — Integraties en uitbreiding (gepland)

- [ ] Integratiearchitectuur (`lib/integrations/`): configuratie, autorisatie per organisatie, contracten, idempotentie, logging
- [ ] Externe boekhoudkoppelingen voorbereiden (Exact Online-contract + koppelingsscherm)
- [ ] Modules en bedrijfsrollen uitbreiden op basis van het moduleregister

## Voortgang per fase

| Fase | Status | PR | Opmerkingen |
| --- | --- | --- | --- |
| 1 — Analyse en architectuur | Afgerond, in review | #6 | Documentatie + ADR's |
| 2 — Platformfundament | Nog niet gestart | — | — |
| 3 — CEO Cockpit | Nog niet gestart | — | — |
| 4 — Virtueel managementteam | Nog niet gestart | — | — |
| 5 — Integraties | Nog niet gestart | — | — |

## Open productbeslissingen voor de opdrachtgever

1. **Mergen/deployen per fase** — iedere fase wordt als PR opgeleverd; wanneer naar productie?
2. **Uitnodigingen van nieuwe leden** — in Fase 2 kunnen we bestaande gebruikers toevoegen; uitnodigen van níéuwe gebruikers per e-mail (met signup-link) is een vervolgstap. Gewenst in Fase 2 of later?
3. **AI-provider voor fase 4** — welke provider(s) en welke key(s) mogen we gebruiken (Mistral, OpenAI, anders)?
