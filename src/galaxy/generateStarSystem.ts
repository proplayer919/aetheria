import { hashSeed, pick, randFloat, randInt, randRange } from "../lib/prng";
import { generatePlanet } from "../planet/generatePlanet";
import {
  habitableLuminosity,
  habitableZoneAu,
  meanMultiplicity,
  multiplicityProbabilities,
  sampleStar,
  snowLineAu,
} from "../physics/stars";
import type { Culture, Star, StarSystem } from "../types";

export function generateStarSystem(
  sysId: number,
  sSeed: number,
  x: number,
  y: number,
  region: string,
  metallicity: number,
  culture: Culture | null,
  forceHomeworld = false,
): StarSystem {
  const lang = culture ? culture.language : null;
  const systemAgeGyr = sampleSystemAgeGyr(sSeed, region, forceHomeworld);
  const multProbs = multiplicityProbabilities(
    meanMultiplicity({
      morphology: region === "Spheroid Halo" ? "Elliptical" : "Spiral",
      ageGyr: systemAgeGyr,
      metallicity,
    }),
  );
  const multRoll = randFloat(sSeed, 10);
  const starCount = multRoll < multProbs.single ? 1 : multRoll < multProbs.single + multProbs.binary ? 2 : 3;
  const stars: Star[] = [];
  let totalLum = 0;
  let totalMass = 0;

  for (let i = 0; i < starCount; i++) {
    const stSeed = hashSeed(sSeed, 20 + i);
    const sampled = sampleStar(stSeed, metallicity, systemAgeGyr, forceHomeworld && i === 0 ? 1 : undefined);
    const mass = +sampled.massSolar.toFixed(3);
    const lum = sampled.lumSolar === 0 ? 0 : +sampled.lumSolar.toPrecision(6);
    const radiusSolar = +sampled.radiusSolar.toPrecision(8);

    stars.push({
      index: i,
      ...(sampled.spectral !== undefined ? { spectral: sampled.spectral } : {}),
      ...(sampled.tempK !== undefined ? { tempK: Math.round(sampled.tempK) } : {}),
      color: sampled.color,
      massSolar: mass,
      lumSolar: lum,
      radiusSolar,
      orbitRadiusPx: i === 0 ? (starCount > 1 ? 11 : 0) : i === 1 ? 20 : 38,
      orbitSpeed: i === 0 ? 0.8 : i === 1 ? 0.8 : 0.35,
      phase: randRange(stSeed, 3, 0, Math.PI * 2),
      objectClass: sampled.objectClass,
      initialMassSolar: sampled.massSolar,
      metallicity,
      luminosityClass: sampled.luminosityClass,
      surfaceGravity: +sampled.surfaceGravity.toFixed(2),
      evolutionStage: sampled.evolutionStage,
      ...(sampled.remnantAgeMyr !== undefined ? { remnantAgeMyr: +sampled.remnantAgeMyr.toFixed(3) } : {}),
      ...(sampled.radiusKm !== undefined ? { radiusKm: +sampled.radiusKm.toPrecision(6) } : {}),
      ...(sampled.spinHz !== undefined ? { spinHz: +sampled.spinHz.toPrecision(6) } : {}),
      ...(sampled.magneticFieldG !== undefined ? { magneticFieldG: +sampled.magneticFieldG.toPrecision(6) } : {}),
    });
    totalLum += lum;
    totalMass += mass;
  }

  const primaryStar = stars.find((star) =>
    star.objectClass === "main-sequence" && star.evolutionStage === "main-sequence",
  ) ?? stars[0];
  const totalLuminosity = totalLum === 0 ? 0 : +totalLum.toPrecision(6);
  const habitableLum = +habitableLuminosity(stars).toPrecision(6);

  const sysName = lang
    ? lang.compound("star", pick(["bright", "ancient", "sacred", "deep", "sky"], sSeed, 12), 12)
    : `SYS-${(sSeed % 89999) + 10000}`;

  const frostLineAu = +snowLineAu(habitableLum).toFixed(2);
  const [rawHabMin, rawHabMax] = habitableZoneAu(habitableLum);
  const habMinAu = +rawHabMin.toFixed(2);
  const habMaxAu = +rawHabMax.toFixed(2);

  const planetCount = forceHomeworld ? randInt(sSeed, 13, 5, 8) : randInt(sSeed, 13, 3, 8);
  const planets = [];
  let currentAu = Math.max(0.18, 0.32 * Math.sqrt(Math.max(0.1, habitableLum)));
  let hasPlacedHomeworld = false;

  for (let pIdx = 0; pIdx < planetCount; pIdx++) {
    const pSeed = hashSeed(sSeed, 100 + pIdx);
    if (pIdx > 0) {
      currentAu *= randRange(pSeed, 1, 1.42, 1.88);
    }

    if (forceHomeworld && !hasPlacedHomeworld && (currentAu >= habMinAu * 0.85 || pIdx === 2)) {
      currentAu = +((habMinAu + habMaxAu) * 0.5).toFixed(2);
      hasPlacedHomeworld = true;
    }

    const isBelt = !forceHomeworld && pIdx > 1 && randFloat(pSeed, 2) < 0.14;
    const planet = generatePlanet(
      pIdx,
      pSeed,
      +currentAu.toFixed(2),
      frostLineAu,
      habMinAu,
      habMaxAu,
      totalMass,
      habitableLum,
      primaryStar,
      systemAgeGyr,
      metallicity,
      culture,
      isBelt,
      forceHomeworld && currentAu >= habMinAu && currentAu <= habMaxAu && pIdx <= 3,
    );
    planets.push(planet);
  }

  const inhabited = planets.some((planet) =>
    !planet.isBelt && planet.cartography.settlements.length > 0,
  );
  return {
    id: sysId,
    seed: sSeed,
    name: sysName,
    x,
    y,
    region,
    ageGyr: systemAgeGyr,
    metallicity: +metallicity.toFixed(2),
    cultureId: inhabited && culture ? culture.id : null,
    raceId: inhabited && culture ? culture.raceId : null,
    stars,
    totalMass: +totalMass.toFixed(3),
    totalLum: totalLuminosity,
    habitableLum,
    frostLineAu,
    habZoneAu: [habMinAu, habMaxAu],
    planets,
  };
}

/**
 * Ages are a procedural mix, not a fitted Galactic star-formation history.
 * Disk-like regions deliberately include young systems so short-lived remnant
 * phases can appear; ages are stored to 1 kyr precision in Gyr.
 */
export function sampleSystemAgeGyr(seed: number, region: string, forceHomeworld = false): number {
  const ageSeed = hashSeed(seed, 700);
  if (forceHomeworld) return +randRange(ageSeed, 11, 0.5, 8).toFixed(6);
  if (region === "Galactic Bulge" || region === "Spheroid Halo") {
    return +randRange(ageSeed, 11, 8.5, 12.6).toFixed(6);
  }
  if (randFloat(ageSeed, 12) < 0.12) {
    const logAge = randRange(ageSeed, 13, -6, -1);
    return +Math.pow(10, logAge).toFixed(6);
  }
  return +randRange(ageSeed, 14, 0.1, 9.2).toFixed(6);
}
