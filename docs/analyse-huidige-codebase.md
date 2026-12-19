# Analyse bestaande codebase en infrastructuur

Fase 1 van het Diplobots-implementatieplan. Datum: 19 december 2026. Status: actueel na merge van PR #4 (professionele authenticatie) en PR #5 (doelarchitectuur-documentatie).

## 1. Wat er nu staat

### Applicatie

| Onderdeel | Beschrijving |
| --- | --- |
| `web/` | Next.js 16 (App Router) + React 19 + TypeScript, Tailwind 4, shadcn/ui-componenten |
| Root (`index.html`) | Oorspronkelijke statische GitHub Pages-app — **legacy**, Diplobots bouwt op `web/` (ADR-0002, conflict 4 uit het architectuuurrapport) |
| Domeinfunctionaliteit | Dashboard, facturen/offertes (builder, PDF, nummering, BTW 0/9/21, juridische snapshots), klanten, uren (timer + handmatig), uitgaven met OCR, instellingen |
| Authenticatie | Better Auth 1.7: e-mail/wachtwoord, verplichte e-mailverificatie (24u), wachtwoordreset (60 min, sessies ingetrokken), TOTP-2FA met back-upcodes, sessies beheren, rate limiting, login-lockout, auditlogging (`securityEvent`) |
| E-mail | Resend via `lib/email.ts` met templates in huisstijl; productiekey werkt (gedeelde key met development, zie voortgang) |

### Data (Prisma 7)

- **SQLite** lokaal (`prisma/schema.prisma`), **PostgreSQL/Neon** in productie (`prisma/schema.postgresql.prisma`); beide schema's worden synchroon gehouden.
- Modellen: `User`, `Session`, `Account`, `Verification`, `TwoFactor`, `RateLimit`, `LoginAttempt`, `SecurityEvent`, `UserProfile`, `Client`, `Invoice`, `InvoiceItem`, `Expense`, `TimeEntry`, `InvoiceCounter`.
- Alle domeindata is nu **per `userId`** gescoped (één administratie per gebruiker). Er is nog geen organisatie-/tenantlaag.
- Migraties: versieerd voor PostgreSQL (`prisma/migrations/postgresql/`), `db push` voor SQLite.

### Infrastructuur

| Onderdeel | Implementatie |
| --- | --- |
| Hosting | Vercel (auto-deploy bij push naar `main` via GitHub Actions) |
| Database | Neon PostgreSQL (pooled `DATABASE_URL`, migraties via `DATABASE_URL_UNPOOLED`) |
| Opslag | Private Vercel Blob (`factuurpagina-uploads`), lokaal bestandssysteem in development |
| E-mail | Resend, domein `diplobots.eu` (DKIM/SPF/DMARC geverifieerd) |
| Domein | `diplobots.eu` aangemaakt; app draait op `factuurpagina.vercel.app` |

## 2. Herbruikbaar voor het platform

| Bestaand onderdeel | Hergebruik in Diplobots | Opmerking |
| --- | --- | --- |
| Better Auth-opzet incl. 2FA, verificatie, reset, rate limiting | **Platform-identiteit** (gedeelde laag) | Sluit direct aan bij ADR-0003; tenant/rol-laag komt erop |
| `requireUser()` + `errorResponse()` (`lib/api.ts`) | **Autorisatie-fundament** | Wordt uitgebreid met organisatiecontext en rollen (Fase 2) |
| `securityEvent`-auditlog (`lib/security.ts`) | **Platform-audit** | Generiek maken voor domein-overstijgende events |
| E-mailmodule + templates (`lib/email.ts`) | **Platform-notificaties** | Hergebruik voor uitnodigingen, Digest, agent-adviezen |
| Prisma-opzet (dubbele schema's + migraties) | **Data-access-standaard** | Tenant-aware sjabloon volgens ADR-0007 |
| Validatie met Zod (`lib/validations.ts`) | **API-contracten** | Basis voor versieerde contracten (ADR-0004) |
| PDF-generatie (`@react-pdf/renderer`) | CFO-module | Blijft domein-specifiek |
| OCR (Tesseract/pdf-parse + optioneel OpenAI Vision) | CFO-module, later achter AI-gateway | AI-interface in Fase 4/5 omhult dit zonder workflow te breken |
| UI-componenten + app-shell | **Design system-basis** | Groeit uit tot gedeeld design system (ADR-0007) |
| Testaanpak (45 e2e-checks tegen dev-server) | **Kwaliteitspoort** | Wordt per fase herhaald en uitgebreid |

## 3. Gaps richting de doelarchitectuur

| Gap | Fase waarin we dit oplossen |
| --- | --- |
| Geen organisaties/tenancy; data per `userId` | Fase 2 |
| Geen rollen/rechten (RBAC) | Fase 2 |
| Geen moduleregister; app is monolithisch zonder module-grenzen | Fase 2 |
| Geen CEO-cockpit, bedrijfsdossier, documentbeheer, strategie/besluiten | Fase 3 |
| Geen agentframework of AI-gateway | Fase 4 |
| Geen integratiearchitectuur of boekhoudkoppeling | Fase 5 |
| Factuurnummering/snapshots per gebruiker i.p.v. per LegalEntity | Fase 2 voorbereiden, later afronden |
| Uploads nog niet tenant-geïsoleerd gedocumenteerd | Fase 2/5 |

## 4. Conclusie

De bestaande app is een gezonde basis: moderne stack, professionele auth, nette data-laag en een werkend deployment-pad. De grootste structurele wijziging is de introduktie van de **organisatie- (tenant)laag** — dat raakt schema, queries en autorisatie, en gebeurt daarom als eerste bouwfase (Fase 2) met een migratie die alle bestaande gegevens behoudt.
