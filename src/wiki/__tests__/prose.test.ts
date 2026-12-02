import { describe, expect, it } from "vitest";
import { categoriesForEntity } from "../category-links";
import { createProse, sentenceBank } from "../content/prose";
import { resolveEntity } from "../resolve";

describe("prose", () => {
  it("is deterministic for a seed", () => {
    const a = createProse(42077);
    const b = createProse(42077);
    expect(a.pick(["a", "b", "c"], 1)).toBe(b.pick(["a", "b", "c"], 1));
  });

  it("fills facts", () => {
    const prose = createProse(42077);
    expect(prose.fill("{name} orbits {star}.", { name: "Vela", star: "Zel" }, 2)).toBe("Vela orbits Zel.");
  });

  it("throws on missing facts", () => {
    const prose = createProse(42077);
    expect(() => prose.fill("{missing}", {}, 3)).toThrow("Missing fact: missing");
  });

  it("returns distinct filled sentences", () => {
    const prose = createProse(42077);
    const out = sentenceBank(
      prose,
      ["A {name}", "B {name}", "C {name}", "D {name}"],
      { name: "X" },
      4,
      3,
    );
    expect(out).toHaveLength(3);
    expect(new Set(out).size).toBe(3);
    expect(out.every((sentence) => !sentence.includes("{"))).toBe(true);
  });

  it("varies across seeds", () => {
    const templates = ["A", "B", "C", "D", "E", "F", "G", "H"];
    const first = createProse(1).pick(templates, 9);
    const second = createProse(2).pick(templates, 9);
    expect(first).not.toBe(second);
  });

  it("links entities to their categories in the correct scope", () => {
    const planet = resolveEntity({
      kind: "planet",
      universeSeed: 42077,
      sx: 0,
      sy: 0,
      index: 0,
      systemId: 0,
      planetId: 0,
    });
    expect(planet).not.toBeNull();
    expect(categoriesForEntity(planet!)).toEqual([
      { title: "Planets by type", path: "42077/category/g/0/0/0/planets-by-type" },
    ]);

    const inhabitedPlanet = resolveEntity({
      kind: "planet",
      universeSeed: 42077,
      sx: 0,
      sy: 0,
      index: 0,
      systemId: 0,
      planetId: 2,
    });
    expect(inhabitedPlanet).not.toBeNull();
    expect(categoriesForEntity(inhabitedPlanet!)).toHaveLength(2);

    const galaxy = resolveEntity({ kind: "galaxy", universeSeed: 42077, sx: 0, sy: 0, index: 0 });
    expect(galaxy).not.toBeNull();
    expect(categoriesForEntity(galaxy!)).toHaveLength(3);
    expect(categoriesForEntity(galaxy!)[0].path).toBe(
      "42077/category/gazetteer/galaxies-by-morphology",
    );
  });
});
