import { describe, expect, it } from "vitest";
import { getUniverseSector } from "../../universe/sectors";
import { meanMultiplicity } from "../../physics/stars";

describe("catalog count contract", () => {
  it("derives metallicity and a finite multiplicity-corrected total", () => {
    const galaxy = getUniverseSector(0, 0, 42077).galaxies[0];
    expect(galaxy.metallicity).toBeGreaterThanOrEqual(0.1);
    expect(galaxy.metallicity).toBeLessThanOrEqual(2.5);
    const mean = meanMultiplicity({
      morphology: galaxy.morphology,
      ageGyr: galaxy.ageGyr,
      metallicity: galaxy.metallicity,
    });
    const expected = Math.round((galaxy.starCountBillions * 1_000_000_000) / mean);
    expect(expected).toBeGreaterThan((galaxy.starCountBillions * 1_000_000_000) / 2);
    expect(Number.isSafeInteger(expected)).toBe(true);
  });
});
