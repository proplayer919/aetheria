import { describe, expect, it } from "vitest";
import {
  effectiveTemperatureK,
  habitableLuminosity,
  habitableZoneAu,
  massLuminosity,
  massRadius,
  meanMultiplicity,
  multiplicityProbabilities,
  classifyNeutronStar,
  mainSequenceLifetimeGyr,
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

  it("keeps massive-star lifetimes in the few-million-year range", () => {
    expect(mainSequenceLifetimeGyr(20)).toBeGreaterThan(0.006);
    expect(mainSequenceLifetimeGyr(20)).toBeLessThan(0.015);
    expect(mainSequenceLifetimeGyr(150)).toBeGreaterThan(0.001);
    expect(mainSequenceLifetimeGyr(150)).toBeLessThan(0.005);
    expect(mainSequenceLifetimeGyr(150)).toBeLessThan(mainSequenceLifetimeGyr(20));
  });

  it("uses the Stefan-Boltzmann identity for every sampled star", () => {
    for (let seed = 1; seed <= 40; seed++) {
      const star = sampleStar(seed, 1, 4);
      if (star.tempK !== undefined) {
        const derived = effectiveTemperatureK(star.lumSolar, star.radiusSolar);
        close(star.tempK, derived, 0.01);
      }
    }
  });

  it("keeps lightweight catalog appearances identical to resolved stars", () => {
    for (const seed of [1, 17, 42077, 918273]) {
      const resolved = sampleStar(seed, 0.8, 6.4);
      expect(sampleStarAppearance(seed, 0.8, 6.4)).toEqual({
        massSolar: resolved.massSolar,
        color: resolved.color,
        luminosityClass: resolved.luminosityClass,
        objectClass: resolved.objectClass,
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

  it("evolves progenitors into all modeled compact-object states", () => {
    const whiteDwarfLife = mainSequenceLifetimeGyr(1);
    const whiteDwarf = sampleStar(1, 1, whiteDwarfLife + 1 / 1000, 1);
    expect(whiteDwarf.objectClass).toBe("white-dwarf");
    expect(whiteDwarf.massSolar).toBeGreaterThan(0.4);
    expect(whiteDwarf.radiusKm).toBeGreaterThan(3000);
    expect(whiteDwarf.radiusKm).toBeLessThan(20_000);

    const neutronStarLife = mainSequenceLifetimeGyr(12);
    const oldNeutronStar = sampleStar(1, 1, neutronStarLife + 101 / 1000, 12);
    expect(oldNeutronStar.objectClass).toBe("neutron-star");
    expect(oldNeutronStar.radiusKm).toBe(12);
    expect(oldNeutronStar.remnantAgeMyr).toBeCloseTo(101, 5);

    const pulsar = sampleStar(1, 1, neutronStarLife + 0.5 / 1000, 12);
    expect(pulsar.objectClass).toBe("pulsar");
    expect(pulsar.spinHz).toBeGreaterThan(0);
    expect(pulsar.magneticFieldG).toBeGreaterThanOrEqual(1e11);

    const magnetarSeed = Array.from({ length: 100 }, (_, seed) => seed + 1)
      .find((seed) => sampleStar(seed, 1, neutronStarLife + 0.02 / 1000, 12).objectClass === "magnetar");
    expect(magnetarSeed).toBeDefined();
    const magnetar = sampleStar(magnetarSeed!, 1, neutronStarLife + 0.02 / 1000, 12);
    expect(magnetar.magneticFieldG).toBeGreaterThanOrEqual(1e14);
    expect(magnetar.remnantAgeMyr).toBeLessThanOrEqual(0.1);

    const blackHoleLife = mainSequenceLifetimeGyr(25);
    const blackHole = sampleStar(1, 1, blackHoleLife + 1 / 1000, 25);
    expect(blackHole.objectClass).toBe("stellar-black-hole");
    expect(blackHole.radiusKm).toBeCloseTo(2.953 * blackHole.massSolar, 2);
    expect(blackHole.tempK).toBeUndefined();
  });

  it("requires both field and age for pulsar and magnetar labels", () => {
    expect(classifyNeutronStar(0.05, 1e14)).toBe("magnetar");
    expect(classifyNeutronStar(0.2, 1e14)).toBe("pulsar");
    expect(classifyNeutronStar(0.05, 1e12)).toBe("pulsar");
    expect(classifyNeutronStar(101, 1e13)).toBe("neutron-star");
    expect(classifyNeutronStar(0.05, 1e10)).toBe("neutron-star");
  });

  it("uses only stable main-sequence light for ordinary habitable-zone generation", () => {
    expect(habitableLuminosity([
      { objectClass: "main-sequence", evolutionStage: "main-sequence", lumSolar: 1 },
      { objectClass: "main-sequence", evolutionStage: "post-main-sequence", lumSolar: 20 },
      { objectClass: "magnetar", evolutionStage: "magnetar", lumSolar: 0.3 },
    ])).toBe(1);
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
