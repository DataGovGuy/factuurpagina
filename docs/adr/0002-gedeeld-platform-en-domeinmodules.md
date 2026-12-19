# ADR-0002: Gedeeld platform en domeinmodules

- **Status:** geaccepteerd (vastgelegd in doelarchitectuur 19-12-2026)
- **Context:** Zes CxO-domeinen moeten uiteindelijk samenwerken in één cockpit.
- **Besluit:** Een gedeeld platform (identiteit, organisaties/rollen, audit, notificaties, documenten, AI-gateway, integraties) met daarnaast zelfstandige domeinmodules die elk eigenaar zijn van hun eigen data. De bestaande factuurapp wordt de module `cfo-facturatie`.
- **Gevolgen:** Domeinlogica blijft domein-specifiek; platformfunctionaliteit wordt generiek en herbruikbaar. Geen gedeelde database tussen domeinmodules buiten het platformfundament.
