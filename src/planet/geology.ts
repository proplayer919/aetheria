import { hashSeed, pick, pickMany, randInt, randRange } from "../lib/prng";
import type { Geology, Mineral } from "../types";
import type { AlienLanguage } from "../xenology/AlienLanguage";

export function generatePlanetGeology(
  pSeed: number,
  planetType: string,
  metallicity: number,
  hasLiquid: boolean,
  lang: AlienLanguage | null,
): Geology {
  const crustRegimes =
    planetType === "Gas Giant" || planetType === "Ice Giant"
      ? ["Supercritical Metallic Hydrogen Core"]
      : ["Silicate-Basaltic Crust", "Carbonaceous-Carbide Lithosphere", "Ferro-Sulfurous Mantle", "Cryo-Silicate Shell"];
  const crustRegime = pick(crustRegimes, pSeed, 40);

  const tectonicStates = planetType.includes("Giant")
    ? ["Deep Convective Dynamo"]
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
  const activeRocks = hasLiquid ? rockTemplates : rockTemplates.slice(0, 2);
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

  const mineralCatalog: Array<Omit<Mineral, "vernacularName" | "mohsHardness" | "abundancePct" | "economicValue"> & { trait: string }> = [
    { formula: "Fe₂TiO₄", crystalSystem: "Cubic", luster: "Metallic", color: "#f97316", trait: "fire" },
    { formula: "Cu₃AsS₄", crystalSystem: "Orthorhombic", luster: "Sub-Metallic", color: "#10b981", trait: "toxic" },
    { formula: "LiAlSi₂O₆", crystalSystem: "Monoclinic", luster: "Vitreous", color: "#ec4899", trait: "bright" },
    { formula: "ZrSiO₄", crystalSystem: "Tetragonal", luster: "Adamantine", color: "#38bdf8", trait: "star" },
    { formula: "Be₃Al₂Si₆O₁₈", crystalSystem: "Hexagonal", luster: "Vitreous", color: "#a855f7", trait: "sky" },
    { formula: "MoS₂", crystalSystem: "Hexagonal", luster: "Metallic", color: "#94a3b8", trait: "deep" },
    { formula: "MnCO₃", crystalSystem: "Trigonal", luster: "Pearly", color: "#fb7185", trait: "blood" },
  ];

  const numMinerals = Math.min(6, Math.max(3, Math.round(3 + metallicity * 2.2)));
  const chosen = pickMany(mineralCatalog, numMinerals, pSeed, 450);

  const minerals: Mineral[] = chosen.map((m, idx) => {
    const mSeed = hashSeed(pSeed, 460 + idx);
    const vernacular = lang
      ? lang.compound(m.trait, `mineral-${m.formula}`, mSeed)
      : `${m.formula.replace(/[₀-₉]/g, "")}-ite`;
    return {
      vernacularName: vernacular,
      formula: m.formula,
      crystalSystem: m.crystalSystem,
      luster: m.luster,
      color: m.color,
      mohsHardness: +randRange(mSeed, 1, 2.5, 9.2).toFixed(1),
      abundancePct: +randRange(mSeed, 2, 0.4, 14.5).toFixed(1),
      economicValue: randInt(mSeed, 3, 45, 98),
    };
  });

  return { crustRegime, tectonics, rocks, minerals };
}
