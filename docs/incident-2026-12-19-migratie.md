# Incident 2026-12-19: fase-2-migratie faalde op productie

## Samenvatting

Bij de eerste productie-deploy van fase 2 (PR #7) faalde de migratie
`20261219152755_organization_tenancy` met PostgreSQL-fout 42704:
`constraint "UserProfile_userId_key" does not exist`. De deploy stopte;
de vorige productie-versie bleef actief. Er is geen data verloren.

## Oorzaak

De migratie ruimde de oude user-scoped uniques op met
`ALTER TABLE ... DROP CONSTRAINT`, maar Prisma implementeert `@unique`
als `CREATE UNIQUE INDEX` (zo ook in de init-migratie). De uniques
bestonden dus als **index**, niet als constraint — de migratie was
from het begin fout en zou op élke PostgreSQL-database via migraties
hebben gefaald, niet alleen op productie.

De eerdere validatie vergeleek alleen schema's (`migrate diff` tussen
twee schemabestanden) en testte de backfill-logica op SQLite. De
daadwerkelijke SQL-uitvoering tegen een echte PostgreSQL-database was
niet getest — precies het gat waar deze fout doorheen glipte.

## Gevolg op productie

Prisma Migrate draait PostgreSQL-migraties niet in een transactie, dus
de migratie was **gedeeltelijk toegepast** toen hij faalde:

- `organization`- en `membership`-tabellen aangemaakt;
- `organizationId`-kolommen toegevoegd, backfill uitgevoerd en op
  NOT NULL gezet (data was dus al correct gekoppeld);
- gestopt bij de eerste `DROP CONSTRAINT`; de oude uniques, nieuwe
  indexen en foreign keys ontbraken nog.

Hierdoor kon de toen nog live oude app-versie geen writes meer doen
(INSERTs zonder `organizationId` botsten op de NOT NULL-constraint).
Lezen bleef werken.

## Herstel (diezelfde dag)

1. Back-up van de volledige productiedatabase (JSON-dump van alle
   tabellen) vóór verdere acties.
2. Met `prisma migrate diff` (database → schema) is de exacte
   resterende kloof bepaald; die SQL is door Prisma zelf gegenereerd
   op basis van de werkelijke databasestaat en in één transactie
   toegepast. Daarna: **nul drift** tussen database en schema.
3. Backfill geverifieerd: 2 organisaties (naam afgeleid van het
   bedrijfsprofiel), beide gebruikers OWNER, factuur 2026-0001 en
   tellerstand behouden, nul orphans.
4. De migratie is herschreven naar een **idempotente, drift-proof**
   versie (`IF (NOT) EXISTS` overal; uniques als constraint én als
   index opgeruimd; foreign keys via schema-aware `pg_constraint`-check
   op `conrelid`). Deze versie is op twee manieren bewezen:
   - op een geïsoleerd test-schema op de echte Neon-database vanaf
     init + testdata (inclusief tweede run);
   - als no-op tegen de herstelde productiedatabase (in een
     teruggedraaide transactie).
5. De mislukte migratieregistratie is via `prisma migrate resolve`
   hersteld, waarna de deploy de idempotente migratie opnieuw
   (als no-op) toe paste en de build slaagde.

## Bijkomend gevonden: pooler search_path-lek

Tijdens een schematest is per ongeluk `SET search_path` uitgevoerd via
de **gepoolde** Neon-connectie. De pooler liet die sessie-instelling op
eén backend-verbinding hangen, waardoor vervolgconnecties een
verwijderd schema als search_path erfden. Hersteld met `DISCARD ALL`
onder alle pooler-backends en geverifieerd met verse connecties.

Les: schematests en handmatige SQL altijd via de **unpooled**
connectie (`DATABASE_URL_UNPOOLED`) uitvoeren, nooit via de pooler die
de applicaties gebruiken.

## Structurele verbeterpunten

1. **Migraties altijd uitvoeren tegen echte PostgreSQL vóór deploy.**
   Patroon dat hier werkte: geïsoleerd test-schema op de echte Neon-
   database (via unpooled connectie), mét realistische testdata, plus
   een tweede run voor idempotentie. SQLite-tests dekken de
   backfill-logica, maar niet PostgreSQL-specifieke DDL.
2. **Preview-deploys delen de productie-database.** De Vercel env
   `DATABASE_URL` heeft target `production, preview, development`,
   waardoor preview-builds van PR's ook `prisma migrate deploy` tegen
   productie draaien. Aanbeveling: scopes splitsen — productie-DATABASE_URL
   alleen voor production, en voor preview een eigen Neon-branch.
3. **Migraties idempotent schrijven** waar mogelijk, zodat een
   partiellement toegepaste migratie veilig opnieuw kan draaien.
