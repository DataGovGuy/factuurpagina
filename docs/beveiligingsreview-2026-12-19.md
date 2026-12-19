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

## Uitgesteld naar vervolgs-PR's (productbeslissing eigenaar)

- Verzonden facturen onveranderbaar maken + creditnota's (PR B).
- BTW-categorieën: vrijgesteld/KOR, BTW verlegd, verplichte vermeldingen,
  leverdatum, BTW-id optioneel bij KOR (PR B).
- Uitnodigingsflow voor organisieleden met e-mailacceptatie (PR C).
- AI/OCR-quotum per organisatie; OCR via de provider-agnostische AI-laag.
- `onDelete: Cascade` op facturen versus fiscale bewaarplicht (migratie).
- Twee Prisma-schema's (SQLite/PostgreSQL) laten drift-en; CI-check of één
  schema.
- Paginering van lijst-endpoints; tesseract cold starts.
