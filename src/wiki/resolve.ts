import { clearGalaxyCache, generateGalaxyDetail } from "../galaxy/generateGalaxy";
import { clearSystemCatalogCache, getSystemCatalog } from "../galaxy/systemCatalog";
import { stellarObjectLabel } from "../physics/stars";
import { clearRenderCaches } from "../render/textures";
import {
  clearSectorCache,
  getUniverseSector,
} from "../universe/sectors";
import type {
  Building,
  CartographyBiome,
  ArchitecturalTradition,
  Culture,
  Currency,
  GalaxyDetail,
  GalaxyMeta,
  Geology,
  Moon,
  Mineral,
  Planet,
  Predator,
  Prey,
  Producer,
  Race,
  Reckoning,
  Rock,
  Settlement,
  Star,
  StarCluster,
  StarSystem,
  UniverseSector,
} from "../types";
import type { AlienLanguage } from "../xenology/AlienLanguage";
import type { GalaxyId, WikiEntityId } from "./ids";
import { deriveIndustries, deriveRegions, type DerivedIndustry, type DerivedRegion } from "./derive";
import {
  galacticCluster,
  intergalacticFilament,
  intergalacticRegion,
  type GalacticCluster,
  type GalacticFilament,
  type IntergalacticRegion,
} from "../universe/cosmicWeb";
import { universeName } from "../universe/identity";

export type EntityPayload =
  | { seed: number }
  | IntergalacticRegion
  | GalacticCluster
  | GalacticFilament
  | UniverseSector
  | GalaxyMeta
  | GalaxyDetail
  | StarCluster
  | StarSystem
  | Star
  | Planet
  | Moon
  | CartographyBiome
  | Settlement
  | Building
  | Geology
  | Rock
  | Mineral
  | Producer
  | Prey
  | Predator
  | Race
  | Culture
  | ArchitecturalTradition
  | Currency
  | Reckoning
  | Culture["governmentStructure"]
  | AlienLanguage
  | DerivedRegion
  | DerivedIndustry;

export interface ResolvedEntity {
  id: WikiEntityId;
  title: string;
  galaxy: GalaxyDetail | null;
  payload: EntityPayload;
  parent: WikiEntityId | null;
}

interface ResolvedGalaxy {
  meta: GalaxyMeta;
  detail: GalaxyDetail;
}

interface SystemAddress {
  universeSeed: number;
  sx: number;
  sy: number;
  index: number;
  systemId: number;
}

interface PlanetAddress extends SystemAddress {
  planetId: number;
}

interface ResolvedPlanet extends ResolvedGalaxy {
  system: StarSystem;
  planet: Planet;
}

const regionCache = new Map<number, DerivedRegion[]>();
const industryCache = new Map<number, DerivedIndustry[]>();

function isInteger(value: number): boolean {
  return Number.isSafeInteger(value);
}

function resolveGalaxy(id: GalaxyId): ResolvedGalaxy | null {
  if (
    !isInteger(id.universeSeed) || id.universeSeed < 1 || id.universeSeed > 999999999 ||
    !isInteger(id.sx) || !isInteger(id.sy) || !isInteger(id.index) || id.index < 0
  ) {
    return null;
  }
  const sector = getUniverseSector(id.sx, id.sy, id.universeSeed);
  const meta = sector.galaxies[id.index];
  if (!meta) return null;
  return { meta, detail: generateGalaxyDetail(meta) };
}

function systemFor(detail: GalaxyDetail, systemId: number): StarSystem | null {
  return getSystemCatalog(detail).resolveSystem(systemId);
}

function resolvePlanet(id: PlanetAddress): ResolvedPlanet | null {
  const galaxy = resolveGalaxy(id);
  if (!galaxy || !isInteger(id.systemId) || id.systemId < 0 || !isInteger(id.planetId) || id.planetId < 0) {
    return null;
  }
  const system = systemFor(galaxy.detail, id.systemId);
  const planet = system?.planets.find((candidate) => candidate.id === id.planetId);
  if (!system || !planet) return null;
  return { ...galaxy, system, planet };
}

function cachedDerived<T>(
  cache: Map<number, T>,
  seed: number,
  derive: (galaxy: GalaxyDetail) => T,
  galaxy: GalaxyDetail,
): T {
  const cached = cache.get(seed);
  if (cached) return cached;
  const value = derive(galaxy);
  cache.set(seed, value);
  if (cache.size > 16) {
    const oldest = cache.keys().next().value;
    if (oldest !== undefined) cache.delete(oldest);
  }
  return value;
}

function getRegions(galaxy: GalaxyDetail): DerivedRegion[] {
  return cachedDerived(regionCache, galaxy.meta.seed, deriveRegions, galaxy);
}

function getIndustries(galaxy: GalaxyDetail): DerivedIndustry[] {
  return cachedDerived(industryCache, galaxy.meta.seed, deriveIndustries, galaxy);
}

function sectorId(id: GalaxyId): WikiEntityId {
  return { kind: "sector", universeSeed: id.universeSeed, sx: id.sx, sy: id.sy };
}

function galaxyEntityId(id: GalaxyId): WikiEntityId {
  return {
    kind: "galaxy",
    universeSeed: id.universeSeed,
    sx: id.sx,
    sy: id.sy,
    index: id.index,
  };
}

function universeEntityId(universeSeed: number): WikiEntityId {
  return { kind: "universe", universeSeed };
}

function intergalacticEntityId(universeSeed: number, sx: number, sy: number): WikiEntityId {
  return { kind: "intergalactic-space", universeSeed, sx, sy };
}

function systemEntityId(id: SystemAddress): WikiEntityId {
  return {
    kind: "system",
    universeSeed: id.universeSeed,
    sx: id.sx,
    sy: id.sy,
    index: id.index,
    systemId: id.systemId,
  };
}

function planetEntityId(id: PlanetAddress): WikiEntityId {
  return {
    kind: "planet",
    universeSeed: id.universeSeed,
    sx: id.sx,
    sy: id.sy,
    index: id.index,
    systemId: id.systemId,
    planetId: id.planetId,
  };
}

function geologyEntityId(id: PlanetAddress): WikiEntityId {
  return {
    kind: "geology",
    universeSeed: id.universeSeed,
    sx: id.sx,
    sy: id.sy,
    index: id.index,
    systemId: id.systemId,
    planetId: id.planetId,
  };
}

function moonEntityId(id: PlanetAddress, moonId: number): WikiEntityId {
  return {
    kind: "moon",
    universeSeed: id.universeSeed,
    sx: id.sx,
    sy: id.sy,
    index: id.index,
    systemId: id.systemId,
    planetId: id.planetId,
    moonId,
  };
}

function resolved(
  id: WikiEntityId,
  title: string,
  payload: EntityPayload,
  galaxy: GalaxyDetail | null,
  parent: WikiEntityId | null,
): ResolvedEntity {
  return { id, title, payload, galaxy, parent };
}

export function resolveEntity(id: WikiEntityId): ResolvedEntity | null {
  if (id.kind === "universe") {
    const region = intergalacticRegion(id.universeSeed, 0, 0);
    const meta = region.sectors.find((sector) => sector.galaxies.length > 0)?.galaxies[0];
    if (!meta) return null;
    return resolved(id, universeName(id.universeSeed), { seed: id.universeSeed }, generateGalaxyDetail(meta), null);
  }

  if (id.kind === "intergalactic-space") {
    const region = intergalacticRegion(id.universeSeed, id.sx, id.sy);
    const meta = region.sectors.find((sector) => sector.galaxies.length > 0)?.galaxies[0];
    if (!meta) return null;
    return resolved(
      id,
      `Intergalactic Space near ${id.sx}, ${id.sy}`,
      region,
      generateGalaxyDetail(meta),
      universeEntityId(id.universeSeed),
    );
  }

  if (id.kind === "galactic-cluster") {
    const cluster = galacticCluster(id.universeSeed, id.sx, id.sy);
    const meta = cluster.galaxies[0];
    if (!meta) return null;
    return resolved(
      id,
      cluster.name,
      cluster,
      generateGalaxyDetail(meta),
      intergalacticEntityId(id.universeSeed, id.sx, id.sy),
    );
  }

  if (id.kind === "filament") {
    const filament = intergalacticFilament(id.universeSeed, id.sx, id.sy, id.axis);
    const meta = filament.start.galaxies[0];
    if (!meta) return null;
    return resolved(
      id,
      filament.name,
      filament,
      generateGalaxyDetail(meta),
      intergalacticEntityId(id.universeSeed, id.sx, id.sy),
    );
  }

  if (id.kind === "sector") {
    if (
      !isInteger(id.universeSeed) || id.universeSeed < 1 || id.universeSeed > 999999999 ||
      !isInteger(id.sx) || !isInteger(id.sy)
    ) {
      return null;
    }
    const sector = getUniverseSector(id.sx, id.sy, id.universeSeed);
    return resolved(id, `Sector ${id.sx}, ${id.sy}`, sector, null, null);
  }

  const galaxyId: GalaxyId = {
    universeSeed: id.universeSeed,
    sx: id.sx,
    sy: id.sy,
    index: id.index,
  };
  const galaxy = resolveGalaxy(galaxyId);
  if (!galaxy) return null;

  switch (id.kind) {
    case "galaxy":
      return resolved(id, galaxy.meta.name, galaxy.meta, galaxy.detail, sectorId(id));

    case "cluster": {
      const cluster = galaxy.detail.clusters[id.clusterId];
      if (!cluster) return null;
      return resolved(id, `Cluster ${id.clusterId + 1}`, cluster, galaxy.detail, galaxyEntityId(id));
    }

    case "region": {
      const region = getRegions(galaxy.detail).find((candidate) => candidate.slug === id.slug);
      if (!region) return null;
      return resolved(id, region.name, region, galaxy.detail, galaxyEntityId(id));
    }

    case "industry": {
      const industry = getIndustries(galaxy.detail).find((candidate) => candidate.slug === id.slug);
      if (!industry) return null;
      return resolved(id, industry.name, industry, galaxy.detail, galaxyEntityId(id));
    }

    case "system": {
      const system = systemFor(galaxy.detail, id.systemId);
      if (!system) return null;
      return resolved(id, system.name, system, galaxy.detail, galaxyEntityId(id));
    }

    case "star": {
      const system = systemFor(galaxy.detail, id.systemId);
      const star = system?.stars.find((candidate) => candidate.index === id.starId);
      if (!system || !star) return null;
      return resolved(id, `${stellarObjectLabel(star.objectClass, star.spectral)} ${star.index + 1}`, star, galaxy.detail, systemEntityId(id));
    }

    case "planet": {
      const result = resolvePlanet(id);
      if (!result) return null;
      return resolved(id, result.planet.name, result.planet, result.detail, systemEntityId(id));
    }

    case "moon": {
      const result = resolvePlanet(id);
      if (!result || result.planet.isBelt) return null;
      const moon = result.planet.moons.find((candidate) => candidate.id === id.moonId);
      if (!moon) return null;
      return resolved(id, moon.name, moon, result.detail, planetEntityId(id));
    }

    case "biome": {
      const result = resolvePlanet(id);
      if (!result || result.planet.isBelt) return null;
      const biome = result.planet.cartography.biomes.find((candidate) => candidate.id === id.biomeId);
      if (!biome) return null;
      return resolved(id, biome.name, biome, result.detail, planetEntityId(id));
    }

    case "settlement": {
      const result = resolvePlanet(id);
      if (!result || result.planet.isBelt) return null;
      const settlement = result.planet.cartography.settlements.find(
        (candidate) => candidate.id === id.settlementId,
      );
      if (!settlement) return null;
      return resolved(id, settlement.name, settlement, result.detail, planetEntityId(id));
    }

    case "building": {
      const result = resolvePlanet(id);
      if (!result || result.planet.isBelt) return null;
      const settlement = result.planet.cartography.settlements.find(
        (candidate) => candidate.id === id.settlementId,
      );
      const building = settlement?.buildings.find((candidate) => candidate.id === id.buildingId);
      if (!settlement || !building) return null;
      const parent: WikiEntityId = {
        kind: "settlement",
        universeSeed: id.universeSeed,
        sx: id.sx,
        sy: id.sy,
        index: id.index,
        systemId: id.systemId,
        planetId: id.planetId,
        settlementId: id.settlementId,
      };
      return resolved(id, building.name, building, result.detail, parent);
    }

    case "geology": {
      const result = resolvePlanet(id);
      if (!result || result.planet.isBelt) return null;
      const parent = planetEntityId(id);
      return resolved(id, `Geology of ${result.planet.name}`, result.planet.geology, result.detail, parent);
    }

    case "rock": {
      const result = resolvePlanet(id);
      if (!result || result.planet.isBelt) return null;
      const geology = id.moonId === undefined
        ? result.planet.geology
        : result.planet.moons.find((moon) => moon.id === id.moonId)?.geology;
      if (!geology) return null;
      const rock = geology.rocks[id.rockId];
      if (!rock) return null;
      const parent: WikiEntityId = id.moonId === undefined
        ? geologyEntityId(id)
        : moonEntityId(id, id.moonId);
      return resolved(id, rock.name, rock, result.detail, parent);
    }

    case "mineral": {
      const result = resolvePlanet(id);
      if (!result || result.planet.isBelt) return null;
      const geology = id.moonId === undefined
        ? result.planet.geology
        : result.planet.moons.find((moon) => moon.id === id.moonId)?.geology;
      if (!geology) return null;
      const mineral = geology.minerals[id.mineralId];
      if (!mineral) return null;
      const parent: WikiEntityId = id.moonId === undefined
        ? geologyEntityId(id)
        : moonEntityId(id, id.moonId);
      return resolved(id, mineral.vernacularName, mineral, result.detail, parent);
    }

    case "species": {
      const result = resolvePlanet(id);
      if (!result || result.planet.isBelt) return null;
      const speciesEntries =
        id.speciesKind === "producer"
          ? result.planet.ecology.producers
          : id.speciesKind === "prey"
            ? result.planet.ecology.prey
            : result.planet.ecology.predators;
      const species = speciesEntries[id.speciesId];
      if (!species) return null;
      return resolved(id, species.name, species, result.detail, planetEntityId(id));
    }

    case "race": {
      const race = galaxy.detail.races.find((candidate) => candidate.id === id.raceId);
      if (!race) return null;
      return resolved(id, race.name, race, galaxy.detail, galaxyEntityId(id));
    }

    case "culture": {
      const culture = galaxy.detail.cultures.find((candidate) => candidate.id === id.cultureId);
      if (!culture) return null;
      return resolved(id, culture.name, culture, galaxy.detail, galaxyEntityId(id));
    }

    case "polity": {
      const culture = galaxy.detail.cultures.find((candidate) => candidate.id === id.cultureId);
      if (!culture) return null;
      return resolved(id, `${culture.name} Government`, culture.governmentStructure, galaxy.detail, {
        kind: "culture",
        universeSeed: id.universeSeed,
        sx: id.sx,
        sy: id.sy,
        index: id.index,
        cultureId: culture.id,
      });
    }

    case "architecture": {
      const culture = galaxy.detail.cultures.find((candidate) => candidate.id === id.cultureId);
      if (!culture) return null;
      return resolved(id, culture.architecture.name, culture.architecture, galaxy.detail, {
        kind: "culture",
        universeSeed: id.universeSeed,
        sx: id.sx,
        sy: id.sy,
        index: id.index,
        cultureId: culture.id,
      });
    }

    case "currency": {
      const currency = galaxy.detail.currencies.find((candidate) => candidate.id === id.currencyId);
      if (!currency) return null;
      return resolved(id, currency.name, currency, galaxy.detail, galaxyEntityId(id));
    }

    case "reckoning": {
      const reckoning = galaxy.detail.reckonings.find((candidate) => candidate.id === id.reckoningId);
      if (!reckoning) return null;
      return resolved(id, reckoning.name, reckoning, galaxy.detail, galaxyEntityId(id));
    }

    case "language": {
      const culture = galaxy.detail.cultures.find((candidate) => candidate.id === id.languageId);
      if (!culture) return null;
      return resolved(id, culture.language.name, culture.language, galaxy.detail, {
        kind: "culture",
        universeSeed: id.universeSeed,
        sx: id.sx,
        sy: id.sy,
        index: id.index,
        cultureId: culture.id,
      });
    }
  }
}

export function clearWikiCaches(): void {
  clearSectorCache();
  clearGalaxyCache();
  clearSystemCatalogCache();
  clearRenderCaches();
  regionCache.clear();
  industryCache.clear();
}
