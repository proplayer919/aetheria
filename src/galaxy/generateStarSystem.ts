import { hashSeed, pick, randFloat, randInt, randRange } from "../lib/prng";
import { generatePlanet } from "../planet/generatePlanet";
import { habitableZoneAu, meanMultiplicity, multiplicityProbabilities, sampleStar, snowLineAu } from "../physics/stars";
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
  const systemAgeGyr = +(region === "Galactic Bulge" ? randRange(sSeed, 11, 8.5, 12.6) : randRange(sSeed, 11, 1.4, 9.2)).toFixed(2);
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
    const lum = +sampled.lumSolar.toFixed(5);
    const radiusSolar = +sampled.radiusSolar.toFixed(3);

    stars.push({
      index: i,
      spectral: sampled.spectral,
      tempK: Math.round(sampled.tempK),
      color: sampled.color,
      massSolar: mass,
      lumSolar: lum,
      radiusSolar,
      orbitRadiusPx: i === 0 ? (starCount > 1 ? 11 : 0) : i === 1 ? 20 : 38,
      orbitSpeed: i === 0 ? 0.8 : i === 1 ? 0.8 : 0.35,
      phase: randRange(stSeed, 3, 0, Math.PI * 2),
      objectClass: "main-sequence",
      initialMassSolar: sampled.massSolar,
      metallicity,
      luminosityClass: sampled.luminosityClass,
      surfaceGravity: +sampled.surfaceGravity.toFixed(2),
      evolutionStage: systemAgeGyr > 8 ? "mature" : "main-sequence",
    });
    totalLum += lum;
    totalMass += mass;
  }

  const primaryStar = stars[0];

  const sysName = lang
    ? lang.compound("star", pick(["bright", "ancient", "sacred", "deep", "sky"], sSeed, 12), 12)
    : `SYS-${(sSeed % 89999) + 10000}`;

  const roundedLum = +totalLum.toFixed(5);
  const frostLineAu = +snowLineAu(roundedLum).toFixed(2);
  const [rawHabMin, rawHabMax] = habitableZoneAu(roundedLum);
  const habMinAu = +rawHabMin.toFixed(2);
  const habMaxAu = +rawHabMax.toFixed(2);

  const planetCount = forceHomeworld ? randInt(sSeed, 13, 5, 8) : randInt(sSeed, 13, 3, 8);
  const planets = [];
  let currentAu = Math.max(0.18, 0.32 * Math.sqrt(Math.max(0.1, totalLum)));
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
      totalLum,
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
    totalLum: roundedLum,
    frostLineAu,
    habZoneAu: [habMinAu, habMaxAu],
    planets,
  };
}
