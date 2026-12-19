# Diplobots — Beoogde doelarchitectuur

> Bron: architectuurrapport "Diplobots — Beoogde doelarchitectuur voor een modulair platform met een AI Board of Directors voor kleine ondernemers", Data Diplomats / Sereres Consultancy B.V., versie 1.0, 19 december 2026, status: analyserend en documenterend. Het originele PDF-rapport staat in deze map als `20261219_Diplobots-doelarchitectuur.pdf`. Onderstaande tekst is een redactionele markdown-weergave van dat rapport.

**Kernprincipes:** Eenvoud eerst · Modulair monolith · Tenant-geïsoleerd · AI-leveranciersonafhankelijk

---

## Managementsamenvatting

Factuurpagina is de eerste bouwsteen van **Diplobots**: een modulair platform dat kleine ondernemers een virtueel managementteam biedt. Zes CxO-domeinen komen uiteindelijk samen in één **managementcockpit** (CEO-cockpit), gedragen door een klein gedeeld platform.

| Domein | Rol | Status |
| --- | --- | --- |
| **CFO** — Finance | Facturatie, cashflow, betalingen, begroting | **Factuurpagina · actief** |
| **CMO** — Marketing | Campagnes, leads, content, positionering | toekomstig |
| **COO** — Operations | Processen, planning, leveranciers, projecten | toekomstig |
| **CHRO** — People | Uren, capaciteit, werving, ontwikkeling | toekomstig |
| **CDO** — Data & AI | Dashboards, datakwaliteit, AI-inzichten | toekomstig |
| **CTO** — Technology | Integraties, beveiliging, systeemgezondheid | toekomstig |

Kernkeuzes:

- **Modulair monolith eerst** — geen microservices of service mesh.
- **Elke domein-app is eigenaar van zijn data**; uitwisseling via versieerde API-contracten.
- **Tenant eerst**: alle domeindata draagt een `tenant_id`; RBAC vóór ABAC.
- **Dunne AI-gateway** zodat de AI Board niet aan één leverancier vastzit.
- **Cockpit is een samenstelling, geen tweede waarheid.**

Belangrijkste aandachtspunten:

1. Huidige Factuurpagina is nog niet multi-tenant; auth, schema en nummering raken hieraan.
2. Lopend beveiligingswerk (2FA, sessierotatie) moet leidend zijn voor auth- en tenantwijzigingen.
3. Statische root-app en Next.js-webapp zijn twee producten; Diplobots bouwt op de **webapp**.
4. OpenAI Vision-OCR later omhullen met de AI-gateway, zonder de workflow te breken.
5. Werktools (Vibe, Claude, Proton) zijn geen productieplatform.

**Aanbevolen volgende stap** — na afronding van de lopende Factuurpagina-opdracht: *Stap 1 — gedeelde kern in de bestaande app.* Bereid het tenant- en legal-entity-model voor, leg een RBAC-basis en auditlog, leg API-conventies vast en zet een AI-interface rond de bestaande OCR. Geen nieuwe database, geen microservices en nog geen cockpit.

---

## 1. Opdracht en grenzen

Factuurpagina is de eerste bouwsteen van Diplobots: een toekomstig modulair platform dat kleine ondernemers ondersteunt met een virtueel managementteam, een AI Board of Directors. Deze opdracht legt de beoogde doelarchitectuur vast, zonder de functionaliteiten nu te bouwen.

**Grenzen:** geen wijzigingen aan applicatiecode, database, configuratie of infrastructuur. Geen automatische microservices, extra infrastructuur, extra databases of betaalde diensten.

## 2. Huidige architectuur (is-is)

| Aspect | Huidige situatie |
| --- | --- |
| Juridisch | HRNWG Holding B.V. is de holding; Sereres Consultancy B.V. is de werk-BV; Data Diplomats is de handelsnaam |
| Product | Factuurpagina bestaat uit een statische browser-app in de repo-root en een Next.js-webapp in `web/` |
| Stack webapp | Next.js 16 App Router, React 19, TypeScript, Tailwind 4, Prisma 7 (SQLite/PostgreSQL), Better Auth, Zod, @react-pdf/renderer, Tesseract.js/pdf-parse, optioneel OpenAI Vision |
| Financieel | Rabobank voor bankieren; FineLine Administratie voert de boekhouding in Exact Online; Rabobank–Exact Online-bankkoppeling voor transacties |
| Werkwijze | Vibe voor programmeren; Claude + Workspace voor Daily Digest en geautomatiseerde communicatie; Proton Mail voor e-mail; Proton Drive voor documenten; GitHub voor code |
| Huidige EA | 1770 elementen, 2173 relaties en 8 views in `datadiplomats.archimate` |

> **Belangrijk:** de huidige Factuurpagina is nog geen multi-tenant Diplobots-platform. Authenticatie, data en factuurnummering zijn nu vooral gericht op één administratie per installatie of gebruiker.

## 3. Doelbeeld Diplobots (to-be)

Diplobots wordt een modulair platform voor kleine ondernemers. Elke module ondersteunt een virtuele CxO-rol. Deze domeinen komen uiteindelijk samen in een geïntegreerde managementcockpit: een samenstelling van domeininzichten, geen nieuw los stelsysteem dat alle data dupliceert.

Lagen in het doelbeeld:

- **Gebruikerservaring:** Diplobots managementcockpit — samenstelling van domeininzichten, geen tweede waarheid.
- **Domeinmodules + AI Board of Directors:** CFO (Factuurpagina), CMO, COO, CHRO, CDO, CTO. Elke module is eigenaar van zijn eigen domeindata.
- **Gedeeld platform:** identiteit/organisaties/rechten (RBAC), audit en logging, notificaties en Daily Digest, documenten en opslag, API's en gegevenscontracten, leveranciersonafhankelijke AI-gateway. Tenant-geïsoleerde gegevens: `tenant_id` op alle domeindata, RBAC, audit.
- **Externe systemen en koppelingen:** Exact Online, Rabobank, FineLine, Proton Mail/Drive, AI-providers — via versieerde HTTP/JSON-API's, geautoriseerd per tenant en scope.

## 4. Generiek platform versus facturatie-specifiek

| Onderdeel | Generiek Diplobots-platform | Specifiek voor huidige Factuurpagina |
| --- | --- | --- |
| Identiteit | gebruikers, organisaties, juridische entiteiten, rollen, rechten, sessies | Better Auth e-mail/wachtwoord voor de huidige app |
| Data | tenant-scoping, gegevensclassificatie, retentie, audit | facturen, offertes, klanten, uren, uitgaven, OCR-resultaten |
| Domeinlogica | modulair domeinmodel en domein-API's | Nederlandse btw, KOR, verlegd, factuurnummering, juridische snapshots, betaald-status |
| Integratie | versieerde API-contracten, autorisatie, idempotentie, foutafhandeling | Rabobank–Exact Online, FineLine, PDF-generatie, OCR |
| Communicatie | notificaties, Daily Digest, e-mailkanalen | factuur versturen, betalingsherinneringen |
| AI | provider-onafhankelijke gateway, prompts, tools, evaluaties, guardrails | OCR van bonnen en facturen |
| UI | gedeeld design system en cockpit-componenten | factuurbuilder, urenimport, klantkaarten, instellingen |
| Kwaliteit | testen, linting, typecheck, CI-sjablonen, ADR's | huidige ESLint-, TypeScript- en Prisma-scripts |

## 5. Gebruikers, organisaties, juridische entiteiten en rechten

Voorgesteld eenvoudig model:

| Begrip | Betekenis |
| --- | --- |
| `User` | Persoon die inlogt |
| `Organization` | Onderneming van de eindklant, bijvoorbeeld een zzp'er of mkb-bedrijf |
| `LegalEntity` | Juridische entiteit binnen of buiten die organisatie, bijvoorbeeld HRNWG Holding B.V., Sereres Consultancy B.V. of een klant-B.V. |
| `Membership` | Koppelt een User aan een Organization en eventueel aan een LegalEntity |
| `Role` | Bijvoorbeeld eigenaar, administrateur, finance, viewer, externe boekhouder |
| `Permission` | Atomische rechten zoals `invoice.read`, `invoice.create`, `payment.mark_paid`, `admin.manage_users` |
| `RolePermission` / `UserPermission` | Toekenning van rechten, bij voorkeur via rollen |
| `Tenant` | Technische isolatiesleutel; elke organisatie krijgt een tenant. Alle domeindata draagt `tenant_id` |
| `AuditEvent` | Wie deed wat, wanneer, op welk object, vanuit welke tenant |

Regels:

1. **Tenant eerst.** Elke query en elk object is expliciet aan een tenant gebonden.
2. **Juridische entiteit voor facturatie.** Facturen en juridische snapshots verwijzen naar een LegalEntity, niet alleen naar een User.
3. **RBAC eerst, ABAC later.** Begin met rollen en tenant-scoping; voeg attribuutgebaseerde regels pas toe als een concrete eis dat vraagt.
4. **Externe rollen.** Een boekhouder of adviseur krijgt een expliciete, beperkte rol binnen één organisatie.
5. **Platformbeheerder apart.** Beheer door Data Diplomats/Sereres is een aparte context en krijgt niet automatisch rechten in klanttenants.

## 6. Zelfstandige apps en gecontroleerde gegevensuitwisseling

- Elke app is eigenaar van zijn domeindata; geen gedeelde database tussen CFO-, CMO- en COO-apps.
- Uitwisseling via versieerde HTTP/JSON-API's met OpenAPI-beschrijving; events alleen toevoegen als er een bewezen behoefte is.
- Het gedeelde platform levert identiteit, audit, notificaties, documentopslag en de AI-gateway.
- Gegevensuitwisseling is gecontroleerd: autorisatie per tenant en per scope, validatie met Zod of equivalent, idempotentie bij schrijfacties, logging en rate limiting waar nodig.
- De cockpit leest samenvattende projecties of roept domein-API's aan; hij wordt geen tweede waarheid.

## 7. Gedeelde, leveranciersonafhankelijke AI-laag

De AI Board of Directors mag niet vast komen te zitten aan één leverancier. Daarom komt er een dunne AI-gateway.

**Ontwerp:**

- Eén interne interface voor chat, extractie, classificatie en tool-calling.
- Providers achter die interface, zoals Mistral, Claude, OpenAI of een lokaal model; wisselen zonder domeincode te herschrijven.
- Gedeelde bouwstenen: prompt-sjablonen, tool-definities, gestructureerde output, evaluaties, kosten- en latencylogging.

**Guardrails:**

- PII-minimalisatie en geen geheime gegevens in prompts.
- Human-in-the-loop voor advies aan ondernemers.
- Expliciete bronvermelding waar mogelijk.

**Start:** begin met één provider en de interface; een tweede provider pas als continuïteit of kosten dat rechtvaardigen.

## 8. Gegevensisolatie, beveiliging en privacy

| Thema | Maatregel |
| --- | --- |
| Isolatie | Tenant-scoping in elke data-access-laag; waar het databaseplatform het ondersteunt later row-level security. Geen kruis-tenant-queries zonder expliciete platformrol |
| Toegang | Least privilege, MFA voor beheerders, korte sessies voor gevoelige acties, externe rollen met vervaldatum |
| Classificatie | Publiek, intern, vertrouwelijk en persoonsgebonden; alleen benodigde gegevens delen met AI en externe koppelingen |
| Privacy / AVG | Verwerkingsafspraken met leveranciers, retentie- en verwijderregels, DPIA waar nodig, geen persoonsgegevens in logs of prompts zonder grondslag |
| Audit | Onveranderlijk auditlog voor gevoelige acties zoals betalingen, rechtenwijzigingen en exports |
| Continuïteit | Back-ups en restore-test; secrets buiten de repo; geen geheimen in documentatie |

## 9. Herbruikbare ontwikkelstandaarden

Voor maatwerk-apps voor externe klanten wordt geen nieuwe architectuur per opdracht uitgevonden. De standaardset:

| Standaard | Inhoud |
| --- | --- |
| Herbruikbare packages | Auth/tenant-scoping, audit, validatie, API-foutafhandeling en design system |
| API-conventies | Vaste conventies en een OpenAPI-sjabloon |
| Structuur | Vaste repository- en documentstructuur, inclusief ADR's |
| Kwaliteitspoort | Lint, typecheck, tests en build |
| Data-access | Tenant-aware data-access-sjabloon |
| Keuzehulp | Wanneer een maatwerkapp binnen Diplobots past en wanneer een aparte klantinstallatie verstandiger is |

## 10. Van huidige naar doelarchitectuur: tussenstappen

| Stap | WEL | NIET |
| --- | --- | --- |
| **Nu — documentatie** | Deze doelarchitectuur, ADR's, domeingrenzen en conflictanalyse | Geen code-, schema- of infrastructuurwijziging |
| **Stap 1 — gedeelde kern in bestaande app** | Tenant/legal-entity-model voorbereiden, RBAC-basis, auditlog, API-conventies, AI-interface rond bestaande OCR | Geen microservices, geen nieuwe database, geen cockpit |
| **Stap 2 — tweede domein-app** | Pas dan gedeelde packages echt herbruikbaar maken en een tweede domein toevoegen | Geen platformteam of service mesh |
| **Stap 3 — cockpit en AI Board** | Managementcockpit en CxO-agents op basis van bewezen domein-API's | Geen big-bang-vervanging van Factuurpagina |
| **Stap 4 — maatwerk voor klanten** | Herbruikbare sjablonen en standaarden toepassen | Geen automatische multi-cloud of betaalde diensten |

## 11. Nu noodzakelijk versus uitstelbaar

| Nu noodzakelijk | Kan worden uitgesteld |
| --- | --- |
| Domeingrenzen en eigen data per domein vastleggen | Microservices en service mesh |
| Tenant- en legal-entity-denken in model en documentatie | Kubernetes of extra orchestratie |
| RBAC-basis en auditgedachte | Extra databases per domein |
| Versieerde API- en gegevenscontracten | Message broker of eventplatform |
| AI-gateway als dunne interface | Meerdere betaalde AI-leveranciers tegelijk |
| Dataclassificatie en privacybasis | Complexe MDM- of datacatalogustooling |
| ADR- en documentatiestructuur | Volledige managementcockpit en alle zes CxO-domeinen |

## 12. Conflicten en risico's met de lopende ontwikkeling

Deze analyse wijzigt niets aan de lopende Factuurpagina-ontwikkeling. Wel zijn er aandachtspunten voor na afronding:

1. **Auth en tenancy.** De huidige Better Auth-opzet en demo-seed zijn niet zonder meer multi-tenant. Een tenantmodel raakt auth, queries en seed-data.
2. **Prisma/schema.** Tenant-scoping en juridische entiteiten raken het schema. Na de huidige ontwikkelopdracht gericht beoordelen; nu niet wijzigen.
3. **Factuurnummering en snapshots.** Unieke nummerreeksen per gebruiker/type/jaar en juridische snapshots moeten later per LegalEntity/tenant worden beschouwd.
4. **Dubbele app.** De statische root-app en de Next.js-webapp zijn twee producten. Diplobots richt zich op de webapp; de statische app expliciet als legacy of apart product behandelen.
5. **OCR en AI.** OpenAI Vision is nu optioneel en leverancierspecifiek; de AI-gateway moet dit later omhullen zonder de huidige OCR-workflow te breken.
6. **Uploads en privacy.** Lokale uploads op schijf vragen later aandacht voor tenant-isolatie, back-up en retentie.
7. **Documentatie.** `model.md` bevat nog enkele verouderde labels uit eerdere iteraties; bij de volgende documentatieronde opschonen.
8. **Tools zijn geen productieplatform.** Vibe, Claude + Workspace, Proton Mail en Proton Drive zijn ontwikkel- en communicatiemiddelen; ze mogen niet zonder bewusst ontwerp productie-afhankelijkheden van Diplobots worden.

## 13. Architectuurbesluiten (ADR's)

De keuzes in dit rapport zijn vastgelegd in acht Architecture Decision Records:

| ADR | Besluit |
| --- | --- |
| ADR-0001 | Modulair monolith eerst |
| ADR-0002 | Gedeeld platform en domeinmodules |
| ADR-0003 | Identiteit, rollen en toegangsrechten |
| ADR-0004 | Gecontroleerde gegevensuitwisseling |
| ADR-0005 | Leveranciersonafhankelijke AI-laag |
| ADR-0006 | Data-isolatie, beveiliging en privacy |
| ADR-0007 | Herbruikbare ontwikkelstandaarden |
| ADR-0008 | Nu noodzakelijk versus uitstellen |

## Bijlagen (samengevat)

- **Bijlage A — ArchiMate-views uit het huidige model** (`datadiplomats.archimate`): 8 views (Startview, Business model, Value streams, Capabilities, Processen en samenwerking, Financiële integratie Rabobank/Exact Online/FineLine, Vibe/Claude+Workspace/Proton, Organogram HRNWG Holding en Sereres Consultancy). Modelstatistiek: 1770 elementen, 2173 relaties, 8 views; status baseline, aannames moeten worden bevestigd.
- **Bijlage B — Aannames:** de consultancy-tak richt zich op overheden en semipublieke organisaties (www.datadiplomats.com); de Factuurpagina-tak op zzp'ers. Boekhouding loopt via FineLine Administratie met Exact Online; bankieren via Rabobank met een Rabobank–Exact Online-bankkoppeling. Programmeren met Vibe; Daily Digest met Claude + Workspace; e-mail via Proton Mail; drive via Proton Drive. Dit is een startbaseline, geen volledig gevalideerd doelbeeld.
