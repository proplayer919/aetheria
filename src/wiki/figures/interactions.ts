import type { HoverTarget } from "../../types";
import { encodePath, type WikiEntityId } from "../ids";

export function findFigureTarget(
  targets: readonly HoverTarget[],
  x: number,
  y: number,
): HoverTarget | null {
  let closest: HoverTarget | null = null;
  let closestDistance = Number.POSITIVE_INFINITY;
  for (const target of targets) {
    const distance = Math.hypot(target.x - x, target.y - y);
    if (distance <= target.radius && distance < closestDistance) {
      closest = target;
      closestDistance = distance;
    }
  }
  return closest;
}

export function figureTargetPath(owner: WikiEntityId, target: HoverTarget): string | null {
  if (owner.kind === "universe" || owner.kind === "intergalactic-space") {
    if (target.type === "galaxy" && target.galaxyMeta) {
      return encodePath({
        kind: "galaxy",
        universeSeed: owner.universeSeed,
        sx: target.galaxyMeta.sectorX,
        sy: target.galaxyMeta.sectorY,
        index: target.galaxyMeta.indexInSector,
      });
    }
    if (target.type === "galacticCluster" && target.sectorX !== undefined && target.sectorY !== undefined) {
      return encodePath({
        kind: "galactic-cluster",
        universeSeed: owner.universeSeed,
        sx: target.sectorX,
        sy: target.sectorY,
      });
    }
    if (
      target.type === "filament" &&
      target.sectorX !== undefined &&
      target.sectorY !== undefined &&
      target.filamentAxis
    ) {
      return encodePath({
        kind: "filament",
        universeSeed: owner.universeSeed,
        sx: target.sectorX,
        sy: target.sectorY,
        axis: target.filamentAxis,
      });
    }
    return null;
  }
  if (target.id === undefined) return null;

  if ((owner.kind === "galaxy" || owner.kind === "cluster") && target.type === "system") {
    return encodePath({
      kind: "system",
      universeSeed: owner.universeSeed,
      sx: owner.sx,
      sy: owner.sy,
      index: owner.index,
      systemId: target.id,
    });
  }

  if (owner.kind === "planet") {
    if (target.type === "biome") {
      return encodePath({ ...owner, kind: "biome", biomeId: target.id });
    }
    if (target.type === "mineral") {
      return encodePath({ ...owner, kind: "mineral", mineralId: target.id });
    }
    if (target.type === "settlement") {
      return encodePath({ ...owner, kind: "settlement", settlementId: target.id });
    }
    return null;
  }

  if (owner.kind === "biome") {
    const planet = {
      universeSeed: owner.universeSeed,
      sx: owner.sx,
      sy: owner.sy,
      index: owner.index,
      systemId: owner.systemId,
      planetId: owner.planetId,
    };
    if (target.type === "strataMineral" || target.type === "mineral") {
      return encodePath({ ...planet, kind: "mineral", mineralId: target.id });
    }
    if (target.type === "fauna" && target.speciesKind) {
      return encodePath({
        ...planet,
        kind: "species",
        speciesKind: target.speciesKind,
        speciesId: target.id,
      });
    }
    if (target.type === "settlement") {
      return encodePath({ ...planet, kind: "settlement", settlementId: target.id });
    }
    return null;
  }

  if (owner.kind === "settlement" && target.type === "building") {
    return encodePath({ ...owner, kind: "building", buildingId: target.id });
  }

  if (owner.kind !== "system") return null;

  const galaxy = {
    universeSeed: owner.universeSeed,
    sx: owner.sx,
    sy: owner.sy,
    index: owner.index,
    systemId: owner.systemId,
  };
  if (target.type === "star") {
    return encodePath({ ...galaxy, kind: "star", starId: target.id });
  }
  if (target.type === "planet") {
    return encodePath({ ...galaxy, kind: "planet", planetId: target.id });
  }
  if (target.type === "moon" && target.planetId !== undefined) {
    return encodePath({ ...galaxy, kind: "moon", planetId: target.planetId, moonId: target.id });
  }
  return null;
}
