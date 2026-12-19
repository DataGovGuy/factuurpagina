# ADR-0007: Herbruikbare ontwikkelstandaarden

- **Status:** geaccepteerd (vastgelegd in doelarchitectuur 19-12-2026)
- **Context:** Maatwerk voor klanten mag niet per opdracht een nieuwe architectuur vereisen.
- **Besluit:** Vaste standaardset: herbruikbare packages (auth/tenant-scoping, audit, validatie, API-foutafhandeling, design system), API-conventies met OpenAPI-sjabloon, vaste repo- en documentstructuur met ADR's, kwaliteitspoort (lint, typecheck, tests, build) en een tenant-aware data-access-sjabloon.
- **Gevolgen:** Nieuwe modules en koppelingen volgen bestaande patronen in deze repo in plaats van nieuwe uit te vinden.
