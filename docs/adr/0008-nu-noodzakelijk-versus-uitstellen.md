# ADR-0008: Nu noodzakelijk versus uitstellen

- **Status:** geaccepteerd (vastgelegd in doelarchitectuur 19-12-2026)
- **Context:** De verleiding is groot om vooruit te bouwen op een eindbeeld.
- **Besluit:** Nu bouwen: domeingrenzen, tenant/legal-entity-model, RBAC-basis + audit, versieerde API-contracten, dunne AI-interface, dataclassificatie, ADR- en documentatiestructuur. Uitstellen: microservices, Kubernetes, extra databases, message broker, meerdere betaalde AI-leveranciers, MDM-tooling, volledige cockpit.
- **Gevolgen:** Het implementatieplan (docs/implementatieplan.md) volgt deze volgorde; de cockpit komt pas in Fase 3, nadat het fundament staat.
