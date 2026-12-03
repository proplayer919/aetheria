import { describe, expect, it } from "vitest";
import { getSystemCatalog } from "../../galaxy/systemCatalog";
import { encodePath, parsePath } from "../ids";
import { clearWikiCaches, resolveEntity } from "../resolve";

function resolve(path: string) {
  const id = parsePath(path);
  if (!id || !("universeSeed" in id)) throw new Error("not an entity path");
  return resolveEntity(id);
}

function sampledSystems(detail: NonNullable<ReturnType<typeof resolve>>["galaxy"]) {
  if (!detail) return [];
  const catalog = getSystemCatalog(detail);
  return catalog
    .sample(64)
    .map((id) => catalog.resolveSystem(id))
    .filter((system): system is NonNullable<typeof system> => system !== null);
}

function firstBeltPlanetPath(): string {
  const galaxy = resolve("42077/g/0/0/0");
  if (!galaxy?.galaxy || galaxy.id.kind !== "galaxy") throw new Error("expected galaxy data");
  for (const system of sampledSystems(galaxy.galaxy)) {
    for (const planet of system.planets) {
      if (planet.isBelt) {
        return encodePath({ ...galaxy.id, kind: "planet", systemId: system.id, planetId: planet.id });
      }
    }
  }
  throw new Error("expected a belt planet");
}

function firstBiospherePlanetPath(): string {
  const galaxy = resolve("42077/g/0/0/0");
  if (!galaxy?.galaxy || galaxy.id.kind !== "galaxy") throw new Error("expected galaxy data");
  for (const system of sampledSystems(galaxy.galaxy)) {
    for (const planet of system.planets) {
      if (!planet.isBelt && planet.ecology.hasBiosphere && planet.ecology.producers.length > 0) {
        return encodePath({ ...galaxy.id, kind: "planet", systemId: system.id, planetId: planet.id });
      }
    }
  }
  throw new Error("expected a biosphere planet");
}

function firstMoonPlanetPath(): string {
  const galaxy = resolve("42077/g/0/0/0");
  if (!galaxy?.galaxy || galaxy.id.kind !== "galaxy") throw new Error("expected galaxy data");
  for (const system of sampledSystems(galaxy.galaxy)) {
    for (const planet of system.planets) {
      if (!planet.isBelt && planet.moons.length > 0) {
        return encodePath({ ...galaxy.id, kind: "planet", systemId: system.id, planetId: planet.id });
      }
    }
  }
  throw new Error("expected a planet with moons");
}

function firstSettledWorldPaths(): { settlement: string; building: string } {
  const galaxy = resolve("42077/g/0/0/0");
  if (!galaxy?.galaxy || galaxy.id.kind !== "galaxy") throw new Error("expected galaxy data");
  for (const system of sampledSystems(galaxy.galaxy)) {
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
    expect(planet?.galaxy?.catalogTotal).toBeGreaterThan(0);
    expect(planet?.parent?.kind).toBe("system");
  });

  it("resolves a high catalog system ID without scanning systems", () => {
    clearWikiCaches();
    const galaxy = resolve("42077/g/0/0/0");
    const total = galaxy!.galaxy!.catalogTotal;
    const systemId = total - 1;
    const system = resolve(`42077/g/0/0/0/sys/${systemId}`);
    expect(system?.id.kind).toBe("system");
    expect(system?.payload).toMatchObject({ id: systemId });
    expect(system?.parent?.kind).toBe("galaxy");
  });

  it("returns null outside the catalog", () => {
    const total = resolve("42077/g/0/0/0")!.galaxy!.catalogTotal;
    expect(resolve(`42077/g/0/0/0/sys/${total}`)).toBeNull();
  });

  it("keeps the path universe seed authoritative", () => {
    const oldUniverse = resolve("42077/g/0/0/0");
    const otherUniverse = resolve("9134/g/0/0/0");
    expect(oldUniverse?.title).not.toBe(otherUniverse?.title);
    expect(oldUniverse?.galaxy?.meta.seed).not.toBe(otherUniverse?.galaxy?.meta.seed);
  });

  it("resolves every entity family", () => {
    const settled = firstSettledWorldPaths();
    const moonPlanet = firstMoonPlanetPath();
    const bioPlanet = firstBiospherePlanetPath();
    const paths = [
      "42077/sector/0/0",
      "42077/g/0/0/0",
      "42077/g/0/0/0/cluster/0",
      "42077/g/0/0/0/region/galactic-bulge",
      "42077/g/0/0/0/sys/0",
      "42077/g/0/0/0/sys/0/star/0",
      "42077/g/0/0/0/sys/0/pl/0",
      `${moonPlanet}/moon/0`,
      "42077/g/0/0/0/sys/0/pl/0/biome/0",
      settled.settlement,
      settled.building,
      "42077/g/0/0/0/sys/0/pl/0/geo",
      "42077/g/0/0/0/sys/0/pl/0/geo/rock/0",
      "42077/g/0/0/0/sys/0/pl/0/geo/min/0",
      `${moonPlanet}/moon/0/geo/rock/0`,
      `${moonPlanet}/moon/0/geo/min/0`,
      `${bioPlanet}/sp/producer/0`,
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
    const moonPlanet = firstMoonPlanetPath();
    expect(resolve("42077/g/0/0/0")?.parent?.kind).toBe("sector");
    expect(resolve("42077/g/0/0/0/sys/0")?.parent?.kind).toBe("galaxy");
    expect(resolve(settled.building)?.parent?.kind).toBe("settlement");
    expect(resolve("42077/g/0/0/0/sys/0/pl/0/geo/min/0")?.parent?.kind).toBe("geology");
    expect(resolve(`${moonPlanet}/moon/0/geo/min/0`)?.parent?.kind).toBe("moon");
    expect(resolve("42077/g/0/0/0/lang/0")?.parent?.kind).toBe("culture");
  });

  it("returns null for missing IDs", () => {
    const total = resolve("42077/g/0/0/0")!.galaxy!.catalogTotal;
    expect(resolve("42077/g/0/0/99")).toBeNull();
    expect(resolve(`42077/g/0/0/0/sys/${total}`)).toBeNull();
  });

  it("is deterministic", () => {
    expect(resolve("42077/g/0/0/0/sys/0/pl/0")).toEqual(resolve("42077/g/0/0/0/sys/0/pl/0"));
  });

  it("rejects inner entities of a belt planet", () => {
    const beltPath = firstBeltPlanetPath();
    expect(resolve(beltPath)).not.toBeNull();
    expect(resolve(`${beltPath}/geo/min/0`)).toBeNull();
  });
});
