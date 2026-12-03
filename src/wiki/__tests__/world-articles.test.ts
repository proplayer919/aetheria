import { describe, expect, it } from "vitest";
import { getSystemCatalog } from "../../galaxy/systemCatalog";
import { parsePath } from "../ids";
import { resolveEntity } from "../resolve";
import {
  buildBiomeArticle,
  buildGeologyArticle,
  buildMineralArticle,
  buildMoonArticle,
  buildPlanetArticle,
  buildRockArticle,
} from "../content/worlds";
import { buildSystemArticle } from "../content/cosmic";

function entity(path: string) {
  const id = parsePath(path);
  if (!id || !("universeSeed" in id)) throw new Error("not entity");
  const resolved = resolveEntity(id);
  if (!resolved) throw new Error("not resolved");
  return resolved;
}

describe("world articles", () => {
  it("does not repeat a planet's type and orbital distance in its lead", () => {
    const article = buildPlanetArticle(entity("42078/g/23/-43/3/sys/14138924355/pl/0"));

    expect(article.title).toBe("Kyi-khaazhaar");
    expect(article.lead).toHaveLength(1);
    expect(article.lead[0]).toContain("Volcanic Scoria");
    expect(article.lead[0]).toContain("0.29 AU");
  });

  it.each([
    ["42077/g/0/0/0/sys/0/pl/0", buildPlanetArticle],
    ["42077/g/0/0/0/sys/0/pl/0/moon/0", buildMoonArticle],
    ["42077/g/0/0/0/sys/0/pl/0/biome/0", buildBiomeArticle],
    ["42077/g/0/0/0/sys/0/pl/0/geo", buildGeologyArticle],
    ["42077/g/0/0/0/sys/0/pl/0/geo/rock/0", buildRockArticle],
    ["42077/g/0/0/0/sys/0/pl/0/geo/min/0", buildMineralArticle],
  ] as const)("builds %s", (path, builder) => {
    const article = builder(entity(path));
    expect(article.title.length).toBeGreaterThan(0);
    expect(article.lead).toHaveLength(1);
    expect(article.sections.length).toBeGreaterThan(0);
    expect(Array.isArray(article.categories)).toBe(true);
    const links = [
      ...article.infobox.flatMap((row) => row.link ? [row.link] : []),
      ...article.sections.flatMap((section) => section.links),
      ...article.seeAlso,
    ];
    expect(links.every((item) => parsePath(item.path) !== null)).toBe(true);
    expect(article.categories.every((item) => item.path.includes("/category/"))).toBe(true);
  });

  it("links planet type and gases to concepts", () => {
    const article = buildPlanetArticle(entity("42077/g/0/0/0/sys/0/pl/0"));
    const paths = article.infobox.flatMap((row) => (row.link ? [row.link.path] : []));
    expect(paths.some((path) => path.startsWith("concept/planet-type/"))).toBe(true);
    expect(paths.some((path) => path.startsWith("concept/atmosphere-gas/"))).toBe(true);
  });

  it("uses abiotic conditions for a world without a biosphere", () => {
    const article = buildPlanetArticle(entity("42077/g/0/0/0/sys/0/pl/1"));
    expect(article.sections.some((section) => section.heading === "Abiotic Conditions")).toBe(true);
    expect(article.sections.some((section) => section.heading === "Biosphere")).toBe(false);
  });

  it("describes giant-planet geology as interior and atmospheric records, not crust", () => {
    const galaxy = entity("42077/g/0/0/0").galaxy;
    if (!galaxy) throw new Error("expected a galaxy");
    const catalog = getSystemCatalog(galaxy);
    const giantSystem = catalog.sample(48, galaxy.meta.seed)
      .map((systemId) => catalog.resolveSystem(systemId))
      .find((system) => system?.planets.some((planet) => !planet.isBelt && planet.type.includes("Giant")));
    const giant = giantSystem?.planets.find((planet) => !planet.isBelt && planet.type.includes("Giant"));
    if (!giantSystem || !giant) throw new Error("expected a generated giant planet");

    const article = buildGeologyArticle(entity(`42077/g/0/0/0/sys/${giantSystem.id}/pl/${giant.id}/geo`));
    const section = article.sections.find((item) => item.heading === "Interior and Atmospheric Dynamics");
    expect(article.infobox.some((row) => row.label === "Crust regime")).toBe(false);
    expect(section?.paragraphs.join(" ")).toContain("no solid crust");
  });

  it("adds deterministic, entity-specific historical context", () => {
    const first = buildPlanetArticle(entity("42077/g/0/0/0/sys/0/pl/0"));
    const second = buildPlanetArticle(entity("42077/g/0/0/0/sys/0/pl/1"));
    const firstHistory = first.sections.find((section) => section.heading === "History");
    const secondHistory = second.sections.find((section) => section.heading === "History");

    expect(firstHistory?.paragraphs).toHaveLength(4);
    expect(firstHistory?.paragraphs.join(" ")).toContain(first.title);
    expect(firstHistory?.paragraphs).not.toEqual(secondHistory?.paragraphs);
    expect(buildPlanetArticle(entity("42077/g/0/0/0/sys/0/pl/0"))
      .sections.find((section) => section.heading === "History")?.paragraphs)
      .toEqual(firstHistory?.paragraphs);
  });

  it("builds a belt planet without solid-world sections or figures", () => {
    const article = buildPlanetArticle(entity("42077/g/0/0/0/sys/0/pl/3"));
    expect(article.sections.map((section) => section.heading)).toEqual(["Overview", "Orbit", "System", "History"]);
    expect(article.figures).toEqual([]);
    expect(article.infobox.find((row) => row.label === "Estimated population")?.value).toBe("0 residents");
  });

  it("includes the total settlement population estimate in a planet data table", () => {
    const article = buildPlanetArticle(entity("42077/g/0/0/0/sys/0/pl/0"));
    const planet = entity("42077/g/0/0/0/sys/0/pl/0").payload;
    if (!("isBelt" in planet) || planet.isBelt) throw new Error("expected a solid planet");
    const expectedPopulation = planet.cartography.settlements.reduce(
      (total, settlement) => total + settlement.population,
      0,
    );
    expect(article.infobox.find((row) => row.label === "Estimated population")?.value)
      .toBe(`~${expectedPopulation.toLocaleString("en-US")} residents`);
  });

  it("links moons from their system and documents their own geology and planetary interaction", () => {
    const system = buildSystemArticle(entity("42077/g/0/0/0/sys/0"));
    const moonArticle = buildMoonArticle(entity("42077/g/0/0/0/sys/0/pl/0/moon/0"));
    const moonSection = system.sections.find((section) => section.heading === "Moons");

    expect(moonSection?.links.some((item) => item.path.endsWith("/moon/0"))).toBe(true);
    expect(moonArticle.lead.join(" ")).toContain("catalogued radius");
    expect(moonArticle.lead[0]).not.toContain("measured radius");
    expect(moonArticle.sections.some((section) => section.heading === "Geology")).toBe(true);
    expect(moonArticle.sections.some((section) => section.heading === "Planetary Interactions")).toBe(true);
  });

  it("links named rock and mineral records to their own pages", () => {
    const planetPath = "42077/g/0/0/0/sys/0/pl/0";
    const planet = buildPlanetArticle(entity(planetPath));
    const planetGeology = planet.sections.find((section) => section.heading === "Geology");
    const planetResourceLinks = planetGeology?.links.filter((item) => {
      const id = parsePath(item.path);
      return id && "universeSeed" in id && (id.kind === "rock" || id.kind === "mineral");
    }) ?? [];
    expect(planetResourceLinks.length).toBeGreaterThan(0);
    for (const item of planetResourceLinks) expect(planetGeology?.paragraphs.join(" ")).toContain(item.title);

    const orbit = planet.sections.find((section) => section.heading === "Orbit and Moons");
    for (const item of orbit?.links ?? []) {
      const id = parsePath(item.path);
      if (id?.kind === "moon") expect(orbit?.paragraphs.join(" ")).toContain(item.title);
    }

    const geology = buildGeologyArticle(entity(`${planetPath}/geo`));
    const geologyResources = geology.sections.filter((section) =>
      section.heading === "Rock Formations" || section.heading === "Minerals");

    for (const section of geologyResources) {
      const prose = section.paragraphs.join(" ");
      expect(section.links.length).toBeGreaterThan(0);
      for (const item of section.links) expect(prose).toContain(item.title);
    }

    const moonArticle = buildMoonArticle(entity(`${planetPath}/moon/0`));
    const moonGeology = moonArticle.sections.find((section) => section.heading === "Geology");
    const moonResources = moonGeology?.links.filter((item) => {
      const id = parsePath(item.path);
      return id && "universeSeed" in id && (id.kind === "rock" || id.kind === "mineral");
    }) ?? [];
    expect(moonResources.length).toBeGreaterThan(0);
    for (const item of moonResources) {
      expect(moonGeology?.paragraphs.join(" ")).toContain(item.title);
      const id = parsePath(item.path);
      if (!id || !("universeSeed" in id)) throw new Error("expected a geological entity path");
      const resolved = resolveEntity(id);
      expect(resolved?.title).toBe(item.title);
      expect(resolved?.parent?.kind).toBe("moon");
      const resourceArticle = resolved?.id.kind === "rock"
        ? buildRockArticle(resolved)
        : resolved?.id.kind === "mineral"
          ? buildMineralArticle(resolved)
          : null;
      expect(resourceArticle?.infobox.some((row) =>
        row.label === "Moon" && row.value === moonArticle.title)).toBe(true);
      expect(resourceArticle?.sections.flatMap((section) => section.paragraphs).join(" "))
        .toContain(moonArticle.title);
    }
  });

  it("denominates mineral value in a linked currency", () => {
    const article = buildMineralArticle(entity("42077/g/0/0/0/sys/0/pl/0/geo/min/0"));
    const valueRow = article.infobox.find((row) => row.label === "Economic value");
    const economicUse = article.sections.find((section) => section.heading === "Economic Use");
    const currencyLink = economicUse?.links.find((item) => {
      const id = parsePath(item.path);
      return id?.kind === "currency";
    });

    expect(currencyLink).toBeDefined();
    expect(valueRow).toBeDefined();
    expect(valueRow?.value).toContain(currencyLink?.title);
    expect(economicUse?.paragraphs.join(" ")).toContain(currencyLink?.title);
    expect(economicUse?.paragraphs.join(" ")).toContain(valueRow?.value ?? "");
    expect(valueRow?.link?.path).toBe(currencyLink?.path);

    const currencyId = currencyLink ? parsePath(currencyLink.path) : null;
    if (!currencyId || !("universeSeed" in currencyId)) {
      throw new Error("expected a currency article path");
    }
    const resolvedCurrency = resolveEntity(currencyId);
    expect(resolvedCurrency?.id.kind).toBe("currency");
    expect(resolvedCurrency?.title).toBe(currencyLink?.title);
  });

  it("shows the real mineral species name alongside its generated name and formula", () => {
    const path = "42077/g/0/0/0/sys/0/pl/0/geo/min/0";
    const mineral = entity(path).payload;
    if (!("speciesName" in mineral)) throw new Error("expected a mineral");
    const article = buildMineralArticle(entity(path));

    expect(article.infobox.find((row) => row.label === "Species")?.value).toBe(mineral.speciesName);
    expect(article.infobox.find((row) => row.label === "Formula")?.value).toBe(mineral.formula);
    const prose = [...article.lead, ...article.sections.flatMap((section) => section.paragraphs)].join(" ");
    expect(prose).toContain(`${mineral.crystalSystem} crystal system`);
    expect(prose).not.toContain("crystal structure");
  });
});
