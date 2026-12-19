# Diploboard webapp

CEO-cockpit voor Nederlandse ondernemers: koers, besluiten, dossier en een AI-managementteam, met facturatie en urenregistratie als module. Voorheen "Factuurpagina"; de URL, het Vercel-project en de repository dragen die naam nog. Deze Next.js-app staat bewust in `web/`; de oorspronkelijke statische GitHub Pages-pagina in de root blijft ongewijzigd.

> **Richting:** de cockpit staat centraal; de CFO-module (facturatie) was de eerste bouwsteen. De architectuurdocumenten gebruiken nog de werktitel **Diplobots**. Lees vóór vervolgwerk eerst [`docs/diplobots-doelarchitectuur.md`](../docs/diplobots-doelarchitectuur.md) (brondocument: `docs/20261219_Diplobots-doelarchitectuur.pdf`). Kern voor deze app: modulair monolith, tenant-first denken, RBAC-basis, versieerde API-contracten en een dunne AI-interface — geen microservices.

🌐 Live productie: [https://factuurpagina.vercel.app](https://factuurpagina.vercel.app)

## Functionaliteit

- Cockpit met een agenda van wat aandacht vraagt, doelen op een tijdlijn, geldcijfers en het laatste besluit
- Administratie-overzicht met openstaande, te late en ontvangen bedragen, open uren en recente activiteit
- Factuur- en offertebuilder met klanten, dynamische regels, live BTW (0/9/21%), uren importeren en PDF-download
- Unieke oplopende documentnummers per gebruiker, documenttype en jaar (`2026-0001`, `2026-0002`, …); facturen en offertes hebben eigen reeksen en het nieuwste concept kan worden verwijderd zonder een nummer-gat
- Expliciete koppelingen tussen gefactureerde uren en documenten; verwijderde concepten geven die uren weer vrij en ongerelateerde wijzigingen laten koppelingen intact
- Juridische snapshots van bedrijf- en klantgegevens bij verzenden, zodat historische PDFs niet mee veranderen met latere adres- of IBAN-wijzigingen
- Transactionele backfill van ontbrekende legacy-tellers bij nummering en concept-verwijdering
- Controle op Nederlandse factuurgegevens vóór een factuur als verzonden wordt gemarkeerd
- Statusflow `CONCEPT → VERZONDEN → BETAALD`, met afgeleide `TE_LAAT`-status in de timezone Europe/Amsterdam, een onveranderlijke `paidAt` en vergrendeling van betaalde facturen
- Uitgaven met camera/upload, lokale OCR of OpenAI Vision en verplichte controle van de uitkomst
- Klantkaarten met omzet en openstaande posten
- Start/stop-timer en handmatige urenregistratie; open uren importeren in een factuur
- E-mail/wachtwoord-authenticatie met Better Auth, verplichte e-mailverificatie, wachtwoordreset, optionele tweefactorauthenticatie (TOTP) en beveiligde, gebruikersspecifieke API-routes
- Bedragen worden als integer eurocenten opgeslagen om afrondingsfouten te voorkomen

## Stack

- Next.js 16 (App Router), React 19 en TypeScript
- Tailwind CSS 4, Lucide en shadcn/ui-componenten in `components/ui`
- Prisma 7 + SQLite voor lokale ontwikkeling en PostgreSQL (Neon) voor productie
- Private Vercel Blob-opslag voor productie-uploads; lokaal bestandssysteem voor ontwikkeling
- Better Auth voor sessies en wachtwoord-hashing
- `@react-pdf/renderer` voor A4-facturen
- Tesseract.js en `pdf-parse` voor lokale OCR; optioneel OpenAI Vision

## Snel starten

Vereist: Node.js 22 of nieuwer en npm.

```bash
cd web
cp .env.example .env
# Zet in .env een eigen lange BETTER_AUTH_SECRET
npm install
npm run db:push
npm run db:seed
npm run dev
```

Open http://localhost:3000 en log in met:

- **E-mail:** `demo@diploboard.example`
- **Wachtwoord:** `Demo1234!`

De seed is idempotent voor het demo-account: bij opnieuw uitvoeren worden alleen de demo-administratie en demo-data vervangen. Andere accounts blijven behouden. De seed weigert in productie tenzij `ALLOW_DEMO_SEED=true` expliciet is gezet; alleen het lokaal geseede demo-account is vooraf geverifieerd.

## Authenticatie en beveiliging

De app gebruikt Better Auth met de volgende professionele SaaS-beveiliging:

- **Registratie met e-mailverificatie.** Na registratie ontvangt de gebruiker een eenmalige verificatielink (24 uur geldig). Inloggen is pas mogelijk nadat het e-mailadres is bevestigd; dit wordt server-side afgedwongen in `requireUser()` en in de beveiligde layout, niet alleen in de UI. De verificatiemail kan opnieuw worden verstuurd.
- **Wachtwoord vergeten.** Een eenmalige resetlink (60 minuten geldig) per e-mail. Na een geslaagde reset worden alle bestaande sessies op alle apparaten ingetrokken en ontvangt de gebruiker een bevestigingsmail.
- **Inloggen.** Optie om ingelogd te blijven, wachtwoord zichtbaar/onzichtbaar maken, generieke foutmeldingen die niet prijsgeven of een account bestaat, en een lockout na 5 mislukte pogingen (15 minuten, per e-mailadres via een HMAC-hash in `loginAttempt`).
- **Tweefactorauthenticatie (optioneel).** TOTP via een authenticator-app met QR-code en eenmalige back-upcodes, te beheren op `/beveiliging`. Inloggen vereist dan een extra code; na herhaaldelijk falen volgt een tijdelijke lockout.
- **Accountbeveiliging op `/beveiliging`.** Wachtwoord wijzigen (met huidig wachtwoord, andere apparaten worden uitgelogd), e-mailadres wijzigen (nieuw adres moet eerst geverifieerd worden; het oude adres krijgt een melding), actieve sessies bekijken en afzonderlijk of collectief intrekken. Gevoelige wijzigingen vereisen opnieuw authenticatie met het wachtwoord.
- **Rate limiting** op registratie, inloggen, verificatie en wachtwoordreset (database-backed, dus ook over meerdere server-instanties).
- **Auditlogging** in `securityEvent` voor relevante beveiligingsgebeurtenissen, zonder wachtwoorden, tokens of andere geheimen.
- **Transactionele e-mail** via Resend (`lib/email.ts`) met professionele templates in de huisstijl voor verificatie, welcome, wachtwoordreset, wachtwoord- en e-mailwijziging. Zonder `RESEND_API_KEY` wordt een fout gemeld; er wordt nooit gesimuleerd.

Bestaande users worden door de migratie **niet** automatisch als geverifieerd gemarkeerd. Wie zijn e-mailadres nooit heeft bevestigd, moet dat alsnog doen via de verificatiemail (opnieuw te versturen vanaf de inlogpagina).

## Scripts

| Commando | Doel |
| --- | --- |
| `npm run dev` | Developmentserver |
| `npm run build` | Beide Prisma Clients genereren en lokale productiebuild maken |
| `npm run vercel-build` | PostgreSQL-migraties deployen, Clients genereren en Vercel-build maken |
| `npm run prisma:generate` | SQLite- en PostgreSQL-client genereren |
| `npm run start` | Productiebuild starten |
| `npm run lint` | ESLint |
| `npm run typecheck` | TypeScript zonder output |
| `npm run db:push` | Schema naar lokale SQLite pushen |
| `npm run db:seed` | Realistische Nederlandse demo-data laden |
| `npm run db:studio` | Prisma Studio openen |

## OCR configureren

Zonder extra configuratie werkt lokale OCR:

- Afbeeldingen: Tesseract.js met Nederlands en Engels. Bij het eerste gebruik worden taaldata gedownload.
- PDF met tekstlaag: `pdf-parse`.
- Gescande PDF zonder tekstlaag: gebruik een scherpe foto, of configureer een OCR-provider die dit formaat ondersteunt.

Voor betere herkenning zet je `OPENAI_API_KEY` in `.env`. Afbeeldingen gaan dan naar OpenAI Vision; bij PDF's wordt eerst de tekstlaag geëxtraheerd. De uitkomst krijgt altijd status `TE_CONTROLEREN` en moet door de gebruiker worden gecontroleerd.

## Productie op Vercel

Productie gebruikt **Neon PostgreSQL** en **private Vercel Blob**. Lokaal blijven SQLite en `data/uploads` de standaard. De databasekeuze volgt uit `DATABASE_URL`; met `STORAGE_DRIVER=vercel-blob` worden uploads privé in Blob gezet en uitsluitend via de beveiligde route `/api/uploads/<userId>/<filename>` teruggelezen.

### Eenmalig instellen

1. Zet in het Vercel-project **Root Directory** op `web`, **Framework** op `Next.js` en **Node.js** op `22.x`, en koppel de GitHub-repository.
2. Accepteer zelf de Neon Marketplace-voorwaarden in Vercel. Voor dit project:
   https://vercel.com/datagovguys-projects/~/integrations/accept-terms/neon?source=cli
3. Voer daarna vanuit `web/` eenmalig uit (dit pullt bewust geen secrets naar je lokale machine):

   ```bash
   npx vercel@latest install neon --billing-plan free_v3 --meta region=fra1 --meta auth=false --meta realtime=false --name factuurpagina-db --no-env-pull --non-interactive
   ```

4. Koppel de private Blob-store `factuurpagina-uploads` aan production, preview en development. De Blob-integratie zet `BLOB_STORE_ID` en `BLOB_WEBHOOK_PUBLIC_KEY`; Vercel injecteert `VERCEL_OIDC_TOKEN` automatisch. Er is geen statisch `BLOB_READ_WRITE_TOKEN` nodig.
5. Zet deze environment variables in Vercel voor alle benodigde omgevingen:

   | Variabele | Waarde |
   | --- | --- |
   | `DATABASE_URL` | De `postgresql://`-URL uit de Neon-integratie |
   | `BETTER_AUTH_SECRET` | Een eigen willekeurige geheime sleutel van minimaal 32 bytes |
   | `BETTER_AUTH_URL` | De live HTTPS-URL, bijvoorbeeld `https://factuurpagina.vercel.app` |
   | `NEXT_PUBLIC_APP_URL` | Dezelfde live HTTPS-URL |
   | `STORAGE_DRIVER` | `vercel-blob` |
   | `RESEND_API_KEY` | API-sleutel van Resend voor transactionele e-mail (alleen verzendrecht) |
   | `EMAIL_FROM` | Afzender, bijvoorbeeld `Diploboard <no-reply@diplobots.eu>` op een geverifieerd domein |
   | `EMAIL_REPLY_TO` | Optional reply-adres voor ontvangers |
   | `EMAIL_TEST_RECIPIENT` | Alleen voor development/preview: stuur alle mail naar één testadres; leeg laten in productie |

`npm run vercel-build` voert vóór `next build` altijd `prisma migrate deploy --config prisma.postgresql.config.ts` uit. Migraties gebruiken bij Neon de directe `DATABASE_URL_UNPOOLED`-verbinding (met `DATABASE_URL` als fallback); de app zelf gebruikt de pooled `DATABASE_URL`. De initiële migratie staat in `prisma/migrations/postgresql/`. Voer `db:seed` niet op productie uit tenzij demo-data daar expliciet gewenst is.

### Beheer na livegang

- Controleer dat transactionele e-mail (Resend) in productie werkt door een testaccount te registreren en de verificatiemail te ontvangen. Zonder werkende e-mail kan niemand registreren of zijn wachtwoord resetten.
- Bestaande users met een onbevestigd e-mailadres kunnen na de update niet inloggen tot ze hun adres bevestigen; stuur ze eventueel proactief een verificatiemail.
- Koppel een e-mailprovider als je facturen werkelijk wilt versturen. **Markeer als verzonden** wijzigt bewust alleen de status; er wordt geen factuur-e-mail verzonden.
- Stel monitoring, back-ups, logging en eventueel een eigen domeinaam in.
- Laat een boekhouder de definitieve factuurtemplates en BTW-scenario's (inclusief KOR en verleggingsregelingen) voor jouw situatie controleren.

## Belangrijke mappen

```text
app/(app)/                 Beveiligde schermen
app/api/                  Auth, CRUD, dashboard, OCR, uploads en PDF
components/               Schermen en herbruikbare shadcn/ui-componenten
lib/                      Auth, Prisma, validatie, totalen en serialisatie
prisma/schema.prisma      SQLite-model voor lokale ontwikkeling
prisma/schema.postgresql.prisma  PostgreSQL-model voor productie
prisma/migrations/        PostgreSQL-migraties
prisma/seed.ts            Nederlandse demo-data
types/                    Gedeelde DTO's voor client en server
```
