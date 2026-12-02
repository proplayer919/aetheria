import { describe, expect, it } from "vitest";
import { generateGalaxyDetail } from "../../galaxy/generateGalaxy";
import { getUniverseSector } from "../../universe/sectors";

describe("generated habitation", () => {
  it("limits settlements to selected, non-giant worlds and marks only settled systems inhabited", () => {
    const meta = getUniverseSector(0, 0, 42077).galaxies[0];
    if (!meta) throw new Error("expected a generated galaxy");
    const galaxy = generateGalaxyDetail(meta);
    const inhabitedSystems = galaxy.systems.filter((system) => system.cultureId !== null);
    const uninhabitedSystems = galaxy.systems.filter((system) => system.cultureId === null);

    expect(inhabitedSystems.length).toBeGreaterThan(0);
    expect(uninhabitedSystems.length).toBeGreaterThan(0);
    expect(inhabitedSystems.every((system) =>
      system.planets.some((planet) => !planet.isBelt && planet.cartography.settlements.length > 0),
    )).toBe(true);
    expect(uninhabitedSystems.every((system) =>
      system.planets.every((planet) => planet.isBelt || planet.cartography.settlements.length === 0),
    )).toBe(true);

    const settledPlanets = galaxy.systems.flatMap((system) =>
      system.planets.filter((planet) => !planet.isBelt && planet.cartography.settlements.length > 0),
    );
    expect(settledPlanets.length).toBeLessThan(
      galaxy.systems.flatMap((system) => system.planets).filter((planet) => !planet.isBelt).length,
    );
    expect(settledPlanets.every((planet) => !planet.type.includes("Giant"))).toBe(true);
  });
});
