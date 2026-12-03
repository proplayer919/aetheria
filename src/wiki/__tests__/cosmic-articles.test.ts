import { describe, expect, it } from "vitest";
import { estimateGalaxyPopulation } from "../../planet/population";
import { getSystemCatalog } from "../../galaxy/systemCatalog";
import { stellarObjectLabel } from "../../physics/stars";
import type { StellarObjectClass } from "../../types";
import { deriveRegions } from "../derive";
import { parsePath } from "../ids";
import { resolveEntity } from "../resolve";
import { intergalacticRegion } from "../../universe/cosmicWeb";
import {
  buildFilamentArticle,
  buildGalacticClusterArticle,
  buildClusterArticle,
  buildGalaxyArticle,
  buildIntergalacticSpaceArticle,
  buildRegionArticle,
  buildSectorArticle,
  buildStarArticle,
  buildSystemArticle,
  buildUniverseArticle,
} from "../content/cosmic";

function entity(path: string) {
  const id = parsePath(path);
  if (!id || !("universeSeed" in id)) throw new Error("not entity");
  const resolved = resolveEntity(id);
  if (!resolved) throw new Error("not resolved");
  return resolved;
}

const cases = [
  ["42077/universe", buildUniverseArticle],
  ["42077/intergalactic/0/0", buildIntergalacticSpaceArticle],
  ["42077/sector/0/0", buildSectorArticle],
  ["42077/g/0/0/0", buildGalaxyArticle],
  ["42077/g/0/0/0/cluster/0", buildClusterArticle],
  ["42077/g/0/0/0/sys/12", buildSystemArticle],
  ["42077/g/0/0/0/sys/12/star/0", buildStarArticle],
] as const;

describe("cosmic articles", () => {
  it.each(cases)("builds %s", (path, builder) => {
    const article = builder(entity(path));
    expect(article.title.length).toBeGreaterThan(0);
    expect(article.lead.length).toBeGreaterThan(0);
    expect(article.sections.length).toBeGreaterThan(0);
    expect(article.sections.at(-1)?.heading).toBe("History");
    expect(article.infobox.length).toBeGreaterThan(0);
    expect(article.references.length).toBeGreaterThan(0);
  });

  it("links galaxy morphology to a concept", () => {
    const article = buildGalaxyArticle(entity("42077/g/0/0/0"));
    const row = article.infobox.find((item) => item.label === "Morphology");
    expect(row?.link?.path.startsWith("concept/morphology/")).toBe(true);
  });

  it("includes total population estimates in galaxy and system data tables", () => {
    const galaxyEntity = entity("42077/g/0/0/0");
    const galaxyArticle = buildGalaxyArticle(galaxyEntity);
    const expectedGalaxyPopulation = estimateGalaxyPopulation(galaxyEntity.galaxy!);
    expect(galaxyArticle.infobox.find((row) => row.label === "Estimated population")?.value)
      .toBe(`~${expectedGalaxyPopulation.toLocaleString("en-US")} residents`);

    const systemEntity = entity("42077/g/0/0/0/sys/12");
    const system = systemEntity.payload;
    if (!("planets" in system)) throw new Error("expected a star system");
    const expectedSystemPopulation = system.planets.reduce(
      (total, planet) => total + (planet.isBelt
        ? 0
        : planet.cartography.settlements.reduce((settlementTotal, settlement) =>
            settlementTotal + settlement.population, 0)),
      0,
    );
    expect(buildSystemArticle(systemEntity).infobox.find((row) => row.label === "Estimated population")?.value)
      .toBe(`~${expectedSystemPopulation.toLocaleString("en-US")} residents`);
  });

  it("builds cluster and filament articles only from populated neighboring sectors", () => {
    const region = intergalacticRegion(42077, 0, 0);
    const cluster = region.clusters[0];
    const filament = region.filaments[0];
    if (!cluster || !filament) throw new Error("expected populated cosmic web samples");

    const clusterArticle = buildGalacticClusterArticle(entity(
      `42077/gcluster/${cluster.sector.sx}/${cluster.sector.sy}`,
    ));
    const filamentArticle = buildFilamentArticle(entity(
      `42077/filament/${filament.start.sx}/${filament.start.sy}/${filament.axis}`,
    ));

    expect(clusterArticle.sections.some((section) => section.heading === "Member galaxies")).toBe(true);
    expect(filamentArticle.sections.some((section) => section.heading === "Galaxies along the filament")).toBe(true);
    expect(filament.start.galaxies.length).toBeGreaterThan(0);
    expect(filament.end.galaxies.length).toBeGreaterThan(0);
  });

  it("uses distinct facts across the galaxy lead paragraphs", () => {
    const article = buildGalaxyArticle(entity("42077/g/0/0/0"));
    expect(article.lead[1]).toContain("12.28 billion years");
    expect(article.lead[1]).toContain("29.9 kpc");
    expect(article.lead[1]).toContain("162.0 billion");
  });

  it("uses one lead sentence for a sector instead of restating its galaxy count", () => {
    const article = buildSectorArticle(entity("42078/sector/-39/30"));
    expect(article.lead).toHaveLength(1);
    expect(article.lead[0]).toContain("7 catalogued galaxies");
  });

  it("uses one lead sentence for a cluster instead of restating its member count", () => {
    const article = buildClusterArticle(entity("42077/g/0/0/0/cluster/0"));
    const memberCount = article.infobox.find((item) => item.label === "Member systems")?.value;

    expect(article.lead).toHaveLength(1);
    expect(article.lead[0]).toContain(article.title);
    expect(article.lead[0]).toContain(memberCount);
    expect([...article.lead, ...article.sections.flatMap((section) => section.paragraphs)].join(" "))
      .not.toContain("measured radius");
  });

  it("builds a region article from a real region slug", () => {
    const galaxy = entity("42077/g/0/0/0");
    const regions = deriveRegions(galaxy.galaxy!);
    const article = buildRegionArticle(entity(`42077/g/0/0/0/region/${regions[0].slug}`));
    expect(article.lead).toHaveLength(1);
    expect(article.sections.some((section) => section.heading === "Systems")).toBe(true);
    expect(article.sections.at(-1)?.heading).toBe("History");
    expect(article.categories.length).toBeGreaterThan(0);
  });

  it.each([
    ["42077/g/0/0/0/sys/12", buildSystemArticle],
    ["42077/g/0/0/0/sys/12/star/0", buildStarArticle],
  ] as const)("keeps %s to a single non-repetitive lead", (path, builder) => {
    expect(builder(entity(path)).lead).toHaveLength(1);
  });

  it("links star spectral class to a concept", () => {
    const article = buildStarArticle(entity("42077/g/0/0/0/sys/12/star/0"));
    expect(article.infobox.find((item) => item.label === "Spectral class")?.link?.path)
      .toMatch(/^concept\/spectral-class\//);
  });

  it("uses compact-object labels and properties instead of spectral classes", () => {
    const galaxy = entity("42077/g/0/0/0").galaxy!;
    const catalog = getSystemCatalog(galaxy);
    let found: { systemId: number; starId: number; objectClass: StellarObjectClass; spectral?: string } | undefined;
    for (let systemId = 0; systemId < 512 && !found; systemId++) {
      const system = catalog.resolveSystem(systemId);
      const remnant = system?.stars.find((star) => star.objectClass !== "main-sequence");
      if (remnant) {
        found = {
          systemId,
          starId: remnant.index,
          objectClass: remnant.objectClass,
          spectral: remnant.spectral,
        };
      }
    }

    expect(found).toBeDefined();
    const starArticle = buildStarArticle(entity(
      `42077/g/0/0/0/sys/${found!.systemId}/star/${found!.starId}`,
    ));
    expect(starArticle.infobox.find((row) => row.label === "Object class")?.value)
      .toBe(stellarObjectLabel(found!.objectClass, found!.spectral));
    expect(starArticle.infobox.some((row) => row.label === "Progenitor mass")).toBe(true);
    expect(starArticle.infobox.some((row) => row.label === "Spectral class")).toBe(false);
    expect(starArticle.lead[0]).not.toContain("-class star");
  });

  it("uses canonical paths for generated galaxy and system links", () => {
    const galaxyArticle = buildGalaxyArticle(entity("42077/g/0/0/0"));
    expect(galaxyArticle.sections.find((section) => section.heading === "Clusters")?.links[0].path)
      .toBe("42077/g/0/0/0/cluster/0");

    const systemArticle = buildSystemArticle(entity("42077/g/0/0/0/sys/12"));
    expect(systemArticle.sections.find((section) => section.heading === "Stellar objects")?.links[0].path)
      .toBe("42077/g/0/0/0/sys/12/star/0");
  });

  it("rejects entities of the wrong kind", () => {
    expect(() => buildGalaxyArticle(entity("42077/sector/0/0"))).toThrow(
      "Expected galaxy entity",
    );
  });
});
