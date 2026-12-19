# ADR-0009: Organisatie als tenant

- **Status:** geaccepteerd (Fase 1, 19-12-2026)
- **Context:** Het doelarchitectuur-rapport vereist tenant-isolatie (`tenant_id` op alle domeindata), maar de bestaande app scopet alles op `userId`.
- **Besluit:** De `Organization` is de tenant. Alle domeinmodellen (Client, Invoice, InvoiceItem via Invoice, Expense, TimeEntry, UserProfile, InvoiceCounter) krijgen een `organizationId`. Data-toegang scopet voortaan op de organisatie van de actieve membership, niet meer op `userId`.
- **Gevolgen:** Één gebruiker met één organisatie merkt niets van de wijziging; meerdere gebruikers in één organisatie delen voortaan data volgens hun rol. Bestaande `userId`-kolommen blijven bestaan als audit-/eigenaarsinformatie maar sturen niet meer de toegang.
