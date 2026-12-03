import { getSystemCatalog } from "../galaxy/systemCatalog";
import { hashSeed } from "../lib/prng";
import { getUniverseSector } from "../universe/sectors";
import type { GalaxyMeta, Planet } from "../types";
import { deriveIndustries, deriveRegions } from "./derive";
import { buildGazetteer } from "./gazetteer";
import { encodePath, type GalaxyId, type WikiEntityId } from "./ids";
import { resolveEntity } from "./resolve";
import type { ArticleLink } from "./content/types";
import { isValidUniverseSeed } from "./settings";

export interface CategoryResult {
  title: string;
  description: string;
  entries: ArticleLink[];
  totalEstimate: number | null;
}

const GAZETTEER_CATEGORIES: Record<string, Pick<CategoryResult, "title" | "description">> = {
  "galaxies-by-morphology": {
    title: "Galaxies by morphology",
    description: "A directory of galaxies classified by morphology.",
  },
  "galaxies-by-age": {
    title: "Galaxies by age",
    description: "A directory of galaxies classified by age.",
  },
  "galaxies-by-star-count": {
    title: "Galaxies by star count",
    description: "A directory of galaxies classified by estimated star count.",
  },
};

const GALAXY_CATEGORIES: Record<string, Pick<CategoryResult, "title" | "description">> = {
  "clusters-by-type": {
    title: "Clusters by type",
    description: "Star clusters and nebula clusters within this galaxy.",
  },
  "regions-by-system-count": {
    title: "Regions by system count",
    description: "Regions classified by their number of star systems.",
  },
  "systems-by-region": {
    title: "Systems by region",
    description: "Star systems catalogued in this galaxy.",
  },
  "planets-by-type": {
    title: "Planets by type",
    description: "Planets catalogued in this galaxy.",
  },
  "planets-with-biospheres": {
    title: "Planets with biospheres",
    description: "Planets with recorded biospheres in this galaxy.",
  },
  "races-by-body-plan": {
    title: "Races by body plan",
    description: "Sapient races catalogued in this galaxy.",
  },
  "cultures-by-government": {
    title: "Cultures by government",
    description: "Cultures catalogued in this galaxy.",
  },
  "languages-by-word-order": {
    title: "Languages by word order",
    description: "Languages catalogued in this galaxy.",
  },
  "minerals-by-crystal-system": {
    title: "Minerals by crystal system",
    description: "Minerals recorded in this galaxy.",
  },
  "species-by-trophic-level": {
    title: "Species by trophic level",
    description: "Species recorded in this galaxy.",
  },
  "settlements-by-role": {
    title: "Settlements by role",
    description: "Settlements catalogued in this galaxy.",
  },
  "industries-by-type": {
    title: "Industries by type",
    description: "Industries derived from this galaxy's inhabited systems.",
  },
};

function galaxyPath(seed: number, galaxy: GalaxyMeta): Extract<WikiEntityId, { kind: "galaxy" }> {
  return {
    kind: "galaxy",
    universeSeed: seed,
    sx: galaxy.sectorX,
    sy: galaxy.sectorY,
    index: galaxy.indexInSector,
  };
}

function sortEntries(entries: ArticleLink[]): ArticleLink[] {
  return entries.sort((left, right) => left.title.localeCompare(right.title));
}

function listGazetteerCategory(seed: number, categoryId: string): CategoryResult | null {
  const definition = GAZETTEER_CATEGORIES[categoryId];
  if (!definition) return null;

  return {
    ...definition,
    totalEstimate: null,
    entries: sortEntries(buildGazetteer(seed, 5).map((entry) => {
      const meta = getUniverseSector(entry.sx, entry.sy, seed).galaxies[entry.index];
      if (!meta) throw new Error(`Missing galaxy metadata for ${entry.path}`);
      return { title: meta.name, path: encodePath(galaxyPath(seed, meta)) };
    })),
  };
}

function addPlanetEntries(
  entries: ArticleLink[],
  base: Extract<WikiEntityId, { kind: "galaxy" }>,
  systemId: number,
  planets: Planet[],
  predicate: (planet: Planet) => boolean = () => true,
): void {
  for (const planet of planets) {
    if (!predicate(planet)) continue;
    entries.push({
      title: planet.name,
      path: encodePath({ ...base, kind: "planet", systemId, planetId: planet.id }),
    });
  }
}

function listGalaxyCategory(scope: GalaxyId, categoryId: string): CategoryResult | null {
  const definition = GALAXY_CATEGORIES[categoryId];
  if (!definition) return null;

  const galaxyId: Extract<WikiEntityId, { kind: "galaxy" }> = { kind: "galaxy", ...scope };
  const resolved = resolveEntity(galaxyId);
  if (!resolved?.galaxy) return null;

  const galaxy = resolved.galaxy;
  const catalog = getSystemCatalog(galaxy);
  const entries: ArticleLink[] = [];
  const add = (id: WikiEntityId, title: string) => {
    if (entries.length < 64) entries.push({ title, path: encodePath(id) });
  };
  let totalEstimate: number | null = null;

  const sampledSystems = (salt: number) =>
    catalog
      .sample(64, hashSeed(galaxy.meta.seed, salt))
      .map((id) => catalog.resolveSystem(id))
      .filter((sys): sys is NonNullable<typeof sys> => sys !== null);

  switch (categoryId) {
    case "clusters-by-type":
      galaxy.clusters.forEach((cluster, clusterId) => {
        add({ ...galaxyId, kind: "cluster", clusterId }, `${cluster.type} ${clusterId + 1}`);
      });
      break;
    case "regions-by-system-count":
      for (const region of deriveRegions(galaxy).sort((left, right) => right.systemCount - left.systemCount)) {
        add({ ...galaxyId, kind: "region", slug: region.slug }, region.name);
      }
      break;
    case "systems-by-region":
      totalEstimate = catalog.total;
      for (const system of sampledSystems(101)) {
        add({ ...galaxyId, kind: "system", systemId: system.id }, system.name);
      }
      break;
    case "planets-by-type":
      for (const system of sampledSystems(102)) {
        if (entries.length >= 64) break;
        addPlanetEntries(entries, galaxyId, system.id, system.planets.slice(0, Math.max(0, 64 - entries.length)));
      }
      break;
    case "planets-with-biospheres":
      for (const system of sampledSystems(103)) {
        if (entries.length >= 64) break;
        addPlanetEntries(
          entries,
          galaxyId,
          system.id,
          system.planets,
          (planet) => !planet.isBelt && planet.ecology.hasBiosphere && entries.length < 64,
        );
      }
      break;
    case "races-by-body-plan":
      for (const race of galaxy.races) add({ ...galaxyId, kind: "race", raceId: race.id }, race.name);
      break;
    case "cultures-by-government":
      for (const culture of galaxy.cultures) add({ ...galaxyId, kind: "culture", cultureId: culture.id }, culture.name);
      break;
    case "languages-by-word-order":
      for (const culture of galaxy.cultures) add({ ...galaxyId, kind: "language", languageId: culture.id }, culture.language.name);
      break;
    case "minerals-by-crystal-system":
      for (const system of sampledSystems(104)) {
        for (const planet of system.planets) {
          if (planet.isBelt) continue;
          for (const [mineralId, mineral] of planet.geology.minerals.entries()) {
            add(
              { ...galaxyId, kind: "mineral", systemId: system.id, planetId: planet.id, mineralId },
              mineral.vernacularName,
            );
          }
        }
      }
      break;
    case "species-by-trophic-level":
      for (const system of sampledSystems(105)) {
        for (const planet of system.planets) {
          if (planet.isBelt) continue;
          for (const [speciesId, species] of planet.ecology.producers.entries()) {
            add({ ...galaxyId, kind: "species", systemId: system.id, planetId: planet.id, speciesKind: "producer", speciesId }, species.name);
          }
          for (const [speciesId, species] of planet.ecology.prey.entries()) {
            add({ ...galaxyId, kind: "species", systemId: system.id, planetId: planet.id, speciesKind: "prey", speciesId }, species.name);
          }
          for (const [speciesId, species] of planet.ecology.predators.entries()) {
            add({ ...galaxyId, kind: "species", systemId: system.id, planetId: planet.id, speciesKind: "predator", speciesId }, species.name);
          }
        }
      }
      break;
    case "settlements-by-role":
      for (const system of sampledSystems(106)) {
        for (const planet of system.planets) {
          if (planet.isBelt) continue;
          for (const settlement of planet.cartography.settlements) {
            add(
              { ...galaxyId, kind: "settlement", systemId: system.id, planetId: planet.id, settlementId: settlement.id },
              settlement.name,
            );
          }
        }
      }
      break;
    case "industries-by-type":
      for (const industry of deriveIndustries(galaxy)) {
        add({ ...galaxyId, kind: "industry", slug: industry.slug }, industry.name);
      }
      break;
  }

  return { ...definition, totalEstimate, entries: sortEntries(entries).slice(0, 64) };
}

export function listCategory(
  universeSeed: number,
  scope: "gazetteer" | GalaxyId,
  categoryId: string,
): CategoryResult | null {
  if (!isValidUniverseSeed(universeSeed)) return null;
  if (scope === "gazetteer") return listGazetteerCategory(universeSeed, categoryId);
  if (scope.universeSeed !== universeSeed) return null;
  return listGalaxyCategory(scope, categoryId);
}

