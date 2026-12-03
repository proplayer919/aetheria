import { describe, expect, it } from "vitest";
import { getUniverseSector } from "../../universe/sectors";
import { generateGalaxyDetail } from "../generateGalaxy";
import { getSystemCatalog } from "../systemCatalog";

describe("catalog performance", () => {
  it("answers view queries without scanning the catalog", () => {
    const detail = generateGalaxyDetail(getUniverseSector(0, 0, 42077).galaxies[0]);
    const catalog = getSystemCatalog(detail);
    for (const zoom of [1, 8, 64, 512]) {
      const start = performance.now();
      const stubs = catalog.systemsInView({
        centreX: 40, centreY: 20, halfWidth: 200 / zoom, halfHeight: 200 / zoom, zoom, budget: 6000,
      });
      expect(stubs.length).toBeLessThanOrEqual(6000);
      expect(performance.now() - start).toBeLessThan(250);
    }
  });

  it("resolves one deep system without generating the galaxy", () => {
    const detail = generateGalaxyDetail(getUniverseSector(0, 0, 42077).galaxies[0]);
    const catalog = getSystemCatalog(detail);
    const start = performance.now();
    expect(catalog.resolveSystem(catalog.total - 7)).not.toBeNull();
    expect(performance.now() - start).toBeLessThan(250);
  });
});
