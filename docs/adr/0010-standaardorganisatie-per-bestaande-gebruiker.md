# ADR-0010: Standaardorganisatie per bestaande gebruiker (backfill)

- **Status:** geaccepteerd (Fase 1, 19-12-2026)
- **Context:** Bestaande productiedata moet behouden blijven bij de introductie van organisaties.
- **Besluit:** De migratie maakt voor iedere bestaande gebruiker een organisatie "Mijn organisatie" (of de bedrijfsnaam uit het profiel indien aanwezig) met een Membership met rol OWNER, en koppelt alle bestaande domeindata aan die organisatie. Nieuwe registraties krijgen bij signup automatisch een eigen organisatie.
- **Gevolgen:** Geen dataverlies; bestaande gebruikers houden exact dezelfde functionaliteit. De backfill is idempotent en draait als onderdeel van de versieerde PostgreSQL-migratie.
