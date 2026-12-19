import { describe, expect, it } from "vitest";
import { agendaHeading, buildTimeline } from "./cockpit";

describe("agendaHeading", () => {
  it("schrijft aantallen in goed Nederlands", () => {
    expect(agendaHeading(0, true)).toBe("Er wacht niets op jou");
    expect(agendaHeading(1, true)).toBe("Eén zaak wacht op jou");
    expect(agendaHeading(3, true)).toBe("Drie zaken wachten op jou");
    expect(agendaHeading(14, true)).toBe("14 zaken wachten op jou");
  });

  it("spreekt alleen-lezen-rollen niet aan op actie", () => {
    expect(agendaHeading(1, false)).toBe("Eén zaak vraagt aandacht");
  });
});

describe("buildTimeline", () => {
  const today = "2026-12-19";
  const goal = (targetDay: string) => ({ id: targetDay, title: "Doel", targetDay });

  it("zet verlopen doelen links en toekomstige doelen rechts van vandaag", () => {
    const { position, todayPosition } = buildTimeline([goal("2026-12-10"), goal("2027-06-30")], today);
    expect(position("2026-12-10")).toBeLessThan(todayPosition);
    expect(position("2027-06-30")).toBeGreaterThan(todayPosition);
    expect(position("2027-06-30")).toBeLessThanOrEqual(100);
  });

  it("laat een heel oud of heel ver doel binnen de tijdlijn vallen", () => {
    const { position, todayPosition, ticks } = buildTimeline([goal("2020-01-01"), goal("2035-01-01")], today);
    expect(position("2020-01-01")).toBe(0);
    expect(position("2035-01-01")).toBeLessThanOrEqual(100);
    expect(ticks.length).toBeLessThanOrEqual(3);
    expect(todayPosition).toBeGreaterThan(0);
  });

  it("werkt zonder doelen", () => {
    expect(buildTimeline([], today).todayPosition).toBeGreaterThan(0);
  });
});
