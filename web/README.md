# Factuurpagina webapp

Mobile-first facturatie- en urenregistratie voor Nederlandse zzp'ers en het mkb. Deze Next.js-app staat bewust in `web/`; de oorspronkelijke statische GitHub Pages-pagina in de root blijft ongewijzigd.

## Functionaliteit

- Dashboard met openstaande en vervallen facturen, omzet, open uren en recente activiteit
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
- E-mail/wachtwoord-authenticatie met Better Auth en beveiligde, gebruikersspecifieke API-routes
- Bedragen worden als integer eurocenten opgeslagen om afrondingsfouten te voorkomen

## Stack

- Next.js 16 (App Router), React 19 en TypeScript
- Tailwind CSS 4, Lucide en shadcn/ui-componenten in `components/ui`
- Prisma 7 + SQLite voor lokale ontwikkeling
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

- **E-mail:** `demo@factuurpagina.nl`
- **Wachtwoord:** `Demo1234!`

De seed is idempotent voor het demo-account: bij opnieuw uitvoeren worden alleen de demo-administratie en demo-data vervangen. Andere accounts blijven behouden.

## Scripts

| Commando | Doel |
| --- | --- |
| `npm run dev` | Developmentserver |
| `npm run build` | Prisma Client genereren en productiebuild maken |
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

## Productie-checklist

Deze repository is een complete applicatiebasis, maar publicatie vereist nog infrastructuurkeuzes:

1. Gebruik een sterke `BETTER_AUTH_SECRET` en HTTPS-URL's.
2. Migreer naar beheerde PostgreSQL met een bijpassende Prisma-driveradapter; gebruik migraties in plaats van `db push`.
3. Zet uploads op persistente S3-compatible storage. Lokale `data/uploads` vereist een persistent volume en is niet geschikt voor meerdere serverless-instanties.
4. Koppel een e-mailprovider als je facturen werkelijk wilt versturen. De huidige actie **Markeer als verzonden** wijzigt bewust alleen de status; er wordt geen e-mail verzonden.
5. Stel monitoring, back-ups, logging en een eigen domeinaam in.
6. Laat een boekhouder de definitieve factuurtemplates en BTW-scenario's (inclusief KOR en verleggingsregelingen) voor jouw situatie controleren.

## Belangrijke mappen

```text
app/(app)/                 Beveiligde schermen
app/api/                  Auth, CRUD, dashboard, OCR, uploads en PDF
components/               Schermen en herbruikbare shadcn/ui-componenten
lib/                      Auth, Prisma, validatie, totalen en serialisatie
prisma/schema.prisma      Database-model en relaties
prisma/seed.ts            Nederlandse demo-data
types/                    Gedeelde DTO's voor client en server
```
