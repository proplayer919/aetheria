import { describe, expect, it } from "vitest";
import { buildGazetteer } from "../gazetteer";
import { parseCoordinateQuery, search } from "../search";

const gazetteer = buildGazetteer(42077, 1);

describe("search", () => {
  it("parses coordinates", () => {
    expect(parseCoordinateQuery("sector 12,-3")).toEqual({ sx: 12, sy: -3 });
    expect(parseCoordinateQuery("12,-3")).toEqual({ sx: 12, sy: -3 });
    expect(parseCoordinateQuery("nope")).toBeNull();
  });

  it("finds a galaxy by name", () => {
    const results = search(gazetteer[0].name.slice(0, 4), 42077, gazetteer, []);
    expect(results.some((result) => result.path === gazetteer[0].path)).toBe(true);
  });

  it("finds a galaxy by seed", () => {
    const results = search(String(gazetteer[0].seed), 42077, gazetteer, []);
    expect(results.some((result) => result.path === gazetteer[0].path)).toBe(true);
  });

  it("returns a sector result for coordinates", () => {
    const results = search("sector 0,0", 42077, gazetteer, []);
    expect(results.some((result) => result.path === "42077/sector/0/0")).toBe(true);
  });

  it("prioritizes canonical paths and caps results at 40", () => {
    const canonical = gazetteer[0].path;
    const visited = [{
      title: canonical,
      path: canonical,
      universeSeed: 42077,
      visitedAt: 1,
    }];
    expect(search(canonical, 42077, gazetteer, visited)[0].path).toBe(canonical);

    const manyEntries = Array.from({ length: 45 }, (_, index) => ({
      name: `Galaxy ${index}`,
      seed: index,
      sx: 0,
      sy: 0,
      index,
      morphology: "Spiral",
      path: `42077/g/0/0/${index}`,
    }));
    const results = search("sector 0,0", 42077, manyEntries, []);
    expect(results).toHaveLength(40);
    expect(results[0].path).toBe("42077/sector/0/0");
  });
});
