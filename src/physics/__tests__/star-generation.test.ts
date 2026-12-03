import { describe, expect, it } from "vitest";
import { generateStarSystem, sampleSystemAgeGyr } from "../../galaxy/generateStarSystem";
import { effectiveTemperatureK } from "../stars";

describe("star generation", () => {
  it("derives temperature from luminosity and radius", () => {
    const system = generateStarSystem(3, 12345, 10, 20, "Spiral Arm 1", 1.0, null);
    for (const star of system.stars) {
      if (star.tempK !== undefined) {
        const derived = effectiveTemperatureK(star.lumSolar, star.radiusSolar);
        expect(Math.abs(star.tempK - derived) / derived).toBeLessThan(0.01);
      } else {
        expect(star.objectClass).toBe("stellar-black-hole");
        expect(star.lumSolar).toBe(0);
      }
      expect(star.initialMassSolar).toBeGreaterThan(0);
      expect(star.luminosityClass).toBeTruthy();
    }
  });

  it("samples young disk systems without destabilizing forced homeworld hosts", () => {
    const diskAges = Array.from({ length: 500 }, (_, seed) =>
      sampleSystemAgeGyr(seed + 1, "Spiral Arm 1"),
    );
    expect(diskAges.some((age) => age < 0.1)).toBe(true);
    expect(Math.min(...diskAges)).toBeGreaterThanOrEqual(0.000001);
    expect(sampleSystemAgeGyr(1, "Galactic Bulge")).toBeGreaterThanOrEqual(8.5);

    const youngSeed = Array.from({ length: 500 }, (_, seed) => seed + 1)
      .find((seed) => sampleSystemAgeGyr(seed, "Spiral Arm 1") < 0.01);
    expect(youngSeed).toBeDefined();
    const youngSystem = generateStarSystem(2, youngSeed!, 10, 20, "Spiral Arm 1", 1, null);
    expect(youngSystem.planets.every((planet) =>
      planet.isBelt || planet.ageGyr <= youngSystem.ageGyr,
    )).toBe(true);
    expect(youngSystem.planets.every((planet) =>
      planet.isBelt || (!planet.hasBiosphere && planet.cartography.settlements.length === 0),
    )).toBe(true);

    const home = generateStarSystem(1, 12345, 10, 20, "Spiral Arm 1", 1, null, true);
    expect(home.ageGyr).toBeGreaterThanOrEqual(0.5);
    expect(home.ageGyr).toBeLessThanOrEqual(8);
    expect(home.stars[0].objectClass).toBe("main-sequence");
    expect(home.stars[0].initialMassSolar).toBe(1);
    expect(home.habitableLum).toBeGreaterThan(0);
    expect(home.planets.some((planet) =>
      planet.hasBiosphere &&
      planet.orbitAu >= home.habZoneAu[0] &&
      planet.orbitAu <= home.habZoneAu[1],
    )).toBe(true);
  });
});
