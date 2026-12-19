# Pragmatische doelarchitectuur — implementatie in deze repo

Fase 1 van het Diplobots-implementatieplan. Dit document vertaalt het architectuuurrapport (`docs/diplobots-doelarchitectuur.md`) naar concrete, pragmatische keuzes voor deze repository. Uitgangspunt blijft: **eenvoud eerst, modulair monolith, bouw voort op wat er is**.

## 1. Architectuurlagen in deze repo

```
┌─────────────────────────────────────────────────────────────┐
│  Presentatie (Next.js App Router)                           │
│  ┌──────────────┐  ┌──────────────┐  ┌───────────────────┐  │
│  │ CEO Cockpit  │  │ CFO-module   │  │ Platform-schermen │  │
│  │ (fase 3)     │  │ (bestaand)   │  │ org/leden/modules │  │
│  └──────────────┘  └──────────────┘  └───────────────────┘  │
├─────────────────────────────────────────────────────────────┤
│  Applicatielaag (server routes + server actions)            │
│  autorisatie per organisatie + rol (requireUser/requireRole)│
├─────────────────────────────────────────────────────────────┤
│  Domeinmodules (eigen data, eigen logica)                   │
│  cfo-facturatie (bestaand) · strategie · documenten · ...   │
├─────────────────────────────────────────────────────────────┤
│  Platformfundament (gedeeld)                                │
│  identiteit (Better Auth) · organisaties/rollen · audit     │
│  notificaties (Resend) · documenten/opslag (Blob) ·         │
│  AI-gateway (fase 4) · integraties (fase 5)                 │
├─────────────────────────────────────────────────────────────┤
│  Data (Prisma) — SQLite lokaal, PostgreSQL/Neon productie   │
│  alle domeindata draagt organizationId (tenant)             │
└─────────────────────────────────────────────────────────────┘
```

## 2. Kernkeuzes voor de implementatie

1. **Organisatie = tenant.** De technische isolatiesleutel is `organizationId` op alle domeindata. Een organisatie is in de basis de administratie van één ondernemer; later kunnen meerdere gebruikers via een `Membership` met een rol tot dezelfde organisatie behoren.
2. **Bestaande gegevens behouden.** Elke bestaande gebruiker krijgt bij de migratie een eigen standaardorganisatie ("Mijn organisatie") met rol OWNER; alle bestaande rows worden daaraan gekoppeld. Functioneel verandert er voor bestaande gebruikers niets.
3. **Factuurapp als zelfstandige module.** De huidige domeinlogica (facturen, klanten, uren, uitgaven) wordt gepositioneerd als module `cfo-facturatie` in een moduleregister (`lib/modules.ts`), met eigen routes en data. Geen herschrijving van domeinlogica.
4. **RBAC licht maar echt.** Rollen: `OWNER`, `ADMIN`, `FINANCE`, `VIEWER`. VIEWER is read-only; gebruikersbeheer is voor OWNER/ADMIN. Handhaving server-side in `requireUser`/`requireRole`, niet alleen in de UI.
5. **Geen nieuwe infrastructuur.** Zelfde Vercel/Neon/Blob/Resend-opzet; geen extra databases of services.
6. **Levering via PR's per fase**, met tests en een werkende app na iedere fase. Mergen naar `main` (productie-deploy) is een productmoment voor de opdrachtgever.

## 3. Moduleregister

Modules worden geregistreerd in `web/lib/modules.ts` met: id, naam, CxO-domein, status (`active` | `planned`), routes en datamodellen. Het register is de enige plek waar modules worden aangekondigd; navigatie en cockpit lezen eruit. Begin: `cfo-facturatie` (active). Gepland: strategie, documenten, cmo, coo, chro, cdo, cto.

## 4. AI-gateway (voorbereid in fase 1/2, gebouwd in fase 4)

Eén interne interface (`lib/ai/gateway.ts`) voor chat, extractie en tool-calling, met één provider daarachter (in eerste instantie de bestaande OpenAI-key of een Mistral-key). Domeincode roept nooit rechtstreeks een provider aan. Bestaande OCR wordt hier later achter gehangen zonder de workflow te breken.

## 5. Integratiearchitectuur (voorbereid in fase 5)

Integraties komen achter een eigen laag (`lib/integrations/`) met per koppeling: configuratie, autorisatie per organisatie, versieerd contract, idempotentie en logging. Eerste kandidaat: Exact Online (boekhouding) en Rabobank (banktransacties) — eerst als "voorbereid" (contract + koppelingsScherm), pas daarna echte data-uitwisseling.

## 6. Wat we bewust NIET doen

- Geen microservices, service mesh, Kubernetes of message broker.
- Geen extra databases per module; één PostgreSQL-database met tenant-scoping.
- Geen big-bang herschrijving van de factuurapp.
- Geen cockpit vóór het fundament staat (fase 3 volgt op fase 2).
