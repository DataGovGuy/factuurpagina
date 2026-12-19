/**
 * Moduleregister van het Diplobots-platform (ADR-0011).
 *
 * Dit register is de enige plek waar modules worden aangekondigd. Navigatie,
 * cockpit (fase 3) en documentatie lezen eruit. Een nieuwe module toevoegen is
 * een reviewbare code-wijziging; er is geen runtime-configuratie voor nodig.
 */

export type CxODomain = "CFO" | "CMO" | "COO" | "CHRO" | "CDO" | "CTO" | "PLATFORM";

export type ModuleStatus = "active" | "planned";

export type ModuleDefinition = {
  id: string;
  name: string;
  description: string;
  domain: CxODomain;
  status: ModuleStatus;
  /** Routes die bij deze module horen (voor navigatie en rechten). */
  routes: string[];
  /** Datamodellen die deze module eigenaar is. */
  dataModels: string[];
};

export const modules: ModuleDefinition[] = [
  {
    id: "cfo-facturatie",
    name: "Facturatie & administratie",
    description: "Facturen, offertes, klanten, uren en uitgaven met Nederlandse BTW-regels.",
    domain: "CFO",
    status: "active",
    routes: ["/", "/facturen", "/relaties", "/uren", "/uitgaven", "/instellingen"],
    dataModels: ["Invoice", "InvoiceItem", "Client", "TimeEntry", "Expense", "InvoiceCounter", "UserProfile"],
  },
  {
    id: "platform-organisatie",
    name: "Organisatie & leden",
    description: "Organisatieprofiel, leden en rollen (platformfundament).",
    domain: "PLATFORM",
    status: "active",
    routes: ["/organisatie", "/beveiliging"],
    dataModels: ["Organization", "Membership"],
  },
  {
    id: "ceo-cockpit",
    name: "CEO Cockpit",
    description: "Centrale cockpit met KPI's uit alle actieve modules.",
    domain: "PLATFORM",
    status: "active",
    routes: ["/cockpit"],
    dataModels: [],
  },
  {
    id: "bedrijfsdossier",
    name: "Bedrijfsdossier & documenten",
    description: "Bedrijfsgegevens, juridische entiteiten en documentbeheer.",
    domain: "PLATFORM",
    status: "active",
    routes: ["/dossier", "/documenten"],
    dataModels: ["LegalEntity", "Document"],
  },
  {
    id: "strategie",
    name: "Strategie & besluiten",
    description: "Strategie, doelstellingen en besluitregistratie met auditlog.",
    domain: "PLATFORM",
    status: "active",
    routes: ["/strategie"],
    dataModels: ["Objective", "Decision"],
  },
  {
    id: "ai-board",
    name: "AI Board of Directors",
    description: "Virtueel managementteam met controleerbare adviezen en bronvermelding.",
    domain: "CDO",
    status: "active",
    routes: ["/vergadering"],
    dataModels: ["Meeting", "Advice"],
  },
];

export function getModule(id: string) {
  return modules.find((module) => module.id === id);
}

export function activeModules() {
  return modules.filter((module) => module.status === "active");
}
