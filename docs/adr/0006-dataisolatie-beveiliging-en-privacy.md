# ADR-0006: Data-isolatie, beveiliging en privacy

- **Status:** geaccepteerd (vastgelegd in doelarchitectuur 19-12-2026)
- **Context:** Financiële en persoonsgebonden gegevens vereisen strikte isolatie en traceerbaarheid.
- **Besluit:** Tenant-scoping in elke data-access-laag; least privilege; MFA voor beheerders (gerealiseerd via 2FA in PR #4); classificatie (publiek/intern/vertrouwelijk/persoonsgebonden); AVG-maatregelen; onveranderlijk auditlog voor gevoelige acties; back-ups en restore-test; secrets buiten de repo.
- **Gevolgen:** Bestaande beveiligingslaag (PR #4) wordt het platformfundament; nieuwe domeindata erft dezelfde controles.
