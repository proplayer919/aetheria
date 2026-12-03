import { describe, expect, it } from "vitest";
import { getUniverseSector } from "../../universe/sectors";
import { clearGalaxyCache, generateGalaxyDetail } from "../generateGalaxy";
import { getSystemCatalog } from "../systemCatalog";

const detail = generateGalaxyDetail(getUniverseSector(0, 0, 42077).galaxies[0]);

describe("catalog galaxy generation", () => {
  it("publishes a finite total and no fixed system array", () => {
    expect(detail.catalogTotal).toBe(getSystemCatalog(detail).total);
    expect("starField" in detail).toBe(false);
    expect("systems" in detail).toBe(false);
  });

  it("gives every living race a resolvable habitable home", () => {
    const catalog = getSystemCatalog(detail);
    for (const race of detail.races) {
      if (race.extinct) {
        expect(race.homeSystemId).toBeNull();
        continue;
      }
      expect(race.homeSystemId).not.toBeNull();
      const system = catalog.resolveSystem(race.homeSystemId!);
      expect(system).not.toBeNull();
      const home = system!.planets.find((planet) => !planet.isBelt && planet.hasBiosphere);
      expect(home).toBeDefined();
      expect(race.homePlanetId).toBe(home!.id);
    }
  });

  it("bounds every culture sample and count", () => {
    const catalog = getSystemCatalog(detail);
    for (const culture of detail.cultures) {
      expect(culture.systemCount).toBeGreaterThanOrEqual(0);
      expect(culture.sampleSystemIds.length).toBeLessThanOrEqual(32);
      for (const id of culture.sampleSystemIds) expect(catalog.resolveSystem(id)).not.toBeNull();
    }
  });

  it("places clusters deterministically and bounds their members", () => {
    expect(detail.clusters).toHaveLength(24);
    for (const cluster of detail.clusters) {
      expect(cluster.memberCount).toBeGreaterThanOrEqual(0);
      expect(cluster.sampleSystemIds!.length).toBeLessThanOrEqual(16);
    }
    expect(generateGalaxyDetail(getUniverseSector(0, 0, 42077).galaxies[0]).clusters).toEqual(detail.clusters);
  });

  it("clears the catalog with the galaxy cache", () => {
    const meta = getUniverseSector(0, 0, 42077).galaxies[0];
    const first = generateGalaxyDetail(meta);
    const firstCatalog = getSystemCatalog(first);
    clearGalaxyCache();
    const second = generateGalaxyDetail(meta);
    expect(second).not.toBe(first);
    expect(getSystemCatalog(second)).not.toBe(firstCatalog);
  });
});
