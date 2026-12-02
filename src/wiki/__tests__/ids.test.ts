import { describe, expect, it } from "vitest";
import {
  encodePath,
  parsePath,
  slugify,
  type ConceptId,
  type WikiEntityId,
} from "../ids";

const entityCases: Array<{ id: WikiEntityId; path: string }> = [
  { id: { kind: "universe", universeSeed: 42077 }, path: "42077/universe" },
  { id: { kind: "intergalactic-space", universeSeed: 42077, sx: -2, sy: 3 }, path: "42077/intergalactic/-2/3" },
  { id: { kind: "galactic-cluster", universeSeed: 42077, sx: -2, sy: 3 }, path: "42077/gcluster/-2/3" },
  { id: { kind: "filament", universeSeed: 42077, sx: -2, sy: 3, axis: "north" }, path: "42077/filament/-2/3/north" },
  { id: { kind: "sector", universeSeed: 42077, sx: 0, sy: 0 }, path: "42077/sector/0/0" },
  { id: { kind: "galaxy", universeSeed: 42077, sx: 0, sy: 0, index: 0 }, path: "42077/g/0/0/0" },
  {
    id: { kind: "cluster", universeSeed: 42077, sx: 0, sy: 0, index: 0, clusterId: 3 },
    path: "42077/g/0/0/0/cluster/3",
  },
  {
    id: { kind: "region", universeSeed: 42077, sx: 0, sy: 0, index: 0, slug: "orion-spur" },
    path: "42077/g/0/0/0/region/orion-spur",
  },
  {
    id: { kind: "system", universeSeed: 42077, sx: 0, sy: 0, index: 0, systemId: 12 },
    path: "42077/g/0/0/0/sys/12",
  },
  {
    id: { kind: "star", universeSeed: 42077, sx: 0, sy: 0, index: 0, systemId: 12, starId: 0 },
    path: "42077/g/0/0/0/sys/12/star/0",
  },
  {
    id: {
      kind: "planet",
      universeSeed: 42077,
      sx: 0,
      sy: 0,
      index: 0,
      systemId: 12,
      planetId: 3,
    },
    path: "42077/g/0/0/0/sys/12/pl/3",
  },
  {
    id: {
      kind: "moon",
      universeSeed: 42077,
      sx: 0,
      sy: 0,
      index: 0,
      systemId: 12,
      planetId: 3,
      moonId: 1,
    },
    path: "42077/g/0/0/0/sys/12/pl/3/moon/1",
  },
  {
    id: {
      kind: "biome",
      universeSeed: 42077,
      sx: 0,
      sy: 0,
      index: 0,
      systemId: 12,
      planetId: 3,
      biomeId: 2,
    },
    path: "42077/g/0/0/0/sys/12/pl/3/biome/2",
  },
  {
    id: {
      kind: "settlement",
      universeSeed: 42077,
      sx: 0,
      sy: 0,
      index: 0,
      systemId: 12,
      planetId: 3,
      settlementId: 1,
    },
    path: "42077/g/0/0/0/sys/12/pl/3/set/1",
  },
  {
    id: {
      kind: "building",
      universeSeed: 42077,
      sx: 0,
      sy: 0,
      index: 0,
      systemId: 12,
      planetId: 3,
      settlementId: 1,
      buildingId: 4,
    },
    path: "42077/g/0/0/0/sys/12/pl/3/set/1/bld/4",
  },
  {
    id: {
      kind: "geology",
      universeSeed: 42077,
      sx: 0,
      sy: 0,
      index: 0,
      systemId: 12,
      planetId: 3,
    },
    path: "42077/g/0/0/0/sys/12/pl/3/geo",
  },
  {
    id: {
      kind: "rock",
      universeSeed: 42077,
      sx: 0,
      sy: 0,
      index: 0,
      systemId: 12,
      planetId: 3,
      rockId: 0,
    },
    path: "42077/g/0/0/0/sys/12/pl/3/geo/rock/0",
  },
  {
    id: {
      kind: "mineral",
      universeSeed: 42077,
      sx: 0,
      sy: 0,
      index: 0,
      systemId: 12,
      planetId: 3,
      mineralId: 1,
    },
    path: "42077/g/0/0/0/sys/12/pl/3/geo/min/1",
  },
  {
    id: {
      kind: "rock",
      universeSeed: 42077,
      sx: 0,
      sy: 0,
      index: 0,
      systemId: 12,
      planetId: 3,
      moonId: 1,
      rockId: 0,
    },
    path: "42077/g/0/0/0/sys/12/pl/3/moon/1/geo/rock/0",
  },
  {
    id: {
      kind: "mineral",
      universeSeed: 42077,
      sx: 0,
      sy: 0,
      index: 0,
      systemId: 12,
      planetId: 3,
      moonId: 1,
      mineralId: 0,
    },
    path: "42077/g/0/0/0/sys/12/pl/3/moon/1/geo/min/0",
  },
  {
    id: {
      kind: "species",
      universeSeed: 42077,
      sx: 0,
      sy: 0,
      index: 0,
      systemId: 12,
      planetId: 3,
      speciesKind: "predator",
      speciesId: 0,
    },
    path: "42077/g/0/0/0/sys/12/pl/3/sp/predator/0",
  },
  { id: { kind: "race", universeSeed: 42077, sx: 0, sy: 0, index: 0, raceId: 2 }, path: "42077/g/0/0/0/race/2" },
  {
    id: { kind: "culture", universeSeed: 42077, sx: 0, sy: 0, index: 0, cultureId: 1 },
    path: "42077/g/0/0/0/culture/1",
  },
  {
    id: { kind: "language", universeSeed: 42077, sx: 0, sy: 0, index: 0, languageId: 1 },
    path: "42077/g/0/0/0/lang/1",
  },
  {
    id: { kind: "industry", universeSeed: 42077, sx: 0, sy: 0, index: 0, slug: "deep-core-mining" },
    path: "42077/g/0/0/0/industry/deep-core-mining",
  },
  {
    id: { kind: "polity", universeSeed: 42077, sx: 0, sy: 0, index: 0, cultureId: 1 },
    path: "42077/g/0/0/0/gov/1",
  },
  {
    id: { kind: "architecture", universeSeed: 42077, sx: 0, sy: 0, index: 0, cultureId: 1 },
    path: "42077/g/0/0/0/arch/1",
  },
  {
    id: { kind: "currency", universeSeed: 42077, sx: 0, sy: 0, index: 0, currencyId: 0 },
    path: "42077/g/0/0/0/cur/0",
  },
  {
    id: { kind: "reckoning", universeSeed: 42077, sx: 0, sy: 0, index: 0, reckoningId: 1 },
    path: "42077/g/0/0/0/reck/1",
  },
];

const conceptCases: Array<{ id: ConceptId; path: string }> = [
  { id: { kind: "planet-type", slug: "gas-giant" }, path: "concept/planet-type/gas-giant" },
];

describe("wiki ids", () => {
  it("round-trips all entity path forms", () => {
    for (const { id, path } of entityCases) {
      expect(encodePath(id)).toBe(path);
      expect(parsePath(path)).toEqual(id);
    }
  });

  it("round-trips concept paths", () => {
    for (const { id, path } of conceptCases) {
      expect(encodePath(id)).toBe(path);
      expect(parsePath(path)).toEqual(id);
    }
  });

  it("handles required assertions", () => {
    expect(parsePath("42077/g/0/0/0/sys/12/pl/3/moon/1")).toMatchObject({ kind: "moon", moonId: 1 });
    expect(parsePath("concept/planet-type/gas-giant")).toEqual({
      kind: "planet-type",
      slug: "gas-giant",
    });
    expect(parsePath("not/a/path")).toBeNull();
    expect(parsePath("42077/g/0/0")).toBeNull();
    expect(slugify("  Deep-Core   Strip Mine! ")).toBe("deep-core-strip-mine");
  });
});
