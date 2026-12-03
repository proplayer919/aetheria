import { getSystemCatalog } from "../galaxy/systemCatalog";
import type { GalaxyDetail, Settlement, SolidPlanet, StarSystem } from "../types";
import { slugify } from "./ids";

export interface DerivedRegion {
  slug: string;
  name: string;
  systemCount: number;
  sampleSystemIds: number[];
  systemIds: number[];
  cultureIds: number[];
}

export type IndustryType =
  | "Extraction"
  | "Refining"
  | "Agriculture"
  | "Manufacturing"
  | "Research"
  | "Trade"
  | "Mining"
  | "Terraforming";

export interface SettlementRef {
  systemId: number;
  planetId: number;
  settlementId: number;
  title: string;
}

export interface DerivedIndustry {
  slug: string;
  name: string;
  type: IndustryType;
  cultureIds: number[];
  settlements: SettlementRef[];
  mineralNames: string[];
  speciesNames: string[];
  systemIds: number[];
}

interface IndustryAccumulator extends DerivedIndustry {
  cultureIdSet: Set<number>;
  settlementKeySet: Set<string>;
  mineralNameSet: Set<string>;
  speciesNameSet: Set<string>;
  systemIdSet: Set<number>;
}

function uniqueRegionSlug(name: string, index: number, used: Set<string>): string {
  const base = slugify(name) || `region-${index}`;
  let slug = base;
  let suffix = 2;
  while (used.has(slug)) {
    slug = `${base}-${suffix}`;
    suffix += 1;
  }
  used.add(slug);
  return slug;
}

export function deriveRegions(galaxy: GalaxyDetail): DerivedRegion[] {
  const catalog = getSystemCatalog(galaxy);
  const sampleIds = catalog.sample(512, galaxy.meta.seed);
  const systemsByName = new Map<string, StarSystem[]>();

  const seedRegionNames =
    galaxy.meta.morphology === "Elliptical"
      ? ["Galactic Bulge", "Spheroid Halo"]
      : galaxy.meta.morphology.includes("Spiral")
        ? ["Galactic Bulge", ...Array.from({ length: Math.max(1, galaxy.meta.armCount) }, (_, i) => `Spiral Arm ${i + 1}`)]
        : ["Galactic Core", "Starburst Knot"];
  for (const name of seedRegionNames) {
    systemsByName.set(name, []);
  }

  let sampleSize = 0;
  for (const id of sampleIds) {
    const system = catalog.resolveSystem(id);
    if (!system) continue;
    sampleSize++;
    const systems = systemsByName.get(system.region);
    if (systems) systems.push(system);
    else systemsByName.set(system.region, [system]);
  }

  const usedSlugs = new Set<string>();
  const regions = Array.from(systemsByName, ([name, systems], index) => {
    const cultureIds = new Set<number>();
    for (const system of systems) {
      if (system.cultureId !== null) cultureIds.add(system.cultureId);
    }
    const sampleSystemIds = systems.map((system) => system.id);
    const systemCount = sampleSize > 0 ? Math.round((galaxy.catalogTotal * systems.length) / sampleSize) : 0;
    return {
      slug: uniqueRegionSlug(name, index, usedSlugs),
      name,
      systemCount,
      sampleSystemIds,
      systemIds: sampleSystemIds,
      cultureIds: Array.from(cultureIds),
    };
  });

  return regions.sort((left, right) => right.systemCount - left.systemCount);
}

function settlementRefs(
  system: StarSystem,
  planet: SolidPlanet,
  settlements: Settlement[],
): SettlementRef[] {
  return settlements.map((settlement) => ({
    systemId: system.id,
    planetId: planet.id,
    settlementId: settlement.id,
    title: settlement.name,
  }));
}

function speciesNames(planet: SolidPlanet): string[] {
  if (!planet.ecology.hasBiosphere) return [];
  return [
    ...planet.ecology.producers.map((species) => species.name),
    ...planet.ecology.prey.map((species) => species.name),
    ...planet.ecology.predators.map((species) => species.name),
  ];
}

export function deriveIndustries(galaxy: GalaxyDetail): DerivedIndustry[] {
  const industriesBySlug = new Map<string, IndustryAccumulator>();

  function addIndustry(
    name: string,
    type: IndustryType,
    cultureId: number,
    system: StarSystem,
    planet: SolidPlanet,
    mineralNames: string[],
    relevantSettlements: Settlement[],
  ): void {
    const slug = slugify(name);
    let industry = industriesBySlug.get(slug);
    if (!industry) {
      industry = {
        slug,
        name,
        type,
        cultureIds: [],
        settlements: [],
        mineralNames: [],
        speciesNames: [],
        systemIds: [],
        cultureIdSet: new Set(),
        settlementKeySet: new Set(),
        mineralNameSet: new Set(),
        speciesNameSet: new Set(),
        systemIdSet: new Set(),
      };
      industriesBySlug.set(slug, industry);
    }

    if (!industry.cultureIdSet.has(cultureId)) {
      industry.cultureIdSet.add(cultureId);
      industry.cultureIds.push(cultureId);
    }
    if (!industry.systemIdSet.has(system.id)) {
      industry.systemIdSet.add(system.id);
      industry.systemIds.push(system.id);
    }
    for (const settlement of settlementRefs(system, planet, relevantSettlements)) {
      const key = `${settlement.systemId}:${settlement.planetId}:${settlement.settlementId}`;
      if (industry.settlementKeySet.has(key)) continue;
      industry.settlementKeySet.add(key);
      industry.settlements.push(settlement);
    }
    for (const mineralName of mineralNames) {
      if (industry.mineralNameSet.has(mineralName)) continue;
      industry.mineralNameSet.add(mineralName);
      industry.mineralNames.push(mineralName);
    }
    for (const speciesName of speciesNames(planet)) {
      if (industry.speciesNameSet.has(speciesName)) continue;
      industry.speciesNameSet.add(speciesName);
      industry.speciesNames.push(speciesName);
    }
  }

  const catalog = getSystemCatalog(galaxy);
  for (const culture of galaxy.cultures) {
    for (const systemId of culture.sampleSystemIds) {
      const system = catalog.resolveSystem(systemId);
      if (!system) continue;

      for (const planet of system.planets) {
        if (planet.isBelt || planet.geology.minerals.length === 0) continue;

        const topMineral = planet.geology.minerals.reduce((best, mineral) =>
          mineral.economicValue > best.economicValue ? mineral : best,
        );
        const isExtractive = culture.ethos.name === "Extractive";
        const type: IndustryType = isExtractive ? "Extraction" : "Refining";
        const operation = isExtractive ? "extraction" : "refining";
        addIndustry(
          `${topMineral.vernacularName} ${operation}`,
          type,
          culture.id,
          system,
          planet,
          [topMineral.vernacularName],
          planet.cartography.settlements,
        );

        for (const settlement of planet.cartography.settlements) {
          if (settlement.role.includes("Mine")) {
            addIndustry(
              "Deep-core mining",
              "Mining",
              culture.id,
              system,
              planet,
              planet.geology.minerals.map((mineral) => mineral.vernacularName),
              [settlement],
            );
          }
          if (settlement.role.includes("Arcology")) {
            addIndustry(
              "Bio-dome agriculture",
              "Agriculture",
              culture.id,
              system,
              planet,
              [],
              [settlement],
            );
          }
        }
      }
    }
  }

  return Array.from(industriesBySlug.values(), ({
    cultureIdSet: _cultureIdSet,
    settlementKeySet: _settlementKeySet,
    mineralNameSet: _mineralNameSet,
    speciesNameSet: _speciesNameSet,
    systemIdSet: _systemIdSet,
    ...industry
  }) => industry);
}
