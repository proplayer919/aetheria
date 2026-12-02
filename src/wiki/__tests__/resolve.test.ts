import { describe, expect, it } from "vitest";
import { encodePath, parsePath } from "../ids";
import { clearWikiCaches, resolveEntity } from "../resolve";

function resolve(path: string) {
  const id = parsePath(path);
  if (!id || !("universeSeed" in id)) throw new Error("not an entity path");
  return resolveEntity(id);
}

function firstSettledWorldPaths(): { settlement: string; building: string } {
  const galaxy = resolve("42077/g/0/0/0");
  if (!galaxy?.galaxy || galaxy.id.kind !== "galaxy") throw new Error("expected galaxy data");
  for (const system of galaxy.galaxy.systems) {
    for (const planet of system.planets) {
      if (planet.isBelt || planet.cartography.settlements.length === 0) continue;
      const settlement = planet.cartography.settlements[0];
      const address = { ...galaxy.id, systemId: system.id, planetId: planet.id };
      return {
        settlement: encodePath({ ...address, kind: "settlement", settlementId: settlement.id }),
        building: encodePath({
          ...address,
          kind: "building",
          settlementId: settlement.id,
          buildingId: settlement.buildings[0].id,
        }),
      };
    }
  }
  throw new Error("expected a settled world");
}

describe("resolveEntity", () => {
  it("resolves a deep planet link in an unvisited galaxy", () => {
    clearWikiCaches();
    const planet = resolve("42077/g/0/0/0/sys/0/pl/0");
    expect(planet?.id.kind).toBe("planet");
    expect(planet?.title.length).toBeGreaterThan(0);
    expect(planet?.galaxy?.systems.length).toBe(220);
    expect(planet?.parent?.kind).toBe("system");
  });

  it("keeps the path universe seed authoritative", () => {
    const oldUniverse = resolve("42077/g/0/0/0");
    const otherUniverse = resolve("9134/g/0/0/0");
    expect(oldUniverse?.title).not.toBe(otherUniverse?.title);
    expect(oldUniverse?.galaxy?.meta.seed).not.toBe(otherUniverse?.galaxy?.meta.seed);
  });

  it("resolves every entity family", () => {
    const settled = firstSettledWorldPaths();
    const paths = [
      "42077/sector/0/0",
      "42077/g/0/0/0",
      "42077/g/0/0/0/cluster/0",
      "42077/g/0/0/0/region/cradle-sector",
      "42077/g/0/0/0/sys/0",
      "42077/g/0/0/0/sys/0/star/0",
      "42077/g/0/0/0/sys/0/pl/0",
      "42077/g/0/0/0/sys/0/pl/0/moon/0",
      "42077/g/0/0/0/sys/0/pl/0/biome/0",
      settled.settlement,
      settled.building,
      "42077/g/0/0/0/sys/0/pl/0/geo",
      "42077/g/0/0/0/sys/0/pl/0/geo/rock/0",
      "42077/g/0/0/0/sys/0/pl/0/geo/min/0",
      "42077/g/0/0/0/sys/0/pl/0/moon/0/geo/rock/0",
      "42077/g/0/0/0/sys/0/pl/0/moon/0/geo/min/0",
      "42077/g/0/0/0/sys/0/pl/2/sp/producer/0",
      "42077/g/0/0/0/race/0",
      "42077/g/0/0/0/culture/0",
      "42077/g/0/0/0/gov/0",
      "42077/g/0/0/0/arch/0",
      "42077/g/0/0/0/cur/0",
      "42077/g/0/0/0/lang/0",
    ];
    for (const path of paths) expect(resolve(path), path).not.toBeNull();
  });

  it("uses the nearest canonical parent for nested entities", () => {
    const settled = firstSettledWorldPaths();
    expect(resolve("42077/g/0/0/0")?.parent?.kind).toBe("sector");
    expect(resolve("42077/g/0/0/0/sys/0")?.parent?.kind).toBe("galaxy");
    expect(resolve(settled.building)?.parent?.kind).toBe("settlement");
    expect(resolve("42077/g/0/0/0/sys/0/pl/0/geo/min/0")?.parent?.kind).toBe("geology");
    expect(resolve("42077/g/0/0/0/sys/0/pl/0/moon/0/geo/min/0")?.parent?.kind).toBe("moon");
    expect(resolve("42077/g/0/0/0/lang/0")?.parent?.kind).toBe("culture");
  });

  it("returns null for missing IDs", () => {
    expect(resolve("42077/g/0/0/99")).toBeNull();
    expect(resolve("42077/g/0/0/0/sys/99999")).toBeNull();
  });

  it("is deterministic", () => {
    expect(resolve("42077/g/0/0/0/sys/0/pl/0")).toEqual(resolve("42077/g/0/0/0/sys/0/pl/0"));
  });

  it("rejects inner entities of a belt planet", () => {
    expect(resolve("42077/g/0/0/0/sys/12/pl/3")).not.toBeNull();
    expect(resolve("42077/g/0/0/0/sys/12/pl/3/geo/min/0")).toBeNull();
  });
});
