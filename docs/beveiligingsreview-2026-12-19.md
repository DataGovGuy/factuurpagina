# Beveiligingsreview 2026-12-19 — verwerking

Externe review (vier-ogen-principe) van `main` door een tweede AI-reviewer.
Dit document legt vast wat is overgenomen, wat is gecorrigeerd en wat is
uitgesteld. Zie de PR's voor de daadwerkelijke wijzigingen.

## In deze PR opgelost (technisch/beveiliging)

- **Rol-escalatie leden** (`api/organization/members/[id]`): alleen OWNER mag
  de rol OWNER toekennen of OWNERs wijzigen/verwijderen; niemand wijzigt de
  eigen rol of verwijdert zichzelf; last-owner-check en mutate in één
  transactie.
- **Login-lockout** (`lib/security.ts`): teller reset na afloop van een
  blokkade (voorheen blokkeerde één nieuwe fout direct opnieuw); actieve
  blokkade telt niet meer op.
- **Bon-url-validatie** (`api/expenses`): `receiptImageUrl` wordt nu net als
  het logo gevalideerd met `isOwnedUploadUrl`.
- **Security headers** (`next.config.ts`): CSP, `X-Frame-Options`, HSTS,
  `Referrer-Policy`, `X-Content-Type-Options`.
- **Cookie `active_organization`**: `secure`-vlag in productie.
- **E-mail** (`lib/email.ts`): log-transport logt geen mailteksten meer
  (tokens hoorden in logs); de transport-check gebruikt `VERCEL_ENV` in
  plaats van `NODE_ENV` — op Vercel is `NODE_ENV` altijd `production`,
  waardoor preview ten onrechte echte mail verstuurde.
- **Vergaderings-race** (`api/meetings/[id]/run`): de ronde wordt atomair
  geclaimd (`OPEN` → `BEZIG`); bij totale mislukking wordt de claim
  teruggedraaid. Dubbele klikken geven geen dubbele AI-kosten meer.
- **AI-hardening** (`lib/ai/run.ts`): timeout 45 s (blijft onder
  `maxDuration` 60 s), `extractTextContent` accepteert alleen onderdelen met
  expliciet `type: "text"`, `finish_reason` wordt gecontroleerd, en
  foutmeldingen lekken geen configuratie-informatie meer naar gebruikers.
- **OCR** (`api/ocr`): `JSON.parse` is afgevangen met een eerlijke fout.
- **Integratie-koppelen**: default-deny via `INTEGRATION_CONNECT_ALLOWLIST`
  (globale tokens mogen nooit door willekeurige organisaties gekoppeld worden).
- **Diversen**: typfout "Offertainedatum", document-verwijderorde (record eerst,
  daarna bestand), gedeelde `getAuthSecret()`-helper, seed-guard op
  `DATABASE_URL`, dode functies verwijderd (`assertCanWrite`,
  `assertCanManageMembers`), datumvalidatie die doorrol-datums (30 februari)
  weigert.
- **CI**: verify-job (lint, typecheck, tests) vóór de productie-deploy;
  eerste unit-tests voor `lib/totals.ts` en `lib/validations.ts` (Vitest).

## Infrastructuur (geen code, direct uitgevoerd)

- Vercel env: `PG*`/`POSTGRES_*`/`NEON_*`/`AWS_*`-variabelen met
  productie-credentials staan nu alleen op target `production`.
- `BETTER_AUTH_SECRET` is gesplitst tussen productie en
  preview/development.
- **Advies aan de eigenaar: roteer het Neon-wachtwoord** als voorzorg,
  omdat de credentials eerder ook op preview/development stonden.

## Correcties op het review-rapport

1. **PDF/snapshot**: de reviewer stelde dat de PDF actuele profielgegevens
   toont in plaats van de snapshot. Dat klopt niet: `presentInvoice()` vult
   `seller` en `client` vanuit de `legalSnapshot` en de PDF verkiest die.
   Het werkelijke probleem — het *bewerken* van een verzonden factuur
   overschrijft de snapshot — is wel terecht en wordt in de factuur-PR
   opgelost.
2. **Seed-guard**: er bestond al een `NODE_ENV`-guard; toegevoegd is een
   `DATABASE_URL`-check voor het resterende scenario.

## Vervolg-PR's (productbeslissing eigenaar)

- **PR B (deze branch)**: verzonden facturen onveranderbaar + creditnota's +
  BTW-categorieën — gerealiseerd: vergrendeling na verzending (alleen status,
  notities, betalingskenmerk), snapshot wordt nooit meer overschreven,
  documenttype CREDITNOTA met negatieve bedragen en verplichte verwijzing naar
  de originele factuur, nummerprefixen (OF-/CR-), BTW-categorieën per regel
  (standaard/verlaagd/0%/vrijgesteld/verlegd) met verplichte vermeldingen op de
  PDF, klant-BTW-nummer afgedwongen bij verlegging, KOR-vlag in het profiel
  (BTW-id optioneel), leverdatum-veld. Migratie
  `20261219183000_factuur_vergrendeling_creditnota_btw`.
- **PR C (deze branch)**: uitnodigingsflow voor leden — gerealiseerd:
  nieuw model `OrganizationInvitation` (migratie
  `20261219190000_organization_invitations`), eenmalige verlopende tokens
  (7 dagen, alleen SHA-256-hash in de database), e-mailtemplate met
  acceptatielink, acceptatiepagina `/uitnodiging`, intrekbare openstaande
  uitnodigingen in de organisatie-UI. De oude direct-toevoeg-route
  (`POST /api/organization/members`) is verwijderd: niemand wordt meer
  zonder toestemming lid en e-mail-enumeratie is weg (neutrale response).
  Acceptatie vereist een ingelogde gebruiker met het uitnodigingsadres.
- Verder uitgesteld: AI/OCR-quotum per organisatie; OCR via de
  provider-agnostische AI-laag.
- `onDelete: Cascade` op facturen versus fiscale bewaarplicht (migratie).
- Twee Prisma-schema's (SQLite/PostgreSQL) laten drift-en; CI-check of één
  schema.
- Paginering van lijst-endpoints; tesseract cold starts.
- Conceptdocumenten krijgen nog direct een definitief nummer (laag-risico
  bevinding, bewust niet meegenomen).
