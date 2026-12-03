import { describe, it } from "vitest";
import { getUniverseSector } from "../../universe/sectors";
import { generateGalaxyDetail } from "../../galaxy/generateGalaxy";
import { getSystemCatalog } from "../../galaxy/systemCatalog";

describe("lod probe", () => {
  it("prints counts", () => {
    const detail = generateGalaxyDetail(getUniverseSector(0, 0, 42077).galaxies[0]!);
    const catalog = getSystemCatalog(detail);
    const W = 720;
    const H = 405;
    const fit = Math.min(W, H) / (detail.worldRadius * 2) * 0.88;
    for (const scale of [1, 2, 4, 8, 12]) {
      const zoom = fit * scale;
      const budget = zoom < 1.5 ? 6000 : zoom < 4 ? 3000 : 1200;
      const stubs = catalog.systemsInView({
        centreX: 0, centreY: 0, halfWidth: W / (2 * zoom), halfHeight: H / (2 * zoom), zoom, budget,
      });
      console.log("scale", scale, "zoom", zoom.toFixed(3), "budget", budget, "stubs", stubs.length);
    }
    for (const zoom of [0.287, 1, 8, 64, 512]) {
      const stubs = catalog.systemsInView({
        centreX: 0, centreY: 0, halfWidth: 200 / zoom, halfHeight: 200 / zoom, zoom, budget: 6000,
      });
      console.log("direct zoom", zoom, "stubs", stubs.length);
    }
  }, 120000);
});
