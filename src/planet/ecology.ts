import { pick } from "../lib/prng";
import { predatorBiomassLimit } from "../physics/biology";
import type { Ecology, Mineral, Star } from "../types";
import type { AlienLanguage } from "../xenology/AlienLanguage";

export function generatePlanetEcology(
  pSeed: number,
  hasBiosphere: boolean,
  primaryStar: Star | null,
  gravityG: number,
  minerals: Mineral[],
  lang: AlienLanguage | null,
  degradation: number,
): Ecology {
  const spectralClass = primaryStar?.spectral || "G";
  if (!hasBiosphere) {
    return {
      hasBiosphere: false,
      primaryBiome: "Abiotic / Sterile Lithosphere",
      floraColor: "#64748b",
      producers: [],
      prey: [],
      predators: [],
      status: "Abiotic",
      statusBadge: "bg-slate-800 text-slate-300 border-slate-700",
      producerPop: 0,
      prey1Pop: 0,
      prey2Pop: 0,
      pred1Pop: 0,
      pred2Pop: 0,
      events: ["No indigenous biosphere detected. Geological strata remain untouched by biological processes."],
    };
  }

  const pigmentMap: Record<string, { desc: string; hex: string }> = {
    O: { desc: "Reflective Silver-Blue UV-Shielded Canopy", hex: "#7dd3fc" },
    B: { desc: "Cyan-White High-Albedo Fronds", hex: "#38bdf8" },
    A: { desc: "Teal-Emerald Broadleaf Flora", hex: "#2dd4bf" },
    F: { desc: "Yellow-Green Chlorophyllic Forests", hex: "#4ade80" },
    G: { desc: "Emerald & Viridian Canopy", hex: "#16a34a" },
    K: { desc: "Amber-Crimson Carotenoid Woods", hex: "#ea580c" },
    M: { desc: "Near-Black Anthocyanin Photon-Trap Flora", hex: "#881337" },
  };
  const floraTrait = pigmentMap[spectralClass] || { desc: "Adaptive Chlorophyllic Flora", hex: "#16a34a" };

  const biomes = [
    "Bioluminescent Riparian Basin",
    "High-Altitude Spore-Taiga",
    "Tidal Mangrove Archipelago",
    "Geothermal Karst Savanna",
    "Sub-Canopy Mycelial Jungle",
  ];
  const primaryBiome = pick(biomes, pSeed, 600);

  const keyMineral = minerals[0] ? minerals[0].vernacularName : "silicate";
  const secondMineral = minerals[1] ? minerals[1].vernacularName : "ferrite";

  const producers = [
    {
      name: lang ? lang.compound("flora", "sky", 601) : "Canopy Photoautotroph",
      role: "Primary Canopy Producer",
      adaptation: floraTrait.desc,
    },
    {
      name: lang ? lang.compound("root", "water", 602) : "Riparian Chemo-Mat",
      role: "Aquatic Nutrient Fixer",
      adaptation: `Binds dissolved ${secondMineral} in coastal wetlands`,
    },
  ];

  const bodyMorph =
    gravityG > 1.25
      ? "Low-slung six-limbed armored grazer"
      : gravityG < 0.75
        ? "Membrane-winged arboreal glider"
        : "Long-limbed cursorial browser";

  const prey = [
    {
      name: lang ? lang.compound("beast", "shell", 610) : "Plated Grazer",
      bodyPlan: bodyMorph,
      defense: `Sequesters ${keyMineral} into interlocking dorsal scales`,
      diet: producers[0].name,
    },
    {
      name: lang ? lang.compound("creature", "water", 611) : "Filter Swimmer",
      bodyPlan: "Colonial amphibious shoaler",
      defense: "Bioluminescent confusion pulses & rapid burrowing",
      diet: producers[1].name,
    },
  ];

  const predators = [
    {
      name: lang ? lang.compound("predator", "blood", 620) : "Apex Crusher",
      style: "Solitary ambush apex predator",
      adaptation: `Hydraulic crushing mandibles evolved to crack ${keyMineral} armor`,
      preysOn: prey[0].name,
    },
    {
      name: lang ? lang.compound("hunter", "dark", 621) : "Pack Stalker",
      style: "Nocturnal coordinated pack hunter",
      adaptation: "Electro-sensory crest detecting muscle impulses in turbid water",
      preysOn: prey[1].name,
    },
  ];

  const d = degradation;
  const events: string[] = [];
  const producerPop = Math.max(8, Math.round(100 - d * 78));

  let prey1Pop = 100;
  if (d < 0.25) prey1Pop = Math.round(100 - d * 18);
  else if (d < 0.65) prey1Pop = Math.round(115 + (d - 0.25) * 120);
  else prey1Pop = Math.max(6, Math.round(163 - (d - 0.65) * 410));

  const prey2Pop = Math.max(8, Math.round(100 - d * 92));

  const pred1Pop = Math.min(
    Math.floor(predatorBiomassLimit(prey1Pop)),
    Math.max(0, Math.round((100 - d * 140) * 0.18)),
  );
  const pred2Pop = Math.min(
    Math.floor(predatorBiomassLimit(prey2Pop)),
    Math.max(0, Math.round((100 - d * 120) * 0.18)),
  );

  let status = "Pristine Equilibrium";
  let statusBadge = "bg-emerald-500/20 text-emerald-300 border-emerald-500/40";

  if (d >= 0.22) {
    events.push(
      `Open-pit extraction of ${keyMineral} leaches trace heavy metals into coastal watersheds (${producers[1].name} biomass at ${producerPop}%).`,
    );
  }
  if (d >= 0.42 && d < 0.72) {
    status = "Trophic Cascade (Herbivore Release)";
    statusBadge = "bg-amber-500/20 text-amber-300 border-amber-500/40";
    events.push(
      `Apex predator ${predators[0].name} declined to ${pred1Pop}%, triggering an unchecked population surge (${prey1Pop}%) in armored grazer ${prey[0].name}.`,
    );
  }
  if (d >= 0.72) {
    status = "Ecosystem Collapse";
    statusBadge = "bg-rose-500/20 text-rose-300 border-rose-500/40";
    events.push(
      `CRITICAL: ${predators[0].name} is functionally extinct. Overgrazing and acidification collapsed ${producers[0].name} canopy; ${primaryBiome} is eroding into alkali badlands.`,
    );
  }
  if (events.length === 0) {
    events.push(
      `Trophic web in natural equilibrium. ${predators[0].name} keeps ${prey[0].name} herds balanced across the biosphere.`,
    );
  }

  return {
    hasBiosphere: true,
    primaryBiome,
    floraColor: floraTrait.hex,
    producers,
    prey,
    predators,
    status,
    statusBadge,
    producerPop,
    prey1Pop,
    prey2Pop,
    pred1Pop,
    pred2Pop,
    events,
  };
}
