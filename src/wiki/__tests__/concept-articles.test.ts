import { describe, expect, it } from "vitest";
import { generateGalaxyDetail } from "../../galaxy/generateGalaxy";
import { getSystemCatalog } from "../../galaxy/systemCatalog";
import { getUniverseSector } from "../../universe/sectors";
import { conceptForValue, getConcept } from "../concepts";
import { buildArticle, buildConceptArticle } from "../content";
import { parsePath } from "../ids";
import { resolveEntity } from "../resolve";

describe("buildArticle", () => {
  it("uses one lead sentence for a concept instead of repeating its classification", () => {
    const concept = getConcept(conceptForValue("vocal-tract", "Syrinx & Resonant Air Sacs"));
    if (!concept) throw new Error("no vocal tract concept");
    const article = buildConceptArticle(concept, 42078);

    expect(article.lead).toHaveLength(1);
    expect(article.lead[0]).toContain("syrinx generates sound");
    expect(article.sections.find((section) => section.heading === "Overview")?.paragraphs[0])
      .toContain("classified as vocal tract");
    expect(article.sections.at(-1)?.heading).toBe("History");
  });

  it("uses chemistry history for atmospheric gas concepts", () => {
    const concept = getConcept(conceptForValue("atmosphere-gas", "CO₂"));
    if (!concept) throw new Error("no carbon dioxide concept");
    const article = buildConceptArticle(concept, 42078);
    const history = article.sections.find((section) => section.heading === "History");

    expect(article.lead[0]).toContain("one carbon atom and two oxygen atoms");
    expect(history?.paragraphs.join(" ")).toMatch(/spectrometry|spectroscopy|volatile inventory/);
  });

  it("dispatches planet articles", () => {
    const id = parsePath("42077/g/0/0/0/sys/0/pl/0");
    if (!id || !("universeSeed" in id)) throw new Error("not entity");
    const resolved = resolveEntity(id);
    if (!resolved) throw new Error("not resolved");
    expect(buildArticle(resolved).sections.some((section) => section.heading === "Atmosphere")).toBe(true);
  });

  it("builds concept articles with occurrences", () => {
    const galaxyMeta = getUniverseSector(0, 0, 42077).galaxies[0];
    if (!galaxyMeta) throw new Error("no sample galaxy");
    const galaxy = generateGalaxyDetail(galaxyMeta);
    const catalog = getSystemCatalog(galaxy);
    const planet = catalog
      .sample(32)
      .map((id) => catalog.resolveSystem(id))
      .flatMap((system) => system?.planets ?? [])
      .find((candidate) => !candidate.isBelt);
    if (!planet || planet.isBelt) throw new Error("no planet");
    const concept = getConcept(conceptForValue("planet-type", planet.type));
    if (!concept) throw new Error("no concept");
    const article = buildConceptArticle(concept, 42077);
    expect(article.sections.at(-1)?.heading).toBe("History");
    const occurrence = article.sections.find((section) => section.heading === "Occurrence");
    expect(occurrence).toBeDefined();
    expect(occurrence?.links.length).toBeGreaterThan(0);
    expect(occurrence?.links.every((item) => parsePath(item.path) !== null)).toBe(true);
    expect(occurrence?.links.length).toBeLessThanOrEqual(20);
  });

  it("shows distinct examples for rock-class occurrences", () => {
    const concept = getConcept(conceptForValue("rock-class", "Metamorphic"));
    if (!concept) throw new Error("no metamorphic rock concept");
    const article = buildConceptArticle(concept, 42077);
    const occurrence = article.sections.find((section) => section.heading === "Occurrence");
    const titles = occurrence?.links.map((item) => item.title) ?? [];
    const galaxyLocations = occurrence?.links.map(({ path }) => {
      const id = parsePath(path);
      if (!id || id.kind !== "rock") throw new Error(`unexpected occurrence path: ${path}`);
      return `${id.sx},${id.sy},${id.index}`;
    }) ?? [];
    expect(new Set(titles).size).toBe(titles.length);
    expect(new Set(galaxyLocations).size).toBeGreaterThan(1);
    expect(occurrence?.paragraphs[0]).toContain("sampled entries include");
    expect(titles.every((title) => occurrence?.paragraphs[0].includes(title))).toBe(true);
  });

  it("finds galaxy morphology occurrences across nearby sectors", () => {
    const concept = getConcept(conceptForValue("morphology", "Barred Spiral"));
    if (!concept) throw new Error("no barred spiral concept");
    const article = buildConceptArticle(concept, 42077);
    const occurrence = article.sections.find((section) => section.heading === "Occurrence");
    expect(occurrence?.links).toHaveLength(20);
    expect(new Set(occurrence?.links.map((item) => item.path)).size).toBe(occurrence?.links.length);
    expect(new Set(occurrence?.links.map((item) => item.title)).size).toBe(occurrence?.links.length);
    expect(occurrence?.paragraphs[0]).toContain("sampled entries include");
    expect(occurrence?.links.every((item) => occurrence.paragraphs[0].includes(item.title))).toBe(true);
  });
});
