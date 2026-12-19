# ADR-0004: Gecontroleerde gegevensuitwisseling

- **Status:** geaccepteerd (vastgelegd in doelarchitectuur 19-12-2026)
- **Context:** Modules en externe systemen moeten gegevens uitwisselen zonder de eigenaren van data te omzeilen.
- **Besluit:** Uitwisseling via versieerde HTTP/JSON-API's met OpenAPI-beschrijving, autorisatie per organisatie en scope, Zod-validatie, idempotentie bij schrijfacties, logging en rate limiting. Events alleen bij bewezen behoefte.
- **Gevolgen:** Nieuwe koppelingen krijgen een contract voordat er data stroomt; de cockpit leest projecties of roept domein-API's aan en wordt geen tweede waarheid.
