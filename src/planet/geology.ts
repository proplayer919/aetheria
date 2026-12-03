import { hashSeed, pick, randInt } from "../lib/prng";
import { mineralsForPlanet } from "../physics/geology";
import type { Geology, Mineral } from "../types";
import type { AlienLanguage } from "../xenology/AlienLanguage";

export function generatePlanetGeology(
  pSeed: number,
  planetType: string,
  metallicity: number,
  hasLiquid: boolean,
  lang: AlienLanguage | null,
): Geology {
  const fluidGiant = planetType.includes("Giant");
  const crustRegimes = fluidGiant
    ? ["No solid surface; fluid envelope over a deep interior"]
    : ["Silicate-Basaltic Crust", "Carbonaceous-Carbide Lithosphere", "Ferro-Sulfurous Mantle", "Cryo-Silicate Shell"];
  const crustRegime = pick(crustRegimes, pSeed, 40);

  const tectonicStates = fluidGiant
    ? ["Deep atmospheric convection"]
    : [
        "Active Subduction & Plate Tectonics",
        "Stagnant-Lid Plume Volcanism",
        "Tidally Flexed Faulting",
        "Geologically Quiescent",
      ];
  const tectonics = pick(tectonicStates, pSeed, 41);

  const rockTemplates = [
    { class: "Igneous", desc: "Coarse-grained plutonic batholiths & glassy basalt flows", concept: "fire" },
    { class: "Metamorphic", desc: "High-pressure foliated gneiss along tectonic suture zones", concept: "deep" },
    { class: "Sedimentary", desc: "Stratified evaporite & fluvial sandstone basins", concept: "water" },
  ];
  const activeRocks = fluidGiant ? [] : hasLiquid ? rockTemplates : rockTemplates.slice(0, 2);
  const rocks = activeRocks.map((rt, idx) => {
    const rSeed = hashSeed(pSeed, 410 + idx);
    const name = lang
      ? lang.compound("stone", `stratum-${rt.concept}`, rSeed)
      : `${rt.class} Strata-${idx + 1}`;
    return {
      name,
      class: rt.class,
      description: rt.desc,
      porosity: `${randInt(rSeed, 1, 2, 24)}%`,
    };
  });

  const drawnMinerals = fluidGiant
    ? []
    : mineralsForPlanet({
        seed: pSeed,
        metallicity,
        planetType,
      });

  const minerals: Mineral[] = drawnMinerals.map((entry, idx) => {
    const mSeed = hashSeed(pSeed, 460 + idx);
    const vernacular = lang
      ? lang.compound(entry.species.name.toLowerCase(), `mineral-${entry.species.formula}`, mSeed)
      : entry.species.name;
    return {
      vernacularName: vernacular,
      speciesName: entry.species.name,
      formula: entry.species.formula,
      crystalSystem: entry.species.crystalSystem,
      luster: entry.species.luster,
      color: entry.species.color,
      mohsHardness: entry.mohsHardness,
      abundancePct: entry.abundancePct,
      economicValue: entry.economicValue,
    };
  });

  return { crustRegime, tectonics, rocks, minerals };
}
