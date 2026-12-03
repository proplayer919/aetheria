import { describe, expect, it } from "vitest";
import { generateGalaxyDetail } from "../../galaxy/generateGalaxy";
import { getSystemCatalog } from "../../galaxy/systemCatalog";
import { getUniverseSector } from "../../universe/sectors";
import { deriveIndustries, deriveRegions } from "../derive";

const galaxy = generateGalaxyDetail(getUniverseSector(0, 0, 42077).galaxies[0]);

describe("derived entities", () => {
  it("groups sampled systems into regions with unique slugs", () => {
    const regions = deriveRegions(galaxy);
    expect(regions.length).toBeGreaterThan(0);
    expect(new Set(regions.map((region) => region.slug)).size).toBe(regions.length);

    const catalog = getSystemCatalog(galaxy);
    for (const region of regions) {
      expect(region.systemIds).toEqual(region.sampleSystemIds);
      for (const id of region.systemIds) expect(catalog.resolveSystem(id)).not.toBeNull();
      expect(region.systemCount).toBeGreaterThanOrEqual(0);
    }
    expect(regions.flatMap((region) => region.systemIds).length)
      .toBe(regions.reduce((total, region) => total + region.sampleSystemIds.length, 0));
  });

  it("seeds named morphology regions and sorts by estimated system count", () => {
    const regions = deriveRegions(galaxy);
    const names = regions.map((region) => region.name);
    expect(names).toContain("Galactic Bulge");
    expect(names.some((name) => name.startsWith("Spiral Arm "))).toBe(true);
    for (let index = 1; index < regions.length; index++) {
      expect(regions[index - 1].systemCount).toBeGreaterThanOrEqual(regions[index].systemCount);
    }
  });

  it("derives stable industries with unique slugs", () => {
    const first = deriveIndustries(galaxy);
    const second = deriveIndustries(galaxy);
    expect(first.length).toBeGreaterThan(0);
    expect(first).toEqual(second);
    expect(new Set(first.map((industry) => industry.slug)).size).toBe(first.length);
    expect(first.every((industry) => industry.cultureIds.length > 0)).toBe(true);
    expect(first.some((industry) => industry.mineralNames.length > 0)).toBe(true);
    expect(first.every((industry) => industry.settlements.every((settlement) => settlement.systemId >= 0 && settlement.planetId >= 0))).toBe(true);
  });
});
