# ADR-0005: Leveranciersonafhankelijke AI-laag

- **Status:** geaccepteerd (vastgelegd in doelarchitectuur 19-12-2026)
- **Context:** De AI Board of Directors mag niet aan één leverancier vastzitten.
- **Besluit:** Een dunne AI-gateway (`lib/ai/`) met één interne interface voor chat, extractie, classificatie en tool-calling. Providers (Mistral, OpenAI, Claude, lokaal) zitten achter die interface. Begin met één provider; een tweede pas bij bewezen behoefte. Guardrails: PII-minimalisatie, human-in-the-loop, bronvermelding.
- **Gevolgen:** Domeincode roept nooit rechtstreeks een provider aan; bestaande OCR wordt later achter de gateway gehangen zonder workflowwijziging.
