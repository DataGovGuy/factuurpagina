import { describe, expect, it } from "vitest";
import { activeModules } from "./modules";
import {
  administrationItems,
  cockpitItems,
  companyItems,
  isActiveRoute,
  isAdministrationRoute,
  moduleItems,
} from "./navigation";

describe("navigatie", () => {
  it("verwijst alleen naar routes van actieve modules", () => {
    const routes = new Set(activeModules().flatMap((module) => module.routes));
    const items = [...cockpitItems, ...companyItems, ...moduleItems, ...administrationItems];
    expect(items.filter((item) => !routes.has(item.href))).toEqual([]);
  });

  it("maakt de cockpit alleen actief op de startpagina", () => {
    expect(isActiveRoute("/", "/")).toBe(true);
    expect(isActiveRoute("/", "/facturen")).toBe(false);
  });

  it("maakt een route actief op onderliggende pagina's, niet op gelijkende namen", () => {
    expect(isActiveRoute("/facturen", "/facturen/nieuw")).toBe(true);
    expect(isActiveRoute("/uren", "/urenoverzicht")).toBe(false);
  });

  it("herkent welke routes onder Administratie vallen", () => {
    expect(isAdministrationRoute("/facturen/abc")).toBe(true);
    expect(isAdministrationRoute("/instellingen")).toBe(true);
    expect(isAdministrationRoute("/strategie")).toBe(false);
    expect(isAdministrationRoute("/")).toBe(false);
  });
});
