import { describe, expect, it } from "vitest";
import { getUniverseSector } from "../../universe/sectors";
import { generateGalaxyDetail } from "../generateGalaxy";
import { getSystemCatalog } from "../systemCatalog";

const meta = getUniverseSector(0, 0, 42077).galaxies[0];

describe("system catalog", () => {
  it("keeps the root count and IDs in range", () => {
    const catalog = getSystemCatalog(generateGalaxyDetail(meta));
    expect(catalog.root.count).toBe(catalog.total);
    expect(catalog.total).toBeGreaterThan(1_000_000);
    expect(catalog.stub(0)).not.toBeNull();
    expect(catalog.stub(-1)).toBeNull();
    expect(catalog.stub(catalog.total)).toBeNull();
  });

  it("resolves every sampled ID deterministically", () => {
    const catalog = getSystemCatalog(generateGalaxyDetail(meta));
    for (const id of catalog.sample(40, 7)) {
      const first = catalog.resolveSystem(id);
      expect(first).not.toBeNull();
      expect(catalog.resolveSystem(id)).toEqual(first);
      expect(first!.id).toBe(id);
    }
  });

  it("returns bounded unique view stubs with real IDs", () => {
    const catalog = getSystemCatalog(generateGalaxyDetail(meta));
    const stubs = catalog.systemsInView({
      centreX: 0,
      centreY: 0,
      halfWidth: meta.radiusKpc * 2,
      halfHeight: meta.radiusKpc * 2,
      zoom: 1,
      budget: 300,
    });
    expect(stubs.length).toBeLessThanOrEqual(300);
    expect(new Set(stubs.map((stub) => stub.systemId)).size).toBe(stubs.length);
    for (const stub of stubs) expect(catalog.resolveSystem(stub.systemId)).not.toBeNull();
  });

  it("matches a stub primary star to the resolved primary star", () => {
    const catalog = getSystemCatalog(generateGalaxyDetail(meta));
    for (const id of catalog.sample(20, 11)) {
      const stub = catalog.stub(id)!;
      const system = catalog.resolveSystem(id)!;
      expect(stub.starColor).toBe(system.stars[0].color);
      expect(stub.starCount).toBe(system.stars.length);
    }
  });

  it("samples unique IDs and counts a radius monotonically", () => {
    const catalog = getSystemCatalog(generateGalaxyDetail(meta));
    const ids = catalog.sample(64, 3);
    expect(new Set(ids).size).toBe(ids.length);
    expect(catalog.countInRadius(0, 0, meta.radiusKpc)).toBeGreaterThan(catalog.countInRadius(0, 0, meta.radiusKpc / 4));
  });

  it("assigns at most one culture by nearest centre with an ID tie-break", () => {
    const detail = generateGalaxyDetail(meta);
    const catalog = getSystemCatalog(detail);
    for (const id of catalog.sample(50, 5)) {
      const stub = catalog.stub(id)!;
      const cultureId = catalog.cultureAt(stub.x, stub.y);
      if (cultureId === null) continue;
      const owner = detail.cultures[cultureId];
      const ownerRace = detail.races[owner.raceId];
      expect(Math.hypot(stub.x - owner.centerX, stub.y - owner.centerY)).toBeLessThanOrEqual(ownerRace.influenceRadius);
      for (const other of detail.cultures) {
        if (other.id === cultureId) continue;
        const otherRace = detail.races[other.raceId];
        const ownerDist = Math.hypot(stub.x - owner.centerX, stub.y - owner.centerY);
        const otherDist = Math.hypot(stub.x - other.centerX, stub.y - other.centerY);
        if (otherDist <= otherRace.influenceRadius && otherDist < ownerDist) {
          expect(false).toBe(true);
        }
      }
    }
  });
});
