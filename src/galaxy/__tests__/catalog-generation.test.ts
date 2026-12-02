import { describe, expect, it } from "vitest";
import { getUniverseSector } from "../../universe/sectors";
import { generateGalaxyDetail } from "../generateGalaxy";
import { getSystemCatalog } from "../systemCatalog";

const detail = generateGalaxyDetail(getUniverseSector(0, 0, 42077).galaxies[0]);

describe("catalog galaxy generation", () => {
  it("publishes a finite total and no decorative star field", () => {
    expect(detail.catalogTotal).toBe(getSystemCatalog(detail).total);
    expect(detail.starField).toHaveLength(0);
    expect(detail.systems.length).toBeGreaterThan(0);
    expect(detail.systems.length).toBeLessThanOrEqual(512);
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
});
