import { describe, expect, it } from "vitest";
import { generateGalaxyDetail } from "../../galaxy/generateGalaxy";
import { getUniverseSector } from "../../universe/sectors";
import { deriveIndustries, deriveRegions } from "../derive";

const galaxy = generateGalaxyDetail(getUniverseSector(0, 0, 42077).galaxies[0]);

describe("derived entities", () => {
  it("groups systems into regions with unique slugs", () => {
    const regions = deriveRegions(galaxy);
    expect(regions.length).toBeGreaterThan(0);
    expect(new Set(regions.map((region) => region.slug)).size).toBe(regions.length);
    expect(regions.every((region) => region.systemIds.length > 0)).toBe(true);
    expect(regions.flatMap((region) => region.systemIds).length).toBe(galaxy.systems.length);
  });

  it("suffixes colliding region slugs", () => {
    const fake = {
      ...galaxy,
      systems: [
        { ...galaxy.systems[0], region: "Orion Spur" },
        { ...galaxy.systems[1], region: "orion   spur" },
        { ...galaxy.systems[2], region: "" },
      ],
    };
    const regions = deriveRegions(fake);
    expect(regions.map((region) => region.slug)).toEqual(["orion-spur", "orion-spur-2", "region-2"]);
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
