/**
 * Moduleregister van het Diploboard-platform (ADR-0011).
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
    routes: ["/administratie", "/facturen", "/relaties", "/uren", "/uitgaven", "/instellingen"],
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
    routes: ["/"],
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
  {
    id: "integraties",
    name: "Integraties",
    description: "Koppelingen met externe diensten zoals boekhoudpakketten en banken.",
    domain: "PLATFORM",
    status: "active",
    routes: ["/integraties"],
    dataModels: ["IntegrationConnection"],
  },
  {
    id: "cmo-marketing",
    name: "Marketing & sales",
    description: "Campagnes, pipeline en klantinzichten (CMO-domein).",
    domain: "CMO",
    status: "planned",
    routes: [],
    dataModels: [],
  },
  {
    id: "coo-operatie",
    name: "Operatie & processen",
    description: "Processen, capaciteit en operationele KPI's (COO-domein).",
    domain: "COO",
    status: "planned",
    routes: [],
    dataModels: [],
  },
  {
    id: "chro-people",
    name: "Mensen & organisatie",
    description: "Team, rollen en ontwikkeling (CHRO-domein).",
    domain: "CHRO",
    status: "planned",
    routes: [],
    dataModels: [],
  },
  {
    id: "cto-technologie",
    name: "Technologie & data",
    description: "Systemen, data en technische roadmap (CTO-domein).",
    domain: "CTO",
    status: "planned",
    routes: [],
    dataModels: [],
  },
];

export function getModule(id: string) {
  return modules.find((module) => module.id === id);
}

export function activeModules() {
  return modules.filter((module) => module.status === "active");
}
