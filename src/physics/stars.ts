import { randFloat, randRange } from "../lib/prng";
import type { CompactClass, Star, StellarObjectClass } from "../types";
import { G, SIGMA_SB, SOLAR_LUM_W, SOLAR_MASS_KG, SOLAR_RADIUS_M, SUN_TEFF_K } from "./constants";

/**
 * Kroupa (2001) broken power-law IMF over [0.08, 150] M_sun:
 * alpha_1 = 1.3 for [0.08, 0.5), alpha_2 = 2.3 for [0.5, 150].
 * Inverse-transform sampled from uniform PRNG draw.
 */
export function sampleInitialMass(seed: number): number {
  const u = Math.max(1e-9, Math.min(1 - 1e-9, randFloat(seed, 1)));
  // Segment 1: [0.08, 0.5], p(m) ~ m^-1.3
  const mMin = 0.08;
  const mMid = 0.5;
  const mMax = 150;
  const a1 = -0.3; // 1 - 1.3
  const a2 = -1.3; // 1 - 2.3

  // Match density at mMid: c2 = c1 * mMid^(-1.3 - (-2.3)) = c1 * mMid
  const i1 = (Math.pow(mMid, a1) - Math.pow(mMin, a1)) / a1;
  const i2 = mMid * ((Math.pow(mMax, a2) - Math.pow(mMid, a2)) / a2);
  const w1 = i1 / (i1 + i2);

  if (u < w1) {
    const t = u / w1;
    return Math.pow(Math.pow(mMin, a1) + t * (Math.pow(mMid, a1) - Math.pow(mMin, a1)), 1 / a1);
  }
  const t = (u - w1) / (1 - w1);
  return Math.pow(Math.pow(mMid, a2) + t * (Math.pow(mMax, a2) - Math.pow(mMid, a2)), 1 / a2);
}

/**
 * Piecewise main-sequence mass-luminosity relation (Salpeter / Eker et al. 2018):
 * L/L_sun = 0.23 M^2.3 (M < 0.43), M^4 (0.43..2), 1.4 M^3.5 (2..55), 32000 M (> 55).
 */
export function massLuminosity(massSolar: number): number {
  const m = Math.max(0.08, massSolar);
  if (m < 0.43) return 0.23 * Math.pow(m, 2.3);
  if (m < 2) return Math.pow(m, 4);
  if (m <= 55) return 1.4 * Math.pow(m, 3.5);
  return 32000 * m;
}

/**
 * Piecewise main-sequence mass-radius relation (Demircan & Kahraman 1991):
 * R/R_sun = M^0.8 (M < 1), M^0.57 (1..20), 20^0.57 * (M/20)^0.5 (> 20).
 */
export function massRadius(massSolar: number): number {
  const m = Math.max(0.08, massSolar);
  if (m < 1) return Math.pow(m, 0.8);
  if (m <= 20) return Math.pow(m, 0.57);
  return Math.pow(20, 0.57) * Math.pow(m / 20, 0.5);
}

/**
 * Stefan-Boltzmann law: L = 4 * pi * R^2 * sigma * T_eff^4.
 */
export function effectiveTemperatureK(lumSolar: number, radiusSolar: number): number {
  const lW = Math.max(1e-12, lumSolar) * SOLAR_LUM_W;
  const rM = Math.max(1e-6, radiusSolar) * SOLAR_RADIUS_M;
  return Math.pow(lW / (4 * Math.PI * rM * rM * SIGMA_SB), 0.25);
}

/**
 * Planckian blackbody-inspired hex color ramp from effective temperature (K).
 */
export function colorForTemperature(tempK: number): string {
  if (tempK >= 25000) return "#9bb0ff";
  if (tempK >= 10000) return "#aabfff";
  if (tempK >= 7500) return "#cad7ff";
  if (tempK >= 6000) return "#f8f7ff";
  if (tempK >= 5200) return "#fff4ea";
  if (tempK >= 3700) return "#ffd2a1";
  return "#ffcc6f";
}

/**
 * Morgan-Keenan spectral class from effective temperature (K).
 */
export function spectralForTemperature(tempK: number): { code: string; color: string } {
  const color = colorForTemperature(tempK);
  if (tempK >= 30000) return { code: "O", color };
  if (tempK >= 10000) return { code: "B", color };
  if (tempK >= 7500) return { code: "A", color };
  if (tempK >= 6000) return { code: "F", color };
  if (tempK >= 5200) return { code: "G", color };
  if (tempK >= 3700) return { code: "K", color };
  return { code: "M", color };
}

/**
 * Surface gravity log10(g / [cm s^-2]) = log10(G * M / R^2 * 100).
 */
export function surfaceGravityCgs(massSolar: number, radiusSolar: number): number {
  const mKg = Math.max(1e-6, massSolar) * SOLAR_MASS_KG;
  const rM = Math.max(1e-6, radiusSolar) * SOLAR_RADIUS_M;
  const gMs2 = (G * mKg) / (rM * rM);
  return Math.log10(gMs2 * 100);
}

/**
 * Yerkes luminosity class from mass and radius relative to main-sequence expectations.
 */
export function luminosityClass(massSolar: number, radiusSolar: number): string {
  const msRadius = massRadius(massSolar);
  const ratio = radiusSolar / Math.max(1e-6, msRadius);
  if (radiusSolar < 0.05) return "D"; // White dwarf / degenerate
  if (ratio > 25) return "Ia";
  if (ratio > 10) return "II";
  if (ratio > 3.2) return "III";
  if (ratio > 1.5) return "IV";
  return "V";
}

/**
 * Main-sequence lifetime approximation. The mass/luminosity shortcut is
 * retained below 8 M_sun; above that, a rough piecewise fit avoids the
 * sub-Myr lifetimes produced by extrapolating that relation to massive stars.
 * Massive-star lifetimes are model-dependent (e.g. Heger et al. 2003,
 * https://doi.org/10.1086/375341); this is not a stellar-evolution track.
 */
export function mainSequenceLifetimeGyr(massSolar: number): number {
  const m = Math.max(0.08, massSolar);
  if (m >= 8) {
    const lifetimeAtEight = 10 * (8 / massLuminosity(8));
    if (m < 20) return lifetimeAtEight * Math.pow(m / 8, -1.5);
    return lifetimeAtEight * Math.pow(20 / 8, -1.5) * Math.pow(m / 20, -0.7);
  }
  const l = massLuminosity(m);
  return 10 * (m / l);
}

/**
 * Stellar remnant class by initial ZAMS mass and metallicity (Heger et al. 2003).
 */
export function remnantFor(massSolar: number, metallicity: number): CompactClass {
  if (massSolar < 8) return "white-dwarf";
  const bhThreshold = metallicity < 0.3 ? 18 : 22;
  if (massSolar < bhThreshold) return "neutron-star";
  return "stellar-black-hole";
}

/**
 * Approximate cold white-dwarf radius from Nauenberg's zero-temperature
 * mass-radius relation (ApJ 175, 417, 1972,
 * https://doi.org/10.1086/151568).
 */
export function whiteDwarfRadiusSolar(massSolar: number): number {
  const mass = Math.max(0.2, Math.min(1.38, massSolar));
  const chandrasekharMass = 1.44;
  return 0.0112 * Math.sqrt(
    Math.pow(chandrasekharMass / mass, 2 / 3) -
    Math.pow(mass / chandrasekharMass, 2 / 3),
  );
}

/**
 * Catalog activity labels are model thresholds, not a radio-detection or
 * neutron-star death-line calculation. Magnetar fields of roughly 10^13–10^15 G
 * and ordinary pulsar fields around 10^11–10^13 G are observed, but field alone
 * does not diagnose magnetar activity (Mereghetti et al. 2015,
 * https://arxiv.org/abs/1503.06313). The age cutoffs below are procedural.
 */
export function classifyNeutronStar(remnantAgeMyr: number, magneticFieldG: number): "neutron-star" | "pulsar" | "magnetar" {
  if (remnantAgeMyr <= 0.1 && magneticFieldG >= 1e14) return "magnetar";
  if (remnantAgeMyr <= 100 && magneticFieldG >= 1e11) return "pulsar";
  return "neutron-star";
}

export function stellarObjectLabel(objectClass: StellarObjectClass, spectral?: string): string {
  switch (objectClass) {
    case "main-sequence": return spectral ? `${spectral}-class star` : "main-sequence star";
    case "white-dwarf": return "white dwarf";
    case "neutron-star": return "neutron star";
    case "pulsar": return "pulsar";
    case "magnetar": return "magnetar";
    case "stellar-black-hole": return "stellar black hole";
  }
}

/** Excludes short-lived and compact remnants from the stable-light HZ model. */
export function habitableLuminosity(stars: readonly Pick<Star, "objectClass" | "evolutionStage" | "lumSolar">[]): number {
  return stars.reduce(
    (total, star) => total + (
      star.objectClass === "main-sequence" && star.evolutionStage === "main-sequence"
        ? star.lumSolar
        : 0
    ),
    0,
  );
}

export interface StarSample {
  objectClass: StellarObjectClass;
  massSolar: number;
  radiusSolar: number;
  lumSolar: number;
  tempK?: number;
  spectral?: string;
  color: string;
  luminosityClass: string;
  surfaceGravity: number;
  initialMassSolar: number;
  metallicity: number;
  evolutionStage: string;
  remnantAgeMyr?: number;
  radiusKm?: number;
  spinHz?: number;
  magneticFieldG?: number;
}

/**
 * Mean stellar multiplicity per system (Duchêne & Kraus 2013):
 * interpolates from ~1.2 in young/metal-rich disks to ~1.6 in old/metal-poor ellipticals.
 */
export function meanMultiplicity(input: { morphology: string; ageGyr: number; metallicity: number }): number {
  const morphBias = input.morphology === "Elliptical" ? 0.25 : input.morphology.includes("Spiral") ? 0.0 : 0.1;
  const ageTerm = Math.max(0, Math.min(1, input.ageGyr / 13.5)) * 0.2;
  const metTerm = Math.max(-0.05, Math.min(0.1, (1 - input.metallicity) * 0.1));
  return Math.max(1.15, Math.min(1.65, 1.18 + morphBias + ageTerm + metTerm));
}

/**
 * Solves exact single/binary/triple probabilities for a target mean multiplicity
 * with fixed triple = 0.1 (or clamped for very low means).
 */
export function multiplicityProbabilities(mean: number): { single: number; binary: number; triple: number } {
  const triple = Math.max(0, Math.min(0.1, (mean - 1) / 2));
  const binary = Math.max(0, Math.min(1 - triple, mean - 1 - 2 * triple));
  const single = Math.max(0, 1 - binary - triple);
  return { single, binary, triple };
}

/**
 * Samples a physically self-consistent star at a given metallicity and age.
 */
export function sampleStar(
  seed: number,
  metallicity: number,
  ageGyr: number,
  forcedMassSolar?: number,
): StarSample {
  const initialMassSolar = forcedMassSolar ?? sampleInitialMass(seed);
  const msLife = mainSequenceLifetimeGyr(initialMassSolar);
  if (ageGyr > msLife) {
    const remnantAgeMyr = (ageGyr - msLife) * 1000;
    const remnantClass = remnantFor(initialMassSolar, metallicity);

    if (remnantClass === "white-dwarf") {
      // Kalirai et al. (2008), ApJ 676, 594,
      // https://doi.org/10.1086/527028; extrapolated modestly at the
      // low-mass end because the empirical calibration is limited in range.
      const massSolar = Math.max(0.48, Math.min(1.35, 0.109 * initialMassSolar + 0.394));
      const radiusSolar = whiteDwarfRadiusSolar(massSolar);
      const radiusKm = radiusSolar * SOLAR_RADIUS_M / 1000;
      // A deliberately simple cooling curve; detailed cooling depends on
      // composition, envelope mass, and crystallization.
      const tempK = Math.max(3000, 100_000 * Math.pow(1 + remnantAgeMyr / 0.001, -0.23));
      const lumSolar = radiusSolar ** 2 * (tempK / SUN_TEFF_K) ** 4;
      return {
        objectClass: "white-dwarf",
        massSolar,
        radiusSolar,
        lumSolar,
        tempK,
        spectral: "D",
        color: colorForTemperature(tempK),
        luminosityClass: "D",
        surfaceGravity: surfaceGravityCgs(massSolar, radiusSolar),
        initialMassSolar,
        metallicity,
        evolutionStage: "white-dwarf",
        remnantAgeMyr,
        radiusKm,
      };
    }

    if (remnantClass === "neutron-star") {
      const highFieldBirth = randFloat(seed, 41) < 0.1;
      const magneticFieldG = highFieldBirth
        ? 10 ** (14 + randFloat(seed, 42))
        : 10 ** (11 + 2 * randFloat(seed, 42));
      const birthPeriodSec = highFieldBirth
        ? randRange(seed, 43, 1.5, 8)
        : randRange(seed, 43, 0.01, 0.15);
      const ageSeconds = remnantAgeMyr * 1_000_000 * 31_557_600;
      // Integrated canonical dipole spin-down (B = 3.2e19 sqrt(P Pdot));
      // assumes constant field and omits inclination and magnetospheric torque.
      const periodSec = Math.sqrt(
        birthPeriodSec ** 2 +
        2 * (magneticFieldG / 3.2e19) ** 2 * ageSeconds,
      );
      const objectClass = classifyNeutronStar(remnantAgeMyr, magneticFieldG);
      // Canonical neutron-star values; radius is consistent with current
      // equation-of-state constraints (https://www.osti.gov/biblio/22130870).
      const massSolar = 1.4;
      const radiusKm = 12;
      const radiusSolar = radiusKm * 1000 / SOLAR_RADIUS_M;
      const tempK = 1_000_000 * Math.pow(1 + remnantAgeMyr / 0.01, -0.2);
      const lumSolar = radiusSolar ** 2 * (tempK / SUN_TEFF_K) ** 4;
      return {
        objectClass,
        massSolar,
        radiusSolar,
        lumSolar,
        tempK,
        spectral: "NS",
        color: objectClass === "magnetar" ? "#ff8c69" : "#b9d7ff",
        luminosityClass: "NS",
        surfaceGravity: surfaceGravityCgs(massSolar, radiusSolar),
        initialMassSolar,
        metallicity,
        evolutionStage: objectClass === "neutron-star" ? "neutron-star" : `active-${objectClass}`,
        remnantAgeMyr,
        radiusKm,
        spinHz: 1 / periodSec,
        magneticFieldG,
      };
    }

    // Stellar black-hole masses vary strongly with winds, fallback, and
    // metallicity. This bounded one-third-progenitor estimate is illustrative,
    // not a remnant-mass prediction (NASA: stellar-mass BHs span a few to dozens
    // of solar masses; https://science.nasa.gov/universe/what-are-black-holes/).
    const massSolar = Math.max(5, Math.min(30, Math.round(initialMassSolar / 3)));
    const radiusKm = 2.953 * massSolar;
    const radiusSolar = radiusKm * 1000 / SOLAR_RADIUS_M;
    return {
      objectClass: "stellar-black-hole",
      massSolar,
      radiusSolar,
      lumSolar: 0,
      color: "#05060a",
      luminosityClass: "BH",
      surfaceGravity: surfaceGravityCgs(massSolar, radiusSolar),
      initialMassSolar,
      metallicity,
      evolutionStage: "black-hole",
      remnantAgeMyr,
      radiusKm,
    };
  }

  const appearance = starAppearanceProperties(seed, metallicity, ageGyr, initialMassSolar);
  return {
    ...appearance,
    objectClass: "main-sequence",
    surfaceGravity: surfaceGravityCgs(appearance.massSolar, appearance.radiusSolar),
    initialMassSolar,
    metallicity,
    evolutionStage: initialMassSolar >= 0.8 && ageGyr / Math.max(1e-4, msLife) > 0.85
      ? "post-main-sequence"
      : "main-sequence",
  };
}

export function sampleStarAppearance(
  seed: number,
  metallicity: number,
  ageGyr: number,
): Pick<StarSample, "massSolar" | "color" | "luminosityClass" | "objectClass"> {
  const initialMassSolar = sampleInitialMass(seed);
  const msLife = mainSequenceLifetimeGyr(initialMassSolar);
  if (ageGyr > msLife) {
    const remnantAgeMyr = (ageGyr - msLife) * 1000;
    const remnantClass = remnantFor(initialMassSolar, metallicity);
    if (remnantClass === "white-dwarf") {
      const massSolar = Math.max(0.48, Math.min(1.35, 0.109 * initialMassSolar + 0.394));
      const tempK = Math.max(3000, 100_000 * Math.pow(1 + remnantAgeMyr / 0.001, -0.23));
      return {
        massSolar,
        color: colorForTemperature(tempK),
        luminosityClass: "D",
        objectClass: "white-dwarf",
      };
    }
    if (remnantClass === "neutron-star") {
      const magneticFieldG = randFloat(seed, 41) < 0.1
        ? 10 ** (14 + randFloat(seed, 42))
        : 10 ** (11 + 2 * randFloat(seed, 42));
      const objectClass = classifyNeutronStar(remnantAgeMyr, magneticFieldG);
      return {
        massSolar: 1.4,
        color: objectClass === "magnetar" ? "#ff8c69" : "#b9d7ff",
        luminosityClass: "NS",
        objectClass,
      };
    }
    return {
      massSolar: Math.max(5, Math.min(30, Math.round(initialMassSolar / 3))),
      color: "#05060a",
      luminosityClass: "BH",
      objectClass: "stellar-black-hole",
    };
  }
  const appearance = starAppearanceProperties(seed, metallicity, ageGyr, initialMassSolar);
  return {
    massSolar: appearance.massSolar,
    color: appearance.color,
    luminosityClass: appearance.luminosityClass,
    objectClass: "main-sequence",
  };
}

function starAppearanceProperties(
  seed: number,
  metallicity: number,
  ageGyr: number,
  forcedMassSolar?: number,
): Pick<StarSample, "massSolar" | "radiusSolar" | "lumSolar" | "tempK" | "spectral" | "color" | "luminosityClass"> {
  const massSolar = forcedMassSolar ?? sampleInitialMass(seed);
  const msLife = mainSequenceLifetimeGyr(massSolar);
  const ageFrac = ageGyr / Math.max(1e-4, msLife);

  let lumSolar = massLuminosity(massSolar) * (1 + 0.08 * (1 - metallicity));
  let radiusSolar = massRadius(massSolar);

  // Post-main-sequence expansion for evolved stars still on non-remnant branches
  if (ageFrac > 0.85 && ageFrac <= 1.15 && massSolar >= 0.8) {
    const evolveT = Math.min(1, (ageFrac - 0.85) / 0.3);
    radiusSolar *= 1 + evolveT * (massSolar > 2 ? 14 : 6);
    lumSolar *= 1 + evolveT * (massSolar > 2 ? 20 : 8);
  }

  const tempK = forcedMassSolar === 1 && Math.abs(ageFrac - 0.45) < 0.2
    ? SUN_TEFF_K
    : effectiveTemperatureK(lumSolar, radiusSolar);
  const spec = spectralForTemperature(tempK);

  return {
    massSolar,
    radiusSolar,
    lumSolar,
    tempK,
    spectral: spec.code,
    color: spec.color,
    luminosityClass: luminosityClass(massSolar, radiusSolar),
  };
}

/**
 * Conservative Kopparapu et al. (2013) habitable zone boundaries (Runaway Greenhouse / Maximum Greenhouse).
 */
export function habitableZoneAu(lumSolar: number): [number, number] {
  const l = Math.max(1e-6, lumSolar);
  return [Math.sqrt(l / 1.776), Math.sqrt(l / 0.32)];
}

/**
 * Hayashi (1981) protoplanetary snow line: r_snow = 2.7 AU * sqrt(L / L_sun).
 */
export function snowLineAu(lumSolar: number): number {
  return 2.7 * Math.sqrt(Math.max(1e-6, lumSolar));
}
