import { describe, expect, it } from "vitest";
import { listCategory } from "../categories";
import { parsePath } from "../ids";

describe("categories", () => {
  it("lists gazetteer galaxies by morphology", () => {
    const category = listCategory(42077, "gazetteer", "galaxies-by-morphology");
    expect(category).not.toBeNull();
    expect(category!.entries.length).toBeGreaterThan(0);
    expect(category!.entries.every((entry) => parsePath(entry.path) !== null)).toBe(true);
  });

  it("lists planets by type inside a galaxy", () => {
    const category = listCategory(
      42077,
      { universeSeed: 42077, sx: 0, sy: 0, index: 0 },
      "planets-by-type",
    );
    expect(category).not.toBeNull();
    expect(category!.entries.length).toBeGreaterThan(0);
  });

  it("returns null for unknown categories", () => {
    expect(listCategory(42077, "gazetteer", "nope")).toBeNull();
  });
});
