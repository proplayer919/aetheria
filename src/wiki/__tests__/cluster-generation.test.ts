import { describe, expect, it } from "vitest";
import { generateGalaxyDetail } from "../../galaxy/generateGalaxy";
import { getSystemCatalog } from "../../galaxy/systemCatalog";
import { getUniverseSector } from "../../universe/sectors";

describe("star cluster placement", () => {
  it("anchors cluster centers on catalog systems and includes members", () => {
    const meta = getUniverseSector(0, 0, 42077).galaxies[0];
    if (!meta) throw new Error("expected a generated galaxy");
    const galaxy = generateGalaxyDetail(meta);
    const catalog = getSystemCatalog(galaxy);

    expect(galaxy.clusters).toHaveLength(24);
    for (const cluster of galaxy.clusters) {
      const nearestId = catalog.nearestSystems(cluster.x, cluster.y, 1, galaxy.worldRadius * 2)[0];
      const nearest = nearestId === undefined ? null : catalog.stub(nearestId);
      expect(nearest?.x).toBe(cluster.x);
      expect(nearest?.y).toBe(cluster.y);
      expect(cluster.sampleSystemIds!.length).toBeGreaterThan(0);
      for (const id of cluster.sampleSystemIds!) {
        const stub = catalog.stub(id);
        expect(stub).not.toBeNull();
        expect(Math.hypot(stub!.x - cluster.x, stub!.y - cluster.y)).toBeLessThanOrEqual(cluster.radius);
      }
    }
  });
});
