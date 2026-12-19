/**
 * Navigatiestructuur van de schil. De cockpit staat centraal; facturatie is een
 * module onder "Administratie". Elke route moet bij een actieve module in het
 * moduleregister horen (ADR-0011); lib/navigation.test.ts bewaakt dat.
 *
 * Client-safe: geen server-only imports.
 */

export type NavigationItem = {
  href: string;
  label: string;
  /** Kort label voor de onderbalk op de telefoon. */
  shortLabel?: string;
};

export const cockpitItems = [
  { href: "/", label: "Cockpit" },
  { href: "/strategie", label: "Strategie en besluiten", shortLabel: "Strategie" },
  { href: "/vergadering", label: "Managementvergadering", shortLabel: "Vergadering" },
] as const satisfies readonly NavigationItem[];

export const companyItems = [
  { href: "/dossier", label: "Dossier" },
  { href: "/documenten", label: "Documenten" },
  { href: "/organisatie", label: "Organisatie en team" },
] as const satisfies readonly NavigationItem[];

export const moduleItems = [
  { href: "/administratie", label: "Administratie" },
  { href: "/integraties", label: "Integraties" },
] as const satisfies readonly NavigationItem[];

export const administrationItems = [
  { href: "/administratie", label: "Overzicht" },
  { href: "/facturen", label: "Facturen" },
  { href: "/relaties", label: "Relaties" },
  { href: "/uren", label: "Uren" },
  { href: "/uitgaven", label: "Bonnen" },
  { href: "/instellingen", label: "Factuurgegevens" },
] as const satisfies readonly NavigationItem[];

export type NavigationHref =
  | (typeof cockpitItems)[number]["href"]
  | (typeof companyItems)[number]["href"]
  | (typeof moduleItems)[number]["href"];

/** Een route is actief op de pagina zelf en op onderliggende pagina's. */
export function isActiveRoute(href: string, pathname: string) {
  if (href === "/") return pathname === "/";
  return pathname === href || pathname.startsWith(`${href}/`);
}

export function isAdministrationRoute(pathname: string) {
  return administrationItems.some((item) => isActiveRoute(item.href, pathname));
}
