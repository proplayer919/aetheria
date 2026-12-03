import { getSystemCatalog } from "../galaxy/systemCatalog";
import { CONCEPTS } from "./concepts";
import { deriveIndustries, deriveRegions } from "./derive";
import { encodePath, type WikiEntityId } from "./ids";
import type { ResolvedEntity } from "./resolve";
import { getUniverseSector } from "../universe/sectors";

const RANDOM_SECTOR_RADIUS = 10_000;

export interface RandomArticleGroup {
  kind: WikiEntityId["kind"] | "concept";
  paths: string[];
}

export function pickRandomUniverseGalaxyPath(
  universeSeed: number,
  random: () => number = Math.random,
): string {
  const sx = Math.floor(random() * (RANDOM_SECTOR_RADIUS * 2 + 1)) - RANDOM_SECTOR_RADIUS;
  const sy = Math.floor(random() * (RANDOM_SECTOR_RADIUS * 2 + 1)) - RANDOM_SECTOR_RADIUS;
  const sector = getUniverseSector(sx, sy, universeSeed);
  const galaxy = sector.galaxies[Math.floor(random() * sector.galaxies.length)];
  if (!galaxy) throw new Error(`No galaxies generated in sector ${sx}, ${sy}`);
  const id: WikiEntityId = {
    kind: "galaxy",
    universeSeed,
    sx,
    sy,
    index: galaxy.indexInSector,
  };
  return encodePath(id);
}

export function randomArticleGroups(entity: ResolvedEntity): RandomArticleGroup[] {
  if (entity.id.kind !== "galaxy" || !entity.galaxy) return [];

  const galaxy = entity.galaxy;
  const base = {
    universeSeed: entity.id.universeSeed,
    sx: entity.id.sx,
    sy: entity.id.sy,
    index: entity.id.index,
  };
  const groups = new Map<RandomArticleGroup["kind"], string[]>();
  const add = (kind: RandomArticleGroup["kind"], id: WikiEntityId): void => {
    const paths = groups.get(kind) ?? [];
    paths.push(encodePath(id));
    groups.set(kind, paths);
  };

  add("sector", { kind: "sector", universeSeed: base.universeSeed, sx: base.sx, sy: base.sy });
  add("galaxy", entity.id);

  galaxy.clusters.forEach((_cluster, clusterId) => add("cluster", { ...base, kind: "cluster", clusterId }));
  deriveRegions(galaxy).forEach((region) => add("region", { ...base, kind: "region", slug: region.slug }));
  deriveIndustries(galaxy).forEach((industry) => add("industry", { ...base, kind: "industry", slug: industry.slug }));

  for (const race of galaxy.races) add("race", { ...base, kind: "race", raceId: race.id });
  for (const culture of galaxy.cultures) {
    add("culture", { ...base, kind: "culture", cultureId: culture.id });
    add("language", { ...base, kind: "language", languageId: culture.id });
    add("polity", { ...base, kind: "polity", cultureId: culture.id });
    add("architecture", { ...base, kind: "architecture", cultureId: culture.id });
  }
  for (const currency of galaxy.currencies) {
    add("currency", { ...base, kind: "currency", currencyId: currency.id });
  }
  for (const reckoning of galaxy.reckonings) {
    add("reckoning", { ...base, kind: "reckoning", reckoningId: reckoning.id });
  }

  const catalog = getSystemCatalog(galaxy);
  for (const sysId of catalog.sample(24, galaxy.meta.seed)) {
    const system = catalog.resolveSystem(sysId);
    if (!system) continue;
    const systemId = { ...base, systemId: system.id };
    add("system", { ...systemId, kind: "system" });
    for (const star of system.stars) {
      add("star", { ...systemId, kind: "star", starId: star.index });
    }

    for (const planet of system.planets) {
      const planetId = { ...systemId, planetId: planet.id };
      add("planet", { ...planetId, kind: "planet" });
      if (planet.isBelt) continue;

      add("geology", { ...planetId, kind: "geology" });
      planet.moons.forEach((moon) => add("moon", { ...planetId, kind: "moon", moonId: moon.id }));
      planet.cartography.biomes.forEach((biome) =>
        add("biome", { ...planetId, kind: "biome", biomeId: biome.id }),
      );
      planet.geology.rocks.forEach((_rock, rockId) =>
        add("rock", { ...planetId, kind: "rock", rockId }),
      );
      planet.geology.minerals.forEach((_mineral, mineralId) =>
        add("mineral", { ...planetId, kind: "mineral", mineralId }),
      );
      planet.ecology.producers.forEach((_species, speciesId) =>
        add("species", { ...planetId, kind: "species", speciesKind: "producer", speciesId }),
      );
      planet.ecology.prey.forEach((_species, speciesId) =>
        add("species", { ...planetId, kind: "species", speciesKind: "prey", speciesId }),
      );
      planet.ecology.predators.forEach((_species, speciesId) =>
        add("species", { ...planetId, kind: "species", speciesKind: "predator", speciesId }),
      );
      planet.cartography.settlements.forEach((settlement) => {
        const settlementId = { ...planetId, settlementId: settlement.id };
        add("settlement", { ...settlementId, kind: "settlement" });
        settlement.buildings.forEach((_building, buildingId) =>
          add("building", { ...settlementId, kind: "building", buildingId }),
        );
      });
    }
  }

  groups.set("concept", CONCEPTS.map((concept) => encodePath(concept.id)));
  return Array.from(groups, ([kind, paths]) => ({ kind, paths })).filter((group) => group.paths.length > 0);
}

export function pickRandomArticlePath(
  groups: readonly RandomArticleGroup[],
  random: () => number = Math.random,
): string | null {
  const available = groups.filter((group) => group.paths.length > 0);
  if (available.length === 0) return null;

  const group = available[Math.floor(random() * available.length)];
  return group.paths[Math.floor(random() * group.paths.length)] ?? null;
}
