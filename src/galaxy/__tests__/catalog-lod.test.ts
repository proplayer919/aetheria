import { describe, expect, it } from "vitest";
import { getUniverseSector } from "../../universe/sectors";
import { generateGalaxyDetail } from "../generateGalaxy";
import { getSystemCatalog } from "../systemCatalog";

const detail = generateGalaxyDetail(getUniverseSector(0, 0, 42077).galaxies[0]);
const catalog = getSystemCatalog(detail);

describe("catalog LOD", () => {
  it("draws at most the fit-zoom budget and every point resolves", () => {
    const stubs = catalog.systemsInView({
      centreX: 0, centreY: 0, halfWidth: detail.worldRadius, halfHeight: detail.worldRadius, zoom: 1, budget: 6000,
    });
    expect(stubs.length).toBeLessThanOrEqual(6000);
    expect(stubs.every((stub) => catalog.resolveSystem(stub.systemId))).toBe(true);
  });
  it("keeps a previously visible representative when zooming in", () => {
    const view = { centreX: 0, centreY: 0, halfWidth: 120, halfHeight: 120, zoom: 2, budget: 200 };
    const before = catalog.systemsInView(view);
    const after = catalog.systemsInView({ ...view, zoom: 4 });
    const afterIds = new Set(after.map((stub) => stub.systemId));
    for (const stub of before.slice(0, 8)) {
      expect(afterIds.has(stub.systemId) || Math.abs(stub.x) > 120 || Math.abs(stub.y) > 120).toBe(true);
    }
  });

  it("removes the decorative star field and fixed system array", () => {
    expect("starField" in detail).toBe(false);
    expect("systems" in detail).toBe(false);
  });
});
