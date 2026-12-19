# ADR-0001: Modulair monolith eerst

- **Status:** geaccepteerd (vastgelegd in doelarchitectuur 19-12-2026)
- **Context:** Diplobots moet modulair groeien zonder de kompleksiteit van gedistribueerde systemen.
- **Besluit:** Eén inzetbare applicatie (modulair monolith) met scherpe module-grenzen in code en data. Geen microservices, service mesh of message broker.
- **Gevolgen:** Modules scheiden via eigen datamodellen en API-contracten binnen één codebase; schaalproblemen lossen we op met optimalisatie, niet met distributie.
