import { hashSeed, randFloat, randRange } from "../lib/prng";

export interface MineralSpecies {
  name: string;
  formula: string;
  crystalSystem: string;
  luster: string;
  color: string;
  mohsMin: number;
  mohsMax: number;
  baseValue: number;
  metallicityWeight: number;
}

// Mineralogical properties from Mindat / Dana's New Mineralogy.
export const MINERAL_SPECIES: readonly MineralSpecies[] = [
  { name: "Ulvöspinel", formula: "Fe₂TiO₄", crystalSystem: "Cubic", luster: "Metallic", color: "#4a4e5a", mohsMin: 5.5, mohsMax: 6.0, baseValue: 55, metallicityWeight: 1.2 },
  { name: "Enargite", formula: "Cu₃AsS₄", crystalSystem: "Orthorhombic", luster: "Metallic", color: "#525266", mohsMin: 3.0, mohsMax: 3.5, baseValue: 62, metallicityWeight: 1.3 },
  { name: "Spodumene", formula: "LiAlSi₂O₆", crystalSystem: "Monoclinic", luster: "Vitreous", color: "#c9b3d6", mohsMin: 6.5, mohsMax: 7.0, baseValue: 72, metallicityWeight: 1.0 },
  { name: "Zircon", formula: "ZrSiO₄", crystalSystem: "Tetragonal", luster: "Adamantine", color: "#b5653d", mohsMin: 7.5, mohsMax: 7.5, baseValue: 68, metallicityWeight: 1.1 },
  { name: "Beryl", formula: "Be₃Al₂Si₆O₁₈", crystalSystem: "Hexagonal", luster: "Vitreous", color: "#4aa68a", mohsMin: 7.5, mohsMax: 8.0, baseValue: 88, metallicityWeight: 0.9 },
  { name: "Molybdenite", formula: "MoS₂", crystalSystem: "Hexagonal", luster: "Metallic", color: "#6d7480", mohsMin: 1.0, mohsMax: 1.5, baseValue: 58, metallicityWeight: 1.2 },
  { name: "Rhodochrosite", formula: "MnCO₃", crystalSystem: "Trigonal", luster: "Vitreous", color: "#d65a72", mohsMin: 3.5, mohsMax: 4.0, baseValue: 64, metallicityWeight: 1.0 },
  { name: "Hematite", formula: "Fe₂O₃", crystalSystem: "Trigonal", luster: "Metallic", color: "#7a3b3b", mohsMin: 5.0, mohsMax: 6.5, baseValue: 32, metallicityWeight: 1.1 },
  { name: "Magnetite", formula: "Fe₃O₄", crystalSystem: "Cubic", luster: "Metallic", color: "#34373e", mohsMin: 5.5, mohsMax: 6.5, baseValue: 38, metallicityWeight: 1.2 },
  { name: "Quartz", formula: "SiO₂", crystalSystem: "Trigonal", luster: "Vitreous", color: "#e6e8ef", mohsMin: 7.0, mohsMax: 7.0, baseValue: 22, metallicityWeight: 0.8 },
  { name: "Calcite", formula: "CaCO₃", crystalSystem: "Trigonal", luster: "Vitreous", color: "#f0ead6", mohsMin: 3.0, mohsMax: 3.0, baseValue: 18, metallicityWeight: 0.8 },
  { name: "Galena", formula: "PbS", crystalSystem: "Cubic", luster: "Metallic", color: "#7f8794", mohsMin: 2.5, mohsMax: 2.5, baseValue: 44, metallicityWeight: 1.3 },
  { name: "Sphalerite", formula: "ZnS", crystalSystem: "Cubic", luster: "Resinous", color: "#a46f3c", mohsMin: 3.5, mohsMax: 4.0, baseValue: 42, metallicityWeight: 1.2 },
  { name: "Chalcopyrite", formula: "CuFeS₂", crystalSystem: "Tetragonal", luster: "Metallic", color: "#c9a83e", mohsMin: 3.5, mohsMax: 4.0, baseValue: 46, metallicityWeight: 1.2 },
  { name: "Apatite", formula: "Ca₅(PO₄)₃(F,Cl,OH)", crystalSystem: "Hexagonal", luster: "Vitreous", color: "#4d9c92", mohsMin: 5.0, mohsMax: 5.0, baseValue: 34, metallicityWeight: 0.9 },
  { name: "Gypsum", formula: "CaSO₄·2H₂O", crystalSystem: "Monoclinic", luster: "Pearly", color: "#eceae0", mohsMin: 2.0, mohsMax: 2.0, baseValue: 15, metallicityWeight: 0.7 },
  { name: "Halite", formula: "NaCl", crystalSystem: "Cubic", luster: "Vitreous", color: "#dde6ef", mohsMin: 2.5, mohsMax: 2.5, baseValue: 14, metallicityWeight: 0.7 },
  { name: "Corundum", formula: "Al₂O₃", crystalSystem: "Trigonal", luster: "Adamantine", color: "#b8445c", mohsMin: 9.0, mohsMax: 9.0, baseValue: 85, metallicityWeight: 1.0 },
  { name: "Diamond", formula: "C", crystalSystem: "Cubic", luster: "Adamantine", color: "#cde8f6", mohsMin: 10.0, mohsMax: 10.0, baseValue: 98, metallicityWeight: 0.9 },
  { name: "Graphite", formula: "C", crystalSystem: "Hexagonal", luster: "Sub-Metallic", color: "#3d4048", mohsMin: 1.0, mohsMax: 2.0, baseValue: 26, metallicityWeight: 0.8 },
];

/**
 * Selects and scores mineral assemblages for a planet based on seed, stellar metallicity, and planet type.
 */
export function mineralsForPlanet(input: {
  seed: number;
  metallicity: number;
  planetType: string;
}): Array<{
  species: MineralSpecies;
  abundancePct: number;
  economicValue: number;
  mohsHardness: number;
}> {
  const count = 4 + (Math.abs(hashSeed(input.seed, 11)) % 3); // 4-6 minerals
  const scored = MINERAL_SPECIES.map((species, idx) => {
    const typeBias =
      input.planetType.includes("Ice") && (species.name === "Halite" || species.name === "Gypsum" || species.name === "Calcite")
        ? 1.5
        : input.planetType.includes("Volcanic") && (species.name === "Ulvöspinel" || species.name === "Magnetite" || species.name === "Chalcopyrite")
          ? 1.5
          : 1.0;
    const score = randFloat(hashSeed(input.seed, 100 + idx), 1) * (0.6 + 0.4 * input.metallicity * species.metallicityWeight) * typeBias;
    return { species, score, idx };
  });

  scored.sort((a, b) => b.score - a.score);
  const chosen = scored.slice(0, count);
  const rawWeights = chosen.map((c, i) => randRange(hashSeed(input.seed, 200 + i), 1, 8, 35) * (0.7 + 0.3 * c.species.metallicityWeight));
  const totalWeight = rawWeights.reduce((acc, w) => acc + w, 0);

  return chosen.map((c, i) => {
    const s = hashSeed(input.seed, 300 + i);
    const mohsHardness =
      c.species.mohsMin === c.species.mohsMax
        ? c.species.mohsMin
        : Number(randRange(s, 1, c.species.mohsMin, c.species.mohsMax).toFixed(1));
    const abundancePct = Number(((rawWeights[i] / totalWeight) * 100).toFixed(1));
    const economicValue = Math.round(c.species.baseValue * (0.85 + 0.25 * input.metallicity));
    return {
      species: c.species,
      abundancePct,
      economicValue,
      mohsHardness,
    };
  });
}
