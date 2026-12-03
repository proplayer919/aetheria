import { describe, expect, it } from "vitest";
import type { Camera } from "../../types";
import { galaxyCatalogView, galaxyFigureCamera } from "../../render/scales/galaxy";
import { getUniverseSector } from "../../universe/sectors";
import { generateGalaxyDetail } from "../generateGalaxy";
import { getSystemCatalog } from "../systemCatalog";

const detail = generateGalaxyDetail(getUniverseSector(0, 0, 42077).galaxies[0]);
const catalog = getSystemCatalog(detail);

describe("catalog LOD", () => {
  it("keeps the fit view sparse and reveals new IDs with a soft transition", () => {
    const fit = catalog.systemsInView({
      centreX: 0, centreY: 0, halfWidth: detail.worldRadius * 1.05, halfHeight: detail.worldRadius * 1.05, zoom: 1, budget: 6000,
    });
    expect(fit.length).toBeGreaterThan(500);
    expect(fit.length).toBeLessThan(1800);
    expect(fit.some((stub) => (stub.lodOpacity ?? 1) > 0 && (stub.lodOpacity ?? 1) < 1)).toBe(true);
    expect(fit.length).toBeLessThanOrEqual(6000);

    const mid = catalog.systemsInView({
      centreX: 0, centreY: 0, halfWidth: detail.worldRadius * 0.7, halfHeight: detail.worldRadius * 0.7, zoom: 2, budget: 6000,
    });
    expect(mid.length).toBeGreaterThan(500);
    const fitIds = new Set(fit.map((stub) => stub.systemId));
    const revealed = mid.filter((stub) => !fitIds.has(stub.systemId));
    expect(revealed.length).toBeGreaterThan(100);
    expect(mid.length).toBeLessThanOrEqual(6000);
  });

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

describe("galaxy figure LOD view", () => {
  it("passes the figure zoom and pan into the catalog view", () => {
    const camera: Camera = { x: -30, y: 20, zoom: 0.3 };
    const fit = galaxyCatalogView(camera, 720, 405);
    const zoomed = galaxyCatalogView(camera, 720, 405, { scale: 8, x: 40, y: -10 });
    expect(galaxyFigureCamera(camera, { scale: 8, x: 40, y: -10 }))
      .toEqual({ x: -200, y: 150, zoom: 2.4 });
    expect(zoomed.zoom).toBeCloseTo(fit.zoom * 8);
    expect(zoomed.halfWidth).toBeCloseTo(fit.halfWidth / 8);
    expect(zoomed.centreX).toBeCloseTo(fit.centreX - 40 / (camera.zoom * 8));
    expect(zoomed.centreY).toBeCloseTo(fit.centreY + 10 / (camera.zoom * 8));
  });

  it("uses the current galaxy figure scale to query a bounded, progressively deeper view", () => {
    const camera: Camera = {
      x: 0,
      y: 0,
      zoom: (Math.min(720, 405) / (detail.worldRadius * 2)) * 0.88,
    };
    const fit = catalog.systemsInView(galaxyCatalogView(camera, 720, 405));
    const zoomed = catalog.systemsInView(
      galaxyCatalogView(camera, 720, 405, { scale: 8, x: 0, y: 0 }),
    );
    const fitIds = new Set(fit.map((stub) => stub.systemId));

    expect(fit.length).toBeGreaterThan(500);
    expect(fit.length).toBeLessThan(1800);
    expect(fit.length).toBeLessThanOrEqual(6000);
    expect(zoomed.length).toBeLessThanOrEqual(6000);
    expect(zoomed.some((stub) => !fitIds.has(stub.systemId))).toBe(true);
  });
});
