import { hashSeed, pick, randFloat, randInt, randRange } from "../lib/prng";
import { escapeVelocityKms, retainsGas } from "../physics/atmospheres";
import { keplerPeriodYears } from "../physics/orbits";
import { equilibriumTemperatureK, massRadiusEarth } from "../physics/planets";
import type { Culture, Planet, Star } from "../types";
import type { AlienLanguage } from "../xenology/AlienLanguage";
import { generatePlanetCartography } from "./cartography";
import { generatePlanetEcology } from "./ecology";
import { generatePlanetGeology } from "./geology";

const PLANET_NAME_ONSETS = [
  "A", "Bel", "Ca", "Dae", "Eri", "Fal", "Gor", "Iri", "Kel", "Lor",
  "Ma", "Nor", "Oru", "Pra", "Qe", "Rav", "Sel", "Tor", "Uva", "Vel",
  "Wen", "Xan", "Yor", "Zel",
];
const PLANET_NAME_VOWELS = ["a", "e", "i", "o", "u", "ae", "ia", "ou"];
const PLANET_NAME_CODAS = ["", "n", "r", "s", "th", "m", "l", "x", "d"];

function unclaimedPlanetName(seed: number): string {
  const syllableCount = randInt(seed, 31, 2, 3);
  const name = Array.from({ length: syllableCount }, (_, index) => {
    const syllableSeed = hashSeed(seed, 32 + index);
    return (
      pick(PLANET_NAME_ONSETS, syllableSeed, 1) +
      pick(PLANET_NAME_VOWELS, syllableSeed, 2) +
      pick(PLANET_NAME_CODAS, syllableSeed, 3)
    );
  }).join("");
  return name.charAt(0).toUpperCase() + name.slice(1);
}

function shouldBeInhabited(
  pSeed: number,
  type: string,
  isCradleHomeworld: boolean,
  inHabZone: boolean,
  hasLiquid: boolean,
  hasBiosphere: boolean,
  gravityG: number,
  surfaceTempK: number,
  atmoPressureAtm: number,
): boolean {
  if (type.includes("Giant") || type === "Asteroid Belt") return false;
  if (isCradleHomeworld) return true;

  let likelihood = hasBiosphere ? 0.48 : hasLiquid ? 0.24 : inHabZone ? 0.12 : 0.025;
  if (gravityG < 0.3 || gravityG > 2.2) likelihood *= 0.35;
  if (surfaceTempK < 190 || surfaceTempK > 360) likelihood *= 0.35;
  if (atmoPressureAtm < 0.08 || atmoPressureAtm > 8) likelihood *= 0.35;
  return randFloat(pSeed, 70) < likelihood;
}

export function generatePlanet(
  pId: number,
  pSeed: number,
  orbitAu: number,
  frostLineAu: number,
  habMinAu: number,
  habMaxAu: number,
  starMass: number,
  starLum: number,
  primaryStar: Star,
  systemAgeGyr: number,
  metallicity: number,
  culture: Culture | null,
  isBelt: boolean,
  isCradleHomeworld: boolean,
): Planet {
  const lang: AlienLanguage | null = culture ? culture.language : null;
  const inHabZone = orbitAu >= habMinAu && orbitAu <= habMaxAu;
  const beyondFrost = orbitAu > frostLineAu;

  const pName = lang
    ? lang.compound(
        isBelt ? "dust" : inHabZone ? "life" : beyondFrost ? "ice" : "stone",
        pick(["world", "moon", "core", "deep", "bright", "great"], pSeed, 3),
        30 + pId,
      )
    : unclaimedPlanetName(pSeed);

  const orbitalPeriodYears = +keplerPeriodYears(orbitAu, starMass).toFixed(2);
  const phase = randRange(pSeed, isBelt ? 4 : 20, 0, Math.PI * 2);

  if (isBelt) {
    return {
      id: pId,
      seed: pSeed,
      name: lang ? `${pName} Belt` : `Belt-${pId + 1}`,
      type: "Asteroid Belt",
      isBelt: true,
      orbitAu,
      orbitalPeriodYears,
      phase,
      color: "#94a3b8",
      hasBiosphere: false,
    };
  }

  let type = "Terrestrial";
  let massEarth = 1.0;
  let radiusEarth = 1.0;
  let color = "#d97706";
  let secondaryColor = "#78350f";
  let hasLiquid = false;
  let hasBiosphere = false;

  if (isCradleHomeworld) {
    type = "Continental Cradle";
    massEarth = randRange(pSeed, 5, 0.82, 1.38);
    radiusEarth = massRadiusEarth(massEarth, type);
    color = "#2563eb";
    secondaryColor = "#16a34a";
    hasLiquid = true;
    hasBiosphere = true;
  } else if (beyondFrost) {
    const giantRoll = randFloat(pSeed, 5);
    if (giantRoll < 0.48) {
      type = "Gas Giant";
      massEarth = randRange(pSeed, 6, 45, 380);
      radiusEarth = massRadiusEarth(massEarth, type);
      color = pick(["#d97706", "#eab308", "#c2410c", "#fbbf24"], pSeed, 8);
      secondaryColor = "#fef3c7";
    } else if (giantRoll < 0.82) {
      type = "Ice Giant";
      massEarth = randRange(pSeed, 6, 11, 26);
      radiusEarth = massRadiusEarth(massEarth, type);
      color = pick(["#06b6d4", "#3b82f6", "#6366f1"], pSeed, 8);
      secondaryColor = "#cffafe";
    } else {
      type = "Cryo-Dwarf";
      massEarth = randRange(pSeed, 6, 0.02, 0.25);
      radiusEarth = massRadiusEarth(massEarth, type);
      color = "#cbd5e1";
      secondaryColor = "#64748b";
      hasBiosphere = randFloat(pSeed, 9) < 0.22;
    }
  } else if (inHabZone) {
    const habRoll = randFloat(pSeed, 5);
    if (habRoll < 0.44) {
      type = "Temperate Terran";
      massEarth = randRange(pSeed, 6, 0.65, 2.2);
      radiusEarth = massRadiusEarth(massEarth, type);
      color = "#0284c7";
      secondaryColor = "#15803d";
      hasLiquid = true;
      hasBiosphere = true;
    } else if (habRoll < 0.74) {
      type = "Pelagic Ocean World";
      massEarth = randRange(pSeed, 6, 1.1, 3.8);
      radiusEarth = massRadiusEarth(massEarth, type);
      color = "#0369a1";
      secondaryColor = "#38bdf8";
      hasLiquid = true;
      hasBiosphere = true;
    } else {
      type = "Arid Steppe World";
      massEarth = randRange(pSeed, 6, 0.45, 1.5);
      radiusEarth = massRadiusEarth(massEarth, type);
      color = "#b45309";
      secondaryColor = "#65a30d";
      hasLiquid = randFloat(pSeed, 9) > 0.35;
      hasBiosphere = randFloat(pSeed, 10) > 0.25;
    }
  } else {
    if (orbitAu < habMinAu * 0.45) {
      type = "Volcanic Scoria";
      massEarth = randRange(pSeed, 6, 0.2, 1.8);
      radiusEarth = massRadiusEarth(massEarth, type);
      color = "#451a03";
      secondaryColor = "#ef4444";
    } else {
      type = randFloat(pSeed, 5) > 0.5 ? "Super-Earth Silicate" : "Barren Iron-Rock";
      massEarth = randRange(pSeed, 6, 0.3, 4.5);
      radiusEarth = massRadiusEarth(massEarth, type);
      color = "#78716c";
      secondaryColor = "#a8a29e";
    }
  }

  const roundedMass = +massEarth.toFixed(3);
  const roundedRadius = +radiusEarth.toFixed(3);
  const gravityG = +(roundedMass / Math.max(0.02, roundedRadius * roundedRadius)).toFixed(3);
  const bondAlbedo =
    type === "Gas Giant"
      ? 0.34
      : type === "Ice Giant"
        ? 0.3
        : type === "Cryo-Dwarf"
          ? 0.55
          : type === "Pelagic Ocean World"
            ? 0.25
            : type === "Volcanic Scoria"
              ? 0.12
              : 0.3;
  const eqTempK = Math.round(equilibriumTemperatureK(starLum, orbitAu, bondAlbedo));
  const formationDelayGyr = randRange(pSeed, 11, 0, Math.min(0.01, systemAgeGyr));
  const planetAgeGyr = +Math.max(0, systemAgeGyr - formationDelayGyr).toFixed(6);
  if (planetAgeGyr < 0.4 && !isCradleHomeworld) hasBiosphere = false;
  const surfaceTempK = hasBiosphere ? Math.max(255, Math.min(325, eqTempK + 22)) : eqTempK + (type.includes("Giant") ? 35 : 8);

  let makeup: Array<{ label: string; pct: number; color: string }> = [];
  if (type === "Gas Giant") {
    makeup = [
      { label: "H / He Envelope", pct: 84, color: "#f59e0b" },
      { label: "Metallic Hydrogen", pct: 12, color: "#fbbf24" },
      { label: "Rock-Ice Core", pct: 4, color: "#78716c" },
    ];
  } else if (type === "Ice Giant") {
    makeup = [
      { label: "Water-Ammonia Mantle", pct: 68, color: "#06b6d4" },
      { label: "H / He Atmosphere", pct: 20, color: "#60a5fa" },
      { label: "Silicate-Iron Core", pct: 12, color: "#64748b" },
    ];
  } else {
    const corePct = Math.round(randRange(pSeed, 12, 22, 44) * Math.min(1.25, metallicity));
    const hydroPct = hasLiquid ? randInt(pSeed, 13, 4, 18) : randInt(pSeed, 13, 0, 3);
    const mantlePct = Math.max(20, 100 - corePct - hydroPct);
    makeup = [
      { label: "Fe-Ni Metallic Core", pct: corePct, color: "#f97316" },
      { label: "Silicate-Olivine Mantle", pct: mantlePct, color: "#a855f7" },
      { label: "Crust & Hydrosphere", pct: hydroPct, color: "#38bdf8" },
    ];
  }

  const vEscKms = escapeVelocityKms(roundedMass, roundedRadius);
  const normalizeAtmosphere = (raw: Array<{ gas: string; amu: number; pct: number }>) => {
    const retained = raw.filter((g) => retainsGas(eqTempK, g.amu, vEscKms, planetAgeGyr));
    if (retained.length === 0) return [{ gas: "Trace Exosphere", pct: 100 }];
    const total = retained.reduce((sum, g) => sum + g.pct, 0);
    return retained.map((g) => ({ gas: g.gas, pct: +((g.pct / total) * 100).toFixed(1) }));
  };

  let atmoPressureAtm = 0;
  let atmosphere: Array<{ gas: string; pct: number }> = [];
  if (type === "Gas Giant" || type === "Ice Giant") {
    atmoPressureAtm = 1000;
    atmosphere = normalizeAtmosphere([
      { gas: "H₂", amu: 2, pct: 81 },
      { gas: "He", amu: 4, pct: 17 },
      { gas: "CH₄", amu: 16, pct: 2 },
    ]);
  } else if (hasBiosphere) {
    atmoPressureAtm = +randRange(pSeed, 14, 0.65, 2.4).toFixed(2);
    const o2 = randInt(pSeed, 15, 16, 29);
    const co2 = randInt(pSeed, 16, 1, 6);
    const ar = randInt(pSeed, 17, 1, 4);
    const n2 = Math.max(10, 100 - o2 - co2 - ar);
    atmosphere = normalizeAtmosphere([
      { gas: "N₂", amu: 28, pct: n2 },
      { gas: "O₂", amu: 32, pct: o2 },
      { gas: "CO₂", amu: 44, pct: co2 },
      { gas: "Ar", amu: 40, pct: ar },
    ]);
  } else if (roundedMass > 0.45 && orbitAu > 0.25) {
    const candidate = normalizeAtmosphere([
      { gas: "CO₂", amu: 44, pct: 88 },
      { gas: "N₂", amu: 28, pct: 9 },
      { gas: "SO₂", amu: 64, pct: 3 },
    ]);
    const isTrace = candidate.length === 1 && candidate[0].gas === "Trace Exosphere";
    atmoPressureAtm = isTrace ? 0.0 : +randRange(pSeed, 14, 0.04, 14.0).toFixed(2);
    atmosphere = candidate;
  } else {
    atmoPressureAtm = 0.0;
    atmosphere = [{ gas: "Trace Exosphere", pct: 100 }];
  }

  const hasRings = (type === "Gas Giant" || type === "Ice Giant") && randFloat(pSeed, 18) > 0.42;
  const maxMoons = type.includes("Giant") ? 6 : massEarth > 0.6 ? 2 : 1;
  const moonCount = randInt(pSeed, 19, 0, maxMoons);
  const moons = [];
  for (let m = 0; m < moonCount; m++) {
    const mSeed = hashSeed(pSeed, 900 + m);
    const mName = lang
      ? lang.compound("moon", pick(["small", "ice", "stone", "bright", "deep"], mSeed, 1), 90 + m)
      : `${pName}-${["I", "II", "III", "IV", "V", "VI"][m]}`;
    moons.push({
      id: m,
      name: mName,
      radiusKm: randInt(mSeed, 2, 180, 2650),
      speed: randRange(mSeed, 3, 1.2, 3.2) * (m % 2 === 0 ? 1 : -1),
      phase: randRange(mSeed, 4, 0, Math.PI * 2),
      color: pick(["#cbd5e1", "#94a3b8", "#fde047", "#bae6fd"], mSeed, 5),
      orbitalPeriodDays: +randRange(mSeed, 6, 0.6, 45).toFixed(2),
      tidallyLocked: randFloat(mSeed, 7) > 0.22,
      geology: generatePlanetGeology(mSeed, "Moon", metallicity, false, lang),
    });
  }

  const geology = generatePlanetGeology(pSeed, type, metallicity, hasLiquid, lang);

  const degradation = culture
    ? Math.min(0.95, +(culture.industrialLevel * culture.ethos.degradationMult * (isCradleHomeworld ? 1.12 : 0.85)).toFixed(2))
    : 0.0;

  const ecology = generatePlanetEcology(pSeed, hasBiosphere, primaryStar, gravityG, geology.minerals, lang, degradation);
  const inhabited = (planetAgeGyr >= 0.4 || isCradleHomeworld) && shouldBeInhabited(
    pSeed,
    type,
    isCradleHomeworld,
    inHabZone,
    hasLiquid,
    hasBiosphere,
    gravityG,
    surfaceTempK,
    atmoPressureAtm,
  );

  const cartography = generatePlanetCartography(
    pSeed,
    type,
    hasLiquid,
    hasBiosphere,
    inhabited,
    primaryStar,
    geology,
    ecology,
    culture,
    degradation,
    lang,
  );

  return {
    id: pId,
    seed: pSeed,
    name: pName,
    type,
    isBelt: false,
    isCradleHomeworld,
    orbitAu,
    orbitalPeriodYears,
    phase,
    massEarth: roundedMass,
    radiusEarth: roundedRadius,
    radiusKm: Math.round(roundedRadius * 6371),
    gravityG,
    surfaceTempK,
    ageGyr: planetAgeGyr,
    color,
    secondaryColor,
    hasLiquid,
    hasBiosphere,
    hasRings,
    moons,
    makeup,
    atmoPressureAtm,
    atmosphere,
    geology,
    ecology,
    degradation,
    cartography,
    primaryStar,
  };
}
