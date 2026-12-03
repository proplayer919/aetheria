import { describe, expect, it } from "vitest";
import { getSystemCatalog } from "../../galaxy/systemCatalog";
import type { Article } from "../content/types";
import { deriveIndustries } from "../derive";
import { encodePath, parsePath } from "../ids";
import { resolveEntity, type ResolvedEntity } from "../resolve";
import {
  buildBuildingArticle,
  buildArchitectureArticle,
  buildCultureArticle,
  buildCurrencyArticle,
  buildIndustryArticle,
  buildLanguageArticle,
  buildPolityArticle,
  buildRaceArticle,
  buildReckoningArticle,
  buildSettlementArticle,
  buildSpeciesArticle,
} from "../content/civilizations";

function entity(path: string) {
  const id = parsePath(path);
  if (!id || !("universeSeed" in id)) throw new Error("not entity");
  const resolved = resolveEntity(id);
  if (!resolved) throw new Error("not resolved");
  return resolved;
}

function firstSettledWorldPaths(): { settlement: string; secondSettlement: string; building: string; planet: string } {
  const galaxyId = parsePath("42077/g/0/0/0");
  if (!galaxyId || galaxyId.kind !== "galaxy") throw new Error("not a galaxy id");
  const galaxy = resolveEntity(galaxyId)?.galaxy;
  if (!galaxy) throw new Error("expected galaxy data");
  const catalog = getSystemCatalog(galaxy);

  for (const systemId of catalog.sample(128)) {
    const system = catalog.resolveSystem(systemId);
    if (!system) continue;
    for (const planet of system.planets) {
      if (planet.isBelt || planet.cartography.settlements.length < 2) continue;
      const base = { ...galaxyId, systemId: system.id, planetId: planet.id };
      const first = planet.cartography.settlements[0];
      const second = planet.cartography.settlements[1];
      return {
        settlement: encodePath({ ...base, kind: "settlement", settlementId: first.id }),
        secondSettlement: encodePath({ ...base, kind: "settlement", settlementId: second.id }),
        building: encodePath({
          ...base,
          kind: "building",
          settlementId: first.id,
          buildingId: first.buildings[0].id,
        }),
        planet: encodePath({ ...base, kind: "planet" }),
      };
    }
  }
  throw new Error("expected a planet with multiple settlements");
}

const settledWorld = firstSettledWorldPaths();

describe("civilization articles", () => {
  it.each([
    ["42077/g/0/0/0/race/0", buildRaceArticle, ["Overview", "Physiology", "Homeworld", "Cultures", "Language", "History"]],
    ["42077/g/0/0/0/culture/0", buildCultureArticle, ["Overview", "Government and Ethos", "Territory", "Language", "Industry", "Architecture, Currency, and Reckoning", "History"]],
    ["42077/g/0/0/0/gov/0", buildPolityArticle, ["Overview", "Executive", "Elections", "Legislature", "Related Governments", "History"]],
    ["42077/g/0/0/0/arch/0", buildArchitectureArticle, ["Overview", "Materials and Form", "Environmental Adaptation", "Buildings", "History"]],
    ["42077/g/0/0/0/cur/0", buildCurrencyArticle, ["Overview", "Participating Cultures", "Exchange Rates", "History"]],
    ["42077/g/0/0/0/reck/0", buildReckoningArticle, ["Overview", "Measurement", "Participating Cultures", "Other Reckonings", "History"]],
    ["42077/g/0/0/0/lang/0", buildLanguageArticle, ["Overview", "Phonology", "Grammar", "Lexicon", "Dialects", "History"]],
    ["42077/g/0/0/0/sys/0/pl/0/sp/predator/0", buildSpeciesArticle, ["Overview", "Ecology", "Trophic Role", "Interaction with Civilization", "History"]],
    [settledWorld.settlement, buildSettlementArticle, ["Overview", "Geography", "Districts and Buildings", "Economy", "History"]],
    [settledWorld.building, buildBuildingArticle, ["Overview", "Function", "District", "History"]],
  ] as const)("builds %s", (path, builder, requiredSections) => {
    const article = builder(entity(path));
    expect(article.title.length).toBeGreaterThan(0);
    expect(article.lead).toHaveLength(1);
    expect(article.sections.map((section) => section.heading)).toEqual(requiredSections);
    const links = [
      ...article.infobox.flatMap((row) => row.link ? [row.link] : []),
      ...article.sections.flatMap((section) => section.links),
      ...article.seeAlso,
    ];
    expect(links.every((item) => parsePath(item.path) !== null)).toBe(true);
  });

  it("links race physiology to concepts", () => {
    const article = buildRaceArticle(entity("42077/g/0/0/0/race/0"));
    const paths = article.infobox.flatMap((row) => (row.link ? [row.link.path] : []));
    expect(paths.some((path) => path.startsWith("concept/body-plan/"))).toBe(true);
    expect(paths.some((path) => path.startsWith("concept/symmetry/"))).toBe(true);
    expect(paths.some((path) => path.startsWith("concept/respiration/"))).toBe(true);
    expect(paths.some((path) => path.startsWith("concept/sense/"))).toBe(true);
    expect(paths.some((path) => path.startsWith("concept/vocal-tract/"))).toBe(true);
  });

  it("links civilization attributes to their concept articles", () => {
    const conceptPaths = (path: string, builder: (resolved: ResolvedEntity) => Article) =>
      builder(entity(path)).infobox.flatMap((row) => row.link ? [row.link.path] : []);
    expect(conceptPaths("42077/g/0/0/0/culture/0", buildCultureArticle)
      .some((path) => path.startsWith("concept/government/"))).toBe(true);
    expect(conceptPaths("42077/g/0/0/0/culture/0", buildCultureArticle)
      .some((path) => path.startsWith("concept/ethos/"))).toBe(true);
    expect(conceptPaths("42077/g/0/0/0/lang/0", buildLanguageArticle)
      .some((path) => path.startsWith("concept/word-order/"))).toBe(true);
    expect(conceptPaths("42077/g/0/0/0/lang/0", buildLanguageArticle)
      .some((path) => path.startsWith("concept/plural-strategy/"))).toBe(true);
    expect(conceptPaths(settledWorld.settlement, buildSettlementArticle)
      .some((path) => path.startsWith("concept/urban-plan/"))).toBe(true);
    expect(conceptPaths(settledWorld.building, buildBuildingArticle)
      .some((path) => path.startsWith("concept/building-shape/"))).toBe(true);
  });

  it("includes settlement and building population estimates in their data tables", () => {
    const settlementArticle = buildSettlementArticle(entity(settledWorld.settlement));
    const buildingArticle = buildBuildingArticle(entity(settledWorld.building));

    expect(settlementArticle.infobox.find((row) => row.label === "Population estimate")?.value)
      .toMatch(/^~[\d,]+ residents$/);
    expect(buildingArticle.infobox.find((row) => row.label === "Estimated occupants")?.value)
      .toMatch(/^~[\d,]+ residents$/);
  });

  it("links cultures, settlements, and industries to their economic and architectural pages", () => {
    const culture = buildCultureArticle(entity("42077/g/0/0/0/culture/0"));
    expect(culture.infobox.some((row) => row.label === "Government structure" && row.link?.path.includes("/gov/"))).toBe(true);
    expect(culture.infobox.some((row) => row.label === "Architecture" && row.link?.path.includes("/arch/"))).toBe(true);
    expect(culture.infobox.some((row) => row.label === "Currency" && row.link?.path.includes("/cur/"))).toBe(true);

    const currency = buildCurrencyArticle(entity("42077/g/0/0/0/cur/0"));
    expect(currency.infobox.some((row) => row.label === "Symbol" && row.value.length > 0)).toBe(true);
    expect(currency.sections.find((section) => section.heading === "Exchange Rates")?.links.length).toBeGreaterThan(0);

    const reckoning = buildReckoningArticle(entity("42077/g/0/0/0/reck/0"));
    expect(reckoning.sections.find((section) => section.heading === "Measurement")?.paragraphs.join(" "))
      .toContain("standard days");
    expect(reckoning.sections.find((section) => section.heading === "Other Reckonings")?.links.length)
      .toBeGreaterThan(0);

    const building = buildBuildingArticle(entity(settledWorld.building));
    expect(building.infobox.some((row) => row.label === "Architecture" && row.link?.path.includes("/arch/"))).toBe(true);
    expect(building.infobox.find((row) => row.label === "Planet")?.link?.path)
      .toBe(settledWorld.planet);
  });

  it("lowercases legislature descriptions when they continue a sentence", () => {
    const galaxy = entity("42077/g/0/0/0").galaxy;
    if (!galaxy) throw new Error("expected galaxy data");

    for (const culture of galaxy.cultures) {
      const article = buildPolityArticle(entity(`42077/g/0/0/0/gov/${culture.id}`));
      expect(article.lead.join(" ")).not.toMatch(/\b(?:with|through) A\b/);
    }
  });

  it("capitalizes and punctuates standalone generated descriptions", () => {
    const galaxy = entity("42077/g/0/0/0").galaxy;
    if (!galaxy) throw new Error("expected galaxy data");

    for (const culture of galaxy.cultures) {
      const executive = buildPolityArticle(entity(`42077/g/0/0/0/gov/${culture.id}`))
        .sections.find((section) => section.heading === "Executive")?.paragraphs[0];
      expect(executive).toMatch(/^[A-Z]/);
      expect(executive).toMatch(/[.!?]$/);

      const architecture = buildArchitectureArticle(entity(`42077/g/0/0/0/arch/${culture.id}`));
      for (const heading of ["Materials and Form", "Environmental Adaptation"]) {
        const paragraph = architecture.sections.find((section) => section.heading === heading)?.paragraphs[0];
        expect(paragraph).toMatch(/^[A-Z]/);
        expect(paragraph).toMatch(/[.!?]$/);
      }
    }
  });

  it("generates shared currencies, exchange rates, and varied settlement plans", () => {
    const galaxy = entity("42077/g/0/0/0").galaxy;
    if (!galaxy) throw new Error("expected galaxy data");

    expect(galaxy.cultures.every((culture) =>
      culture.architecture.name.length > 0 &&
      culture.architecture.materials.length > 0 &&
      culture.governmentStructure.elections.length > 0 &&
      culture.governmentStructure.legislativeProcess.length > 0 &&
      culture.governmentStructure.relatedCultureIds.every((id) => id !== culture.id && galaxy.cultures[id] !== undefined),
    )).toBe(true);
    expect(new Set(galaxy.cultures.map((culture) => culture.architecture.name)).size).toBeGreaterThan(1);
    expect(galaxy.currencies.length).toBeGreaterThan(1);
    expect(galaxy.currencies.every((currency) => currency.cultureIds.length >= 2)).toBe(true);
    expect(new Set(galaxy.currencies.map((currency) => currency.symbol)).size).toBe(galaxy.currencies.length);
    expect(galaxy.reckonings.length).toBeGreaterThan(1);
    expect(galaxy.reckonings.every((reckoning) =>
      reckoning.cultureIds.length >= 2 &&
      reckoning.cultureIds.every((cultureId) => galaxy.cultures[cultureId].reckoningId === reckoning.id) &&
      reckoning.daysPerYear > 0 &&
      reckoning.measuredBy.length > 0,
    )).toBe(true);
    for (const currency of galaxy.currencies) {
      expect(currency.exchangeRates).toHaveLength(galaxy.currencies.length - 1);
      for (const exchange of currency.exchangeRates) {
        const inverse = galaxy.currencies[exchange.currencyId].exchangeRates
          .find((rate) => rate.currencyId === currency.id);
        expect(inverse).toBeDefined();
        expect(exchange.unitsPerUnit * (inverse?.unitsPerUnit ?? 0)).toBeCloseTo(1, 3);
      }
    }

    const first = entity(settledWorld.settlement).payload as { buildings: Array<{ role: string }> };
    const second = entity(settledWorld.secondSettlement).payload as { buildings: Array<{ role: string }> };
    expect(first.buildings.map((building) => building.role)).not.toEqual(
      second.buildings.map((building) => building.role),
    );
  });

  it("qualifies generated years with linked reckonings", () => {
    const article = buildCurrencyArticle(entity("42077/g/0/0/0/cur/0"));
    const reckoningPage = article.seeAlso.find((item) => parsePath(item.path)?.kind === "reckoning");
    const history = article.sections.find((section) => section.heading === "History");

    expect(reckoningPage).toBeDefined();
    expect(article.references.every((reference) => reference.includes(reckoningPage?.title ?? ""))).toBe(true);
    expect(history?.paragraphs.every((paragraph) => paragraph.includes(reckoningPage?.title ?? ""))).toBe(true);
    expect(history?.links.some((item) => item.path === reckoningPage?.path)).toBe(true);
  });

  it("builds an industry article with linked resources and settlements", () => {
    const galaxy = entity("42077/g/0/0/0");
    if (!galaxy.galaxy) throw new Error("expected resolved galaxy data");
    const industries = deriveIndustries(galaxy.galaxy);
    expect(industries.length).toBeGreaterThan(0);
    const article = buildIndustryArticle(
      entity(`42077/g/0/0/0/industry/${industries[0].slug}`),
    );
    expect(article.sections.some((section) => section.heading === "Resources")).toBe(true);
    expect(article.categories.length).toBeGreaterThan(0);
    const links = [
      ...article.infobox.flatMap((row) => row.link ? [row.link] : []),
      ...article.sections.flatMap((section) => section.links),
      ...article.seeAlso,
    ];
    expect(links.every((item) => parsePath(item.path) !== null)).toBe(true);
    expect(links.some((item) => item.path.startsWith("concept/industry-type/"))).toBe(true);
  });

  it("avoids repeating the industry type in the industry lead", () => {
    const galaxy = entity("42077/g/0/0/0");
    if (!galaxy.galaxy) throw new Error("expected resolved galaxy data");
    const industry = deriveIndustries(galaxy.galaxy).find((candidate) => candidate.type === "Refining");
    if (!industry) throw new Error("expected a refining industry");

    const article = buildIndustryArticle(entity(`42077/g/0/0/0/industry/${industry.slug}`));
    expect(article.lead).toHaveLength(1);
    expect(article.lead[0]).toContain(industry.name);
    expect(article.lead[0]).not.toMatch(/refining operation/i);
  });
});
