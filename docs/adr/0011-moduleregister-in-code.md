# ADR-0011: Moduleregister in code

- **Status:** geaccepteerd (Fase 1, 19-12-2026)
- **Context:** Modules moeten vindbaar en positioneerbaar zijn zonder een apart CMS of configuratiedatabase.
- **Besluit:** Een moduleregister in `web/lib/modules.ts` beschrijft iedere module (id, naam, CxO-domein, status active/planned, routes, datamodellen). Navigatie, cockpit en documentatie lezen uit dit register. De bestaande factuurapp is de module `cfo-facturatie` (status active).
- **Gevolgen:** Een nieuwe module toevoegen is een registreerbare, reviewbare wijziging; er is geen runtime-configuratie nodig.
