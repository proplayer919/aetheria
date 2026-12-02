import { hashSeed, pick, randFloat, randInt, randRange } from "../lib/prng";
import { generatePlanet } from "../planet/generatePlanet";
import type { Culture, Star, StarSystem } from "../types";
import { SPECTRAL_CLASSES, pickSpectralClass } from "./catalog";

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
  const multRoll = randFloat(sSeed, 10);
  const starCount = multRoll < 0.56 ? 1 : multRoll < 0.89 ? 2 : 3;
  const stars: Star[] = [];
  let totalLum = 0;
  let totalMass = 0;

  for (let i = 0; i < starCount; i++) {
    const stSeed = hashSeed(sSeed, 20 + i);
    const spec = forceHomeworld && i === 0 ? SPECTRAL_CLASSES[4] : pickSpectralClass(stSeed);
    const mass = +randRange(stSeed, 2, spec.massMin, spec.massMax).toFixed(2);
    const lum = +Math.pow(mass, 3.3).toFixed(3);
    const radiusSolar = +Math.pow(mass, 0.78).toFixed(2);

    stars.push({
      index: i,
      spectral: spec.code,
      tempK: spec.temp,
      color: spec.color,
      massSolar: mass,
      lumSolar: lum,
      radiusSolar,
      orbitRadiusPx: i === 0 ? (starCount > 1 ? 11 : 0) : i === 1 ? 20 : 38,
      orbitSpeed: i === 0 ? 0.8 : i === 1 ? 0.8 : 0.35,
      phase: randRange(stSeed, 3, 0, Math.PI * 2),
    });
    totalLum += lum;
    totalMass += mass;
  }

  const primaryStar = stars[0];

  const systemAgeGyr = +(region === "Galactic Bulge" ? randRange(sSeed, 11, 8.5, 12.6) : randRange(sSeed, 11, 1.4, 9.2)).toFixed(2);

  const sysName = lang
    ? lang.compound("star", pick(["bright", "ancient", "sacred", "deep", "sky"], sSeed, 12), 12)
    : `SYS-${(sSeed % 89999) + 10000}`;

  const frostLineAu = +(4.85 * Math.sqrt(Math.max(0.08, totalLum))).toFixed(2);
  const habMinAu = +(0.78 * Math.sqrt(Math.max(0.08, totalLum))).toFixed(2);
  const habMaxAu = +(1.68 * Math.sqrt(Math.max(0.08, totalLum))).toFixed(2);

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
    totalMass: +totalMass.toFixed(2),
    totalLum: +totalLum.toFixed(2),
    frostLineAu,
    habZoneAu: [habMinAu, habMaxAu],
    planets,
  };
}
