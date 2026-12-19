# ADR-0012: Fasegewijze levering via pull requests

- **Status:** geaccepteerd (Fase 1, 19-12-2026)
- **Context:** De opdrachtgever wil zelfstandig doorwerken in fasen, met een werkende app na iedere fase.
- **Besluit:** iedere fase wordt op een eigen branch gebouwd, getest (build, typecheck, lint, e2e waar van toepassing) en als PR opgeleverd met bijgewerkte documentatie (implementatieplan + voortgang). Mergen naar `main` triggered de productie-deploy en blijft een expliciete productbeslissing van de opdrachtgever.
- **Gevolgen:** Hoofdlijn (`main`) blijft altijd deploybaar; iedere fase is afzonderlijk te reviewen en terug te draaien.
