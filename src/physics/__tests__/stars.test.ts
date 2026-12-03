import { describe, expect, it } from "vitest";
import {
  effectiveTemperatureK,
  habitableZoneAu,
  massLuminosity,
  massRadius,
  meanMultiplicity,
  multiplicityProbabilities,
  sampleInitialMass,
  sampleStar,
  sampleStarAppearance,
  snowLineAu,
} from "../stars";

const close = (actual: number, expected: number, tolerance = 0.02) =>
  expect(Math.abs(actual - expected) / Math.max(1e-9, Math.abs(expected))).toBeLessThan(tolerance);

describe("stellar physics", () => {
  it("reproduces the solar luminosity and radius", () => {
    close(massLuminosity(1), 1);
    close(massRadius(1), 1);
    close(effectiveTemperatureK(1, 1), 5772, 0.01);
  });

  it("uses the Stefan-Boltzmann identity for every sampled star", () => {
    for (let seed = 1; seed <= 40; seed++) {
      const star = sampleStar(seed, 1, 4);
      const derived = effectiveTemperatureK(star.lumSolar, star.radiusSolar);
      close(star.tempK, derived, 0.01);
    }
  });

  it("keeps lightweight catalog appearances identical to resolved stars", () => {
    for (const seed of [1, 17, 42077, 918273]) {
      const resolved = sampleStar(seed, 0.8, 6.4);
      expect(sampleStarAppearance(seed, 0.8, 6.4)).toEqual({
        massSolar: resolved.massSolar,
        color: resolved.color,
        luminosityClass: resolved.luminosityClass,
      });
    }
  });

  it("samples a finite positive initial mass", () => {
    for (let seed = 1; seed <= 200; seed++) {
      const mass = sampleInitialMass(seed);
      expect(mass).toBeGreaterThanOrEqual(0.08);
      expect(mass).toBeLessThanOrEqual(150);
    }
  });

  it("keeps multiplicity probabilities exact", () => {
    for (const mean of [1.2, 1.35, 1.6]) {
      const p = multiplicityProbabilities(mean);
      expect(p.single + p.binary + p.triple).toBeCloseTo(1, 10);
      expect(p.single + 2 * p.binary + 3 * p.triple).toBeCloseTo(mean, 10);
      expect(p.single).toBeGreaterThanOrEqual(0);
      expect(p.binary).toBeGreaterThanOrEqual(0);
      expect(p.triple).toBeGreaterThanOrEqual(0);
    }
    expect(meanMultiplicity({ morphology: "Spiral", ageGyr: 2, metallicity: 1 })).toBeGreaterThan(1);
    expect(meanMultiplicity({ morphology: "Elliptical", ageGyr: 11, metallicity: 1 })).toBeLessThan(1.8);
  });

  it("orders the habitable zone inside the snow line", () => {
    const [inner, outer] = habitableZoneAu(1);
    expect(inner).toBeGreaterThan(0.7);
    expect(outer).toBeGreaterThan(inner);
    expect(snowLineAu(1)).toBeGreaterThan(outer);
  });
});
