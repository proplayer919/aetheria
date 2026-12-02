import type { ExplorerState, Scale } from "../../types";
import { encodePath } from "../ids";
import { UNIVERSE_SECTOR_SIZE } from "../../universe/sectors";
import type { FigureSpec } from "../content/types";
import type { ResolvedEntity } from "../resolve";

const LEAD_SIZE = { width: 720, height: 405 };
const SECONDARY_SIZE = { width: 640, height: 360 };

function figure(
  entity: ResolvedEntity,
  kind: FigureSpec["kind"],
  size: typeof LEAD_SIZE | typeof SECONDARY_SIZE,
  description: string,
): FigureSpec {
  return {
    entityPath: encodePath(entity.id),
    kind,
    ...size,
    alt: `${description} for ${entity.title}`,
    caption: `${description} of ${entity.title}.`,
  };
}

export function figureSpecsForEntity(entity: ResolvedEntity): FigureSpec[] {
  switch (entity.id.kind) {
    case "galaxy":
      return [figure(entity, "galaxy", LEAD_SIZE, "Galaxy structure figure")];
    case "cluster":
      return [figure(entity, "cluster", LEAD_SIZE, "Star cluster figure")];
    case "system":
      return [figure(entity, "system", LEAD_SIZE, "Orbital diagram")];
    case "planet":
      if ("isBelt" in entity.payload && entity.payload.isBelt) return [];
      return [
        figure(entity, "planet-map", LEAD_SIZE, "Surface map"),
        figure(entity, "planet-globe", SECONDARY_SIZE, "Orbital globe view"),
      ];
    case "biome":
      return [figure(entity, "biome", LEAD_SIZE, "Biome terrain map")];
    case "settlement":
      return [figure(entity, "settlement", LEAD_SIZE, "Settlement plan")];
    case "geology":
      return [figure(entity, "geology", SECONDARY_SIZE, "Geological strata diagram")];
    case "mineral":
      return [figure(entity, "mineral", SECONDARY_SIZE, "Mineral crystal diagram")];
    case "species":
      return [figure(entity, "species", SECONDARY_SIZE, "Trophic position diagram")];
    case "language":
      return [figure(entity, "language", SECONDARY_SIZE, "Phoneme inventory diagram")];
    default:
      return [];
  }
}

export function figureDataUrlForSvg(svg: string): string {
  return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
}

function fitZoom(width: number, height: number, radius: number): number {
  return Math.min(width, height) / (radius * 2) * 0.88;
}

function figureScale(kind: FigureSpec["kind"]): Scale | null {
  switch (kind) {
    case "universe":
      return "universe";
    case "galaxy":
    case "cluster":
      return "galaxy";
    case "system":
      return "system";
    case "planet-map":
    case "planet-globe":
      return "planet";
    case "biome":
      return "biome";
    case "settlement":
      return "settlement";
    default:
      return null;
  }
}

function canvasFigureKind(entity: ResolvedEntity): FigureSpec["kind"] | null {
  switch (entity.id.kind) {
    case "universe":
    case "intergalactic-space":
      return "universe";
    case "galaxy":
      return "galaxy";
    case "cluster":
      return "cluster";
    case "system":
      return "system";
    case "planet":
      return "planet-map";
    case "biome":
      return "biome";
    case "settlement":
      return "settlement";
    default:
      return null;
  }
}

function buildState(
  entity: ResolvedEntity,
  kind: FigureSpec["kind"],
  width: number,
  height: number,
): ExplorerState | null {
  const galaxy = entity.galaxy;
  const scale = figureScale(kind);
  if (!galaxy || !scale) return null;

  const cluster = kind === "cluster" && entity.id.kind === "cluster"
    ? galaxy.clusters[entity.id.clusterId]
    : null;
  if (kind === "cluster" && !cluster) return null;

  const systemId = "systemId" in entity.id ? entity.id.systemId : null;
  let systemIndex = systemId === null
    ? 0
    : galaxy.systems.findIndex((system) => system.id === systemId);
  if (cluster) {
    systemIndex = galaxy.systems.reduce((closestIndex, system, index) => {
      const closest = galaxy.systems[closestIndex];
      return Math.hypot(system.x - cluster.x, system.y - cluster.y) <
        Math.hypot(closest.x - cluster.x, closest.y - cluster.y)
        ? index
        : closestIndex;
    }, 0);
  }
  if (systemIndex < 0) return null;
  const system = galaxy.systems[systemIndex];

  const planetId = "planetId" in entity.id ? entity.id.planetId : null;
  const planetIndex = planetId === null
    ? 0
    : system.planets.findIndex((planet) => planet.id === planetId);
  if (planetIndex < 0) return null;
  const planet = system.planets[planetIndex];

  const biomeId = "biomeId" in entity.id ? entity.id.biomeId : null;
  const biomeIndex =
    biomeId === null || planet.isBelt
      ? 0
      : planet.cartography.biomes.findIndex((biome) => biome.id === biomeId);
  if (biomeIndex < 0) return null;

  const settlementId = "settlementId" in entity.id ? entity.id.settlementId : null;
  const settlementIndex =
    settlementId === null || planet.isBelt
      ? 0
      : planet.cartography.settlements.findIndex((settlement) => settlement.id === settlementId);
  if (settlementIndex < 0) return null;

  let zoom = 1;
  let cameraX = 0;
  let cameraY = 0;
  if (kind === "galaxy") {
    zoom = fitZoom(width, height, galaxy.worldRadius);
  } else if (kind === "cluster" && cluster) {
    zoom = fitZoom(width, height, cluster.radius);
    cameraX = -cluster.x * zoom;
    cameraY = -cluster.y * zoom;
  } else if (kind === "system") {
    const outerOrbit = Math.max(0, ...system.planets.map((candidate) => candidate.orbitAu));
    const orbitRadius = 42 + Math.pow(Math.max(0.01, outerOrbit), 0.58) * 56;
    zoom = fitZoom(width, height, orbitRadius);
  } else if (kind === "universe") {
    zoom = 0.52;
    if (entity.id.kind === "intergalactic-space") {
      cameraX = -(entity.id.sx + 0.5) * UNIVERSE_SECTOR_SIZE * zoom;
      cameraY = -(entity.id.sy + 0.5) * UNIVERSE_SECTOR_SIZE * zoom;
    }
  }

  const camera = { x: cameraX, y: cameraY, zoom };
  const state: ExplorerState = {
    masterSeed: entity.id.universeSeed,
    scale,
    planetRenderMode: kind === "planet-globe" ? "globe" : "map",
    activeTab: "overview",
    activeGalaxyMeta: galaxy.meta,
    galaxy,
    selectedRaceId: "raceId" in entity.id ? entity.id.raceId : system.raceId ?? 0,
    selectedCultureId: "cultureId" in entity.id ? entity.id.cultureId : system.cultureId ?? 0,
    selectedSystemId: systemIndex,
    selectedPlanetId: planetIndex,
    selectedBiomeId: biomeIndex,
    selectedSettlementId: settlementIndex,
    selectedBuildingId: "buildingId" in entity.id ? entity.id.buildingId : 0,
    translatorInput: "",
    planetRotation: kind === "planet-globe" ? { x: 0, y: 0 } : undefined,
    animating: false,
    simTime: 0,
    camera,
    targetCamera: { ...camera },
    zoomAnchorScreen: null,
    isDragging: false,
    dragStart: { x: 0, y: 0 },
    dragMoved: false,
    hoverTargets: [],
    mousePos: { x: 0, y: 0 },
  };
  return state;
}

export function buildFigureState(entity: ResolvedEntity): ExplorerState | null {
  const kind = canvasFigureKind(entity);
  if (!kind) return null;
  return buildState(entity, kind, LEAD_SIZE.width, LEAD_SIZE.height);
}

export function buildFigureStateForSpec(
  entity: ResolvedEntity,
  spec: FigureSpec,
): ExplorerState | null {
  return buildState(entity, spec.kind, spec.width, spec.height);
}
