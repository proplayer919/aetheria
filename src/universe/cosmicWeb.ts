import { getUniverseSector } from "./sectors";
import type { GalaxyMeta, UniverseSector } from "../types";

export type FilamentAxis = "east" | "north";

export interface GalacticCluster {
  sector: UniverseSector;
  name: string;
  galaxies: GalaxyMeta[];
}

export interface GalacticFilament {
  name: string;
  axis: FilamentAxis;
  start: UniverseSector;
  end: UniverseSector;
}

export interface IntergalacticRegion {
  universeSeed: number;
  centerSx: number;
  centerSy: number;
  sectors: UniverseSector[];
  clusters: GalacticCluster[];
  filaments: GalacticFilament[];
}

export function galacticCluster(seed: number, sx: number, sy: number): GalacticCluster {
  const sector = getUniverseSector(sx, sy, seed);
  return {
    sector,
    name: `Galactic Cluster ${sx}, ${sy}`,
    galaxies: sector.galaxies,
  };
}

export function intergalacticFilament(
  seed: number,
  sx: number,
  sy: number,
  axis: FilamentAxis,
): GalacticFilament {
  const start = getUniverseSector(sx, sy, seed);
  const end = axis === "east"
    ? getUniverseSector(sx + 1, sy, seed)
    : getUniverseSector(sx, sy + 1, seed);
  return {
    name: axis === "east"
      ? `Filament ${sx}, ${sy} to ${sx + 1}, ${sy}`
      : `Filament ${sx}, ${sy} to ${sx}, ${sy + 1}`,
    axis,
    start,
    end,
  };
}

export function intergalacticRegion(
  seed: number,
  centerSx: number,
  centerSy: number,
  radius = 1,
): IntergalacticRegion {
  const sectors: UniverseSector[] = [];
  for (let sy = centerSy - radius; sy <= centerSy + radius; sy++) {
    for (let sx = centerSx - radius; sx <= centerSx + radius; sx++) {
      sectors.push(getUniverseSector(sx, sy, seed));
    }
  }
  const populatedSectors = sectors.filter((sector) => sector.galaxies.length > 0);
  const populatedKeys = new Set(populatedSectors.map((sector) => `${sector.sx},${sector.sy}`));
  const clusters = populatedSectors.map((sector) => galacticCluster(seed, sector.sx, sector.sy));
  const filaments = populatedSectors.flatMap((sector) =>
    (["east", "north"] as const)
      .filter((axis) => {
        const sx = sector.sx + Number(axis === "east");
        const sy = sector.sy + Number(axis === "north");
        return populatedKeys.has(`${sx},${sy}`);
      })
      .map((axis) => intergalacticFilament(seed, sector.sx, sector.sy, axis)),
  );
  return { universeSeed: seed, centerSx, centerSy, sectors, clusters, filaments };
}
