import { describe, expect, it } from "vitest";
import { generateStarSystem } from "../../galaxy/generateStarSystem";

describe("planet generation", () => {
  it("keeps gravity, atmospheres, minerals, and trophic limits consistent", () => {
    const system = generateStarSystem(9, 99123, 30, 40, "Spiral Arm 2", 0.9, null);
    for (const planet of system.planets) {
      if (planet.isBelt) continue;
      expect(Math.abs(planet.gravityG - planet.massEarth / planet.radiusEarth ** 2)).toBeLessThan(0.01);
      const total = planet.atmosphere.reduce((sum, gas) => sum + gas.pct, 0);
      expect(Math.abs(total - 100)).toBeLessThanOrEqual(1);
      for (const mineral of planet.geology.minerals) {
        expect(mineral.mohsHardness).toBeGreaterThanOrEqual(1);
        expect(mineral.mohsHardness).toBeLessThanOrEqual(10);
      }
      if (planet.ecology.hasBiosphere) {
        expect(planet.ecology.producers.length).toBeGreaterThan(0);
        expect(planet.ecology.prey.length).toBeGreaterThan(0);
        expect(planet.ecology.predators.length).toBeGreaterThan(0);
      }
    }
  });
});
