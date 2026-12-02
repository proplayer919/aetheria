import { describe, expect, it } from "vitest";
import { generateStarSystem } from "../../galaxy/generateStarSystem";

describe("unclaimed planet names", () => {
  it("uses varied deterministic names instead of letter designators", () => {
    const system = generateStarSystem(0, 87134, 0, 0, "Outer Systems", 0.8, null);
    const repeated = generateStarSystem(0, 87134, 0, 0, "Outer Systems", 0.8, null);

    expect(system.planets.map((planet) => planet.name)).toEqual(
      repeated.planets.map((planet) => planet.name),
    );
    expect(system.planets.every((planet) => !/^Planet [A-Z]$/.test(planet.name))).toBe(true);
  });
});
