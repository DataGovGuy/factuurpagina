# Omgevingen en infrastructuur

Dit document beschrijft hoe Diploboard (voorheen "Factuurpagina") is hosted en welke databases
per omgeving worden gebruikt. Stand: 19 december 2026.

## Overzicht

| Onderdeel | Productie | Preview |
| --- | --- | --- |
| URL | `factuurpagina.vercel.app` | `*.vercel.app` (met Vercel Authentication-beveiliging) |
| Database (Neon-project `hidden-queen-87594577`) | `neondb` | `preview` (apart aangemaakt via `CREATE DATABASE`) |
| E-mail | echt via Resend | `EMAIL_TRANSPORT=log` (geen echte mail, spaart quotum) |
| AI (Mistral) | `AI_BASE_URL`/`AI_MODEL` gezet; `AI_API_KEY` door eigenaar toe te voegen | bewust niet geconfigureerd (eerlijke "niet geconfigureerd"-melding; voorkomt creditverbruik vanuit previews) |

## Environmental Variablen per target (Vercel)

De app leest exact twee database-variabelen:

- `DATABASE_URL` — runtime (gepoolde connectie), zie `web/lib/prisma.ts`
- `DATABASE_URL_UNPOOLED` — migraties (`prisma migrate deploy` in `vercel-build`), zie `web/prisma.postgresql.config.ts`

Beide bestaan nu als **twee afzonderlijke env-vars met dezelfde key maar
een ander target**:

| Key | Target `production` | Target `preview` |
| --- | --- | --- |
| `DATABASE_URL` | pooled URL naar `neondb` | pooled URL naar `preview` |
| `DATABASE_URL_UNPOOLED` | direct URL naar `neondb` | direct URL naar `preview` |
| `EMAIL_TRANSPORT` | (niet gezet = default `resend`) | `log` |
| `AI_BASE_URL` / `AI_MODEL` | gezet (Mistral) | niet gezet |
| `AI_API_KEY` | door eigenaar toe te voegen | niet gezet |
| `BETTER_AUTH_URL` / `NEXT_PUBLIC_APP_URL` | gezet | niet gezet (preview valt terug op automatische `VERCEL_URL`) |

De door de Neon-integratie geïnjecteerde variabelen (`PGHOST`,
`POSTGRES_URL`, `NEON_DATA_API_URL`, ...) worden door de app niet gelezen
en zijn inert. Na de beveiligingsreview van 2026-12-19 staan ze alleen nog
op target `production` (voorheen ook op `preview` en `development`, waardoor
productie-credentials in preview-builds en `vercel env pull` terechtkwamen).
Hetzelfde geldt voor de `AWS_*`- en `NEON_AI_GATEWAY_*`-variabelen.

`BETTER_AUTH_SECRET` is na die review gesplitst: productie houdt de
oorspronkelijke secret, `preview` en `development` hebben een eigen
secret gekregen. Bestaande preview-sessies zijn daardoor eenmalig
ongeldig.

Het koppelen van integraties (`POST /api/integrations/[key]/connect`)
is default-deny: alleen organisaties waarvan het ID in
`INTEGRATION_CONNECT_ALLOWLIST` (komma-gescheiden) staat mogen koppelen.
Zonder deze variabele is koppelen voor iedereen uitgeschakeld.

## Preview-deployments maken

Dit project maakt **geen** preview-deployments vanuit git-pushes of PR's.
Alleen een push naar `main` deployt, en die gaat naar productie; een push
naar een andere branch deployt niets. Preview-deployments maak je met de
CLI vanuit een gelinkte repo:

```bash
npx vercel link --yes --scope datagovguys-projects --project factuurpagina
npx vercel deploy --yes          # preview (gebruikt preview-env en preview-DB)
npx vercel deploy --yes --prod   # productie
```

Preview-URL's zijn beveiligd met Vercel Authentication (Deployment
Protection); benader ze met `npx vercel curl <pad> --deployment <url>`.

## Controles op pull requests

Elke pull request draait `.github/workflows/verify-pull-request.yml`: lint,
typecheck, tests en een volledige build. Deze workflow deployt niets, voert
geen migraties uit en gebruikt geen secrets. Migraties moeten daarom nog
steeds apart op de preview-database worden getest.

## Werkwijzen en lessen

- **Handmatige SQL en schematests altijd via `DATABASE_URL_UNPOOLED`**
  (directe connectie), nooit via de gepoolde URL die de app gebruikt:
  de Neon-pooler kan sessie-instellingen zoals `SET search_path` op een
  backend laten hangen (incident 19 dec 2026).
- **Migraties testen op echte PostgreSQL** voordat je merged: geïsoleerd
  test-schema op de Neon-database via de unpooled connectie, mét
  realistische testdata en een tweede run voor idempotentie. Zie
  `docs/incident-2026-12-19-migratie.md`.
- **Productiedata blijft in `neondb`**; de `preview`-database start leeg
  (alleen schema via migraties) en bevat bewust géén persoonsgegevens.
- Back-ups: vóór migratie-merges een dump maken (patroon: JSON-dump per
  tabel via de `pg`-client met de unpooled URL).
