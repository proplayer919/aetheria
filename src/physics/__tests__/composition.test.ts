import { describe, expect, it } from "vitest";
import { MINERAL_SPECIES, mineralsForPlanet } from "../geology";
import { predatorBiomassLimit } from "../biology";
import { agnClass, schwarzschildRadiusKm } from "../compact";
import { centralBlackHoleMassSolar, galaxyDensityAt } from "../galaxy";

describe("composition physics", () => {
  it("uses real mineral formulas and hardness ranges", () => {
    expect(MINERAL_SPECIES.length).toBeGreaterThanOrEqual(12);
    expect(MINERAL_SPECIES.every((m) => m.formula.length > 0 && m.mohsMin <= m.mohsMax)).toBe(true);
    for (const mineral of mineralsForPlanet({ seed: 7, metallicity: 1, planetType: "Terrestrial" })) {
      expect(mineral.mohsHardness).toBeGreaterThanOrEqual(mineral.species.mohsMin);
      expect(mineral.mohsHardness).toBeLessThanOrEqual(mineral.species.mohsMax);
    }
  });

  it("limits predator biomass to the trophic range", () => {
    expect(predatorBiomassLimit(1000)).toBeCloseTo(200, 6);
  });

  it("scales black hole radius with mass", () => {
    expect(schwarzschildRadiusKm(1)).toBeCloseTo(2.95, 1);
    expect(schwarzschildRadiusKm(10)).toBeGreaterThan(schwarzschildRadiusKm(1));
  });

  it("labels an edge-on jet as a blazar or radio galaxy only when accreting", () => {
    expect(agnClass({ eddingtonRatio: 0, jetPowerW: 0, viewingAngleDeg: 90 })).toBe("quiet");
    expect(["blazar", "radio-galaxy", "quasar"]).toContain(
      agnClass({ eddingtonRatio: 0.5, jetPowerW: 1e38, viewingAngleDeg: 5 }),
    );
  });

  it("produces a positive galaxy density and a named region", () => {
    const galaxy = { morphology: "Spiral", armCount: 4, tilt: 0.6, worldRadius: 620 };
    expect(galaxyDensityAt(galaxy, 100, 20)).toBeGreaterThan(0);
    expect(typeof galaxyDensityAt(galaxy, 0, 0)).toBe("number");
    expect(centralBlackHoleMassSolar({ starCountBillions: 100, morphology: "Spiral", ageGyr: 8 })).toBeGreaterThan(1e6);
  });
});
