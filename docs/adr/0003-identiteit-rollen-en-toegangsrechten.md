# ADR-0003: Identiteit, rollen en toegangsrechten

- **Status:** geaccepteerd (vastgelegd in doelarchitectuur 19-12-2026)
- **Context:** Meerdere gebruikers moeten veilig in dezelfde organisatie kunnen werken.
- **Besluit:** Model met User, Organization, LegalEntity, Membership, Role en Permission. Tenant eerst (organizationId op alle domeindata), RBAC vóór ABAC. Rollen: OWNER, ADMIN, FINANCE, VIEWER. Externe rollen (bijv. boekhouder) zijn expliciteit beperkt; platformbeheer is een aparte context.
- **Gevolgen:** Autorisatie wordt server-side afgedwongen per organisatie en rol; VIEWER is read-only.
