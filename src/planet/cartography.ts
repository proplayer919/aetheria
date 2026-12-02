import { hashSeed, pick, randInt, randRange } from "../lib/prng";
import type { Cartography, CartographyBiome, Culture, Ecology, Geology, MineralPin, Settlement, Star } from "../types";
import type { AlienLanguage } from "../xenology/AlienLanguage";

export function generatePlanetCartography(
  pSeed: number,
  planetType: string,
  hasLiquid: boolean,
  hasBiosphere: boolean,
  inhabited: boolean,
  primaryStar: Star | null,
  geology: Geology,
  ecology: Ecology,
  culture: Culture | null,
  degradation: number,
  lang: AlienLanguage | null,
): Cartography {
  void hasLiquid;
  void primaryStar;
  const biomes: CartographyBiome[] = [];
  const floraHex = ecology.floraColor || "#16a34a";

  if (planetType.includes("Giant")) {
    biomes.push(
      { id: 0, name: "Equatorial Ammonia Jetstream", kind: "Atmospheric Band", color: "#d97706", lat: 0, lon: 0, tempK: 165, elevation: "0 bar", desc: "Supersonic zonal winds carrying crystalline ammonia clouds." },
      { id: 1, name: "Temperate Methane Cyclonic Belt", kind: "Vortex Zone", color: "#0284c7", lat: 32, lon: -55, tempK: 130, elevation: "1.4 bar", desc: "Deep convective anticyclonic storms lasting centuries." },
      { id: 2, name: "Polar Auroral Magnetosphere", kind: "Polar Vortex", color: "#6366f1", lat: -62, lon: 75, tempK: 110, elevation: "0.4 bar", desc: "Charged particle precipitation illuminating upper haze layers." },
    );
  } else if (hasBiosphere) {
    biomes.push(
      { id: 0, name: ecology.primaryBiome, kind: "Primary Biosphere", color: degradation > 0.68 ? "#92400e" : floraHex, lat: 8, lon: -28, tempK: 294, elevation: "+240 m", desc: `Dominated by ${ecology.producers[0].name} and herds of ${ecology.prey[0].name}.` },
      { id: 1, name: "Abyssal Pelagic Basin", kind: "Deep Ocean", color: "#0369a1", lat: -18, lon: 54, tempK: 279, elevation: "-3,800 m", desc: `Rich in ${ecology.producers[1].name} mats and shoals of ${ecology.prey[1].name}.` },
      { id: 2, name: `${geology.rocks[0]?.name || "Basalt"} Tectonic Cordillera`, kind: "Alpine Ridge", color: "#64748b", lat: 38, lon: 42, tempK: 264, elevation: "+4,950 m", desc: `Uplifted ${geology.rocks[0]?.class || "Igneous"} peaks rich in ${geology.minerals[0]?.vernacularName || "ore"} veins.` },
      { id: 3, name: "Tidal Bioluminescent Estuary", kind: "Coastal Wetland", color: "#0d9488", lat: -12, lon: -78, tempK: 291, elevation: "+12 m", desc: `Nutrient-dense delta where ${ecology.predators[1].name} hunts in shallow channels.` },
      { id: 4, name: degradation > 0.45 ? "Smelting & Alkali Extraction Scar" : "Boreal Cryo-Steppe", kind: degradation > 0.45 ? "#b45309" : "#cbd5e1", color: degradation > 0.45 ? "#b45309" : "#cbd5e1", lat: 58, lon: -45, tempK: 256, elevation: "+820 m", desc: degradation > 0.45 ? `Heavily mined region showing ecological stress (${Math.round(degradation * 100)}% degradation).` : "Permafrost tundra bordering polar ice sheets." },
    );
  } else {
    biomes.push(
      { id: 0, name: `${geology.rocks[0]?.name || "Scoria"} Impact Mare`, kind: "Basaltic Basin", color: "#44403c", lat: 10, lon: -35, tempK: 340, elevation: "-2,100 m", desc: `Vast solidified lava plain composed of ${geology.rocks[0]?.name || "igneous rock"}.` },
      { id: 1, name: `${geology.minerals[0]?.vernacularName || "Crystal"} Fault Scarp`, kind: "Tectonic Rift", color: "#78716c", lat: -24, lon: 48, tempK: 315, elevation: "+3,400 m", desc: `Fractured crust exposing high-purity ${geology.minerals[0]?.formula || "mineral"} seams.` },
      { id: 2, name: "Cryo-Polar Volatile Cap", kind: "Polar Frost", color: "#94a3b8", lat: 68, lon: 15, tempK: 145, elevation: "+1,100 m", desc: "Frozen carbon dioxide and silicate dust dunes." },
    );
  }

  const mineralPins: MineralPin[] = geology.minerals.map((m, idx) => {
    const pinSeed = hashSeed(pSeed, 710 + idx);
    return {
      mineral: m,
      lon: Math.round(randRange(pinSeed, 1, -155, 155)),
      lat: Math.round(randRange(pinSeed, 2, -62, 62)),
    };
  });

  const settlements: Settlement[] = [];
  if (inhabited && culture && lang) {
    const count = hasBiosphere ? 4 : 2;
    const urbanLayouts: Record<string, string[]> = {
      Extractive: ["Industrial Foundry Grid", "Radial Smelting Campus", "Rail-Spoke Refinery District", "Deep-Core Terrace Network"],
      Symbiotic: ["Organic Bio-Canal Terraces", "Canopy Commons", "Habitat Weave", "Watershed Garden Courts"],
      "Agrarian-Transformative": ["Concentric Garden Rings", "Terraced Foodways", "Irrigation Lattice", "Orchard-Circle Districts"],
      "Techno-Ascetic": ["Hexagonal Subterranean Arcology", "Buried Linear Habitats", "Cavern Vault Network", "Compact Pressure Cells"],
    };
    const settlementRoles: Record<string, string[]> = {
      Extractive: ["Deep-Core Strip Mine", "Industrial Hub", "Ore-Basin City", "Smelting Outpost"],
      Symbiotic: ["Canopy Commune", "Bio-Canal Haven", "Ecological Preserve", "Provincial Capital"],
      "Agrarian-Transformative": ["Agricultural Basin", "Terrace City", "Seed Archive", "Provincial Capital"],
      "Techno-Ascetic": ["Subsurface Enclave", "Research Vault", "Pressure-Habitat Node", "Provincial Capital"],
    };
    for (let s = 0; s < count; s++) {
      const stSeed = hashSeed(pSeed, 820 + s);
      const sName = lang.compound(s === 0 ? "city" : "mine", s === 0 ? "great" : "stone", 820 + s);
      const assignedBiomeIdx = s % biomes.length;
      const bRef = biomes[assignedBiomeIdx];
      const lon = Math.max(-155, Math.min(155, Math.round(bRef.lon + randRange(stSeed, 1, -18, 18))));
      const lat = Math.max(-65, Math.min(65, Math.round(bRef.lat + randRange(stSeed, 2, -12, 12))));
      const popCount =
        s === 0 && hasBiosphere ? randInt(stSeed, 3, 450000, 4800000) : randInt(stSeed, 3, 18000, 320000);

      const buildingTemplates = [
        { role: "Governance Citadel", conceptA: "rule", conceptB: "great", shape: "spire", color: "#38bdf8", desc: `Administrative seat of ${culture.name} planetary oversight.` },
        { role: "Orbital Starport", conceptA: "ship", conceptB: "sky", shape: "pad", color: "#f59e0b", desc: "Heavy lift landing pads and orbital shuttle docking bays." },
        { role: `${geology.minerals[0]?.vernacularName || "Mineral"} Refinery`, conceptA: "mine", conceptB: "fire", shape: "foundry", color: "#f97316", desc: `Processes raw ${geology.minerals[0]?.formula || "ore"} extracted from regional strata.` },
        { role: "Primary Habitat Arcology", conceptA: "home", conceptB: "clan", shape: "dome", color: "#34d399", desc: `Pressurized climate-controlled quarters adapted to ${culture.raceName} physiology.` },
        { role: "Xenobiology & Flora Station", conceptA: "life", conceptB: "root", shape: "bio", color: "#10b981", desc: hasBiosphere ? `Monitors ${ecology.primaryBiome} flora and trophic stability.` : "Hydroponic closed-loop life support vaults." },
        { role: "Linguistic & Cultural Archive", conceptA: "song", conceptB: "mind", shape: "forum", color: "#a78bfa", desc: `Preserves ${lang.name} oral histories, resonance chambers, and stellar charts.` },
        { role: "Geothermal & Core Tap", conceptA: "core", conceptB: "bright", shape: "reactor", color: "#fb7185", desc: "Deep-crust thermal turbine complex powering the settlement grid." },
        { role: "Currency Exchange Hall", conceptA: "trade", conceptB: "mark", shape: "forum", color: "#facc15", desc: `Coordinates exchange in the shared currency recognized by ${culture.name}.` },
        { role: "Transit and Civic Forum", conceptA: "path", conceptB: "gather", shape: "forum", color: "#60a5fa", desc: "Connects local transit routes with public meeting and distribution spaces." },
      ];

      const buildingCount = 5 + (s % 3);
      const selectedTemplates = Array.from({ length: buildingCount }, (_, index) =>
        buildingTemplates[(index + s * 2) % buildingTemplates.length],
      );
      const buildings = selectedTemplates.map((bt, bIdx) => {
        const bSeed = hashSeed(stSeed, 50 + bIdx);
        const bName = lang.compound(bt.conceptA, bt.conceptB, hashSeed(stSeed, 50 + bIdx));
        const ring = bIdx === 0 ? 0 : bIdx <= 3 ? 1 : 2;
        const angle =
          bIdx === 0
            ? 0
            : ((bIdx - 1) / (buildingTemplates.length - 1)) * Math.PI * 2 + randRange(bSeed, 1, -0.22, 0.22);
        const dist = ring === 0 ? 0 : ring === 1 ? randRange(bSeed, 2, 78, 108) : randRange(bSeed, 2, 148, 192);
        return {
          id: bIdx,
          seed: bSeed,
          cultureId: culture.id,
          name: bName,
          role: bt.role,
          shape: bt.shape,
          color: bt.color,
          desc: bt.desc,
          x: Math.cos(angle) * dist,
          y: Math.sin(angle) * dist,
          radius: bIdx === 0 ? 34 : randRange(bSeed, 3, 20, 28),
        };
      });

      settlements.push({
        id: s,
        seed: stSeed,
        cultureId: culture.id,
        name: sName,
        role: s === 0 && hasBiosphere
          ? "Provincial Capital"
          : pick(settlementRoles[culture.ethos.name] ?? ["Frontier Settlement", "Research Enclave"], stSeed, 30),
        urbanPlan: pick(urbanLayouts[culture.ethos.name] ?? ["Radial Spire Citadel"], stSeed, 31),
        population: popCount,
        biomeId: assignedBiomeIdx,
        lon,
        lat,
        buildings,
      });
    }
  }

  return { biomes, mineralPins, settlements };
}
