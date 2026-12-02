import { describe, expect, it } from "vitest";
import type { HoverTarget } from "../../types";
import { encodePath, type WikiEntityId } from "../ids";
import { findFigureTarget, figureTargetPath } from "../figures/interactions";
import { getUniverseSector } from "../../universe/sectors";

describe("figure interactions", () => {
  it("chooses the nearest map target within its hit radius", () => {
    const targets: HoverTarget[] = [
      { type: "planet", id: 2, x: 25, y: 25, radius: 16, title: "Planet", sub: "" },
      { type: "star", id: 0, x: 20, y: 20, radius: 16, title: "Star", sub: "" },
    ];
    expect(findFigureTarget(targets, 21, 21)?.type).toBe("star");
    expect(findFigureTarget(targets, 60, 60)).toBeNull();
  });

  it("maps galaxy, star-system, planet, and moon targets to their article paths", () => {
    const galaxy: Extract<WikiEntityId, { kind: "galaxy" }> = {
      kind: "galaxy", universeSeed: 42077, sx: 0, sy: 0, index: 0,
    };
    const system: Extract<WikiEntityId, { kind: "system" }> = {
      ...galaxy, kind: "system", systemId: 12,
    };
    const planet: Extract<WikiEntityId, { kind: "planet" }> = {
      ...system, kind: "planet", planetId: 3,
    };
    const settlement: Extract<WikiEntityId, { kind: "settlement" }> = {
      ...planet, kind: "settlement", settlementId: 6,
    };
    const target = (type: HoverTarget["type"], id: number, planetId?: number): HoverTarget => ({
      type, id, planetId, x: 0, y: 0, radius: 1, title: "", sub: "",
    });

    expect(figureTargetPath(galaxy, target("system", 12))).toBe(
      encodePath({ ...galaxy, kind: "system", systemId: 12 }),
    );
    const cluster: Extract<WikiEntityId, { kind: "cluster" }> = {
      ...galaxy, kind: "cluster", clusterId: 0,
    };
    expect(figureTargetPath(cluster, target("system", 12))).toBe(
      encodePath({ ...galaxy, kind: "system", systemId: 12 }),
    );
    expect(figureTargetPath(system, target("star", 1))).toBe(
      encodePath({ ...system, kind: "star", starId: 1 }),
    );
    expect(figureTargetPath(system, target("planet", 3))).toBe(
      encodePath({ ...system, kind: "planet", planetId: 3 }),
    );
    expect(figureTargetPath(system, target("moon", 2, 3))).toBe(
      encodePath({ ...system, kind: "moon", planetId: 3, moonId: 2 }),
    );
    expect(figureTargetPath(planet, target("biome", 4))).toBe(
      encodePath({ ...planet, kind: "biome", biomeId: 4 }),
    );
    expect(figureTargetPath(planet, target("mineral", 5))).toBe(
      encodePath({ ...planet, kind: "mineral", mineralId: 5 }),
    );
    expect(figureTargetPath(planet, target("settlement", 6))).toBe(
      encodePath({ ...planet, kind: "settlement", settlementId: 6 }),
    );
    const biome: Extract<WikiEntityId, { kind: "biome" }> = {
      ...planet, kind: "biome", biomeId: 4,
    };
    expect(figureTargetPath(biome, target("strataMineral", 2))).toBe(
      encodePath({ ...planet, kind: "mineral", mineralId: 2 }),
    );
    expect(figureTargetPath(biome, {
      ...target("fauna", 0),
      speciesKind: "prey",
    })).toBe(encodePath({ ...planet, kind: "species", speciesKind: "prey", speciesId: 0 }));
    expect(figureTargetPath(biome, target("settlement", 6))).toBe(
      encodePath({ ...planet, kind: "settlement", settlementId: 6 }),
    );
    expect(figureTargetPath(settlement, target("building", 7))).toBe(
      encodePath({ ...settlement, kind: "building", buildingId: 7 }),
    );
  });

  it("maps universe galaxy, cluster, and filament hover targets to article paths", () => {
    const universe: WikiEntityId = { kind: "universe", universeSeed: 42077 };
    const galaxy = getUniverseSector(0, 0, 42077).galaxies[0];
    if (!galaxy) throw new Error("expected a generated galaxy");

    expect(figureTargetPath(universe, {
      type: "galaxy",
      galaxyMeta: galaxy,
      x: 0,
      y: 0,
      radius: 1,
      title: galaxy.name,
      sub: "",
    })).toBe(encodePath({
      kind: "galaxy",
      universeSeed: 42077,
      sx: galaxy.sectorX,
      sy: galaxy.sectorY,
      index: galaxy.indexInSector,
    }));

    expect(figureTargetPath(universe, {
      type: "galacticCluster",
      sectorX: 2,
      sectorY: -1,
      x: 0,
      y: 0,
      radius: 1,
      title: "",
      sub: "",
    })).toBe("42077/gcluster/2/-1");

    expect(figureTargetPath(universe, {
      type: "filament",
      sectorX: 2,
      sectorY: -1,
      filamentAxis: "north",
      x: 0,
      y: 0,
      radius: 1,
      title: "",
      sub: "",
    })).toBe("42077/filament/2/-1/north");
  });
});
