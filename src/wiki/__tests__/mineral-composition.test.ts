import { describe, expect, it } from "vitest";
import { MINERAL_SPECIES } from "../../physics/geology";
import { parseMineralComposition } from "../mineralComposition";

describe("mineral formula composition", () => {
  it("parses exact atom counts for a fixed beryl formula unit", () => {
    const model = parseMineralComposition("Be₃Al₂Si₆O₁₈");
    const counts = Object.fromEntries(model.composition.map(({ element, count }) => [element, count]));

    expect(counts).toEqual({ Be: 3, Al: 2, Si: 6, O: 18 });
    expect(model.atomCount).toBe(29);
    expect(model.variableSites).toEqual([]);
  });

  it("does not assume one element for a variable apatite site", () => {
    const model = parseMineralComposition("Ca₅(PO₄)₃(F,Cl,OH)");
    const counts = Object.fromEntries(model.composition.map(({ element, count }) => [element, count]));

    expect(counts).toEqual({ Ca: 5, P: 3, O: 12 });
    expect(model.atomCount).toBeNull();
    expect(model.variableSites).toEqual([["F", "Cl", "OH"]]);
  });

  it("applies hydrate coefficients across a mineral formula", () => {
    const model = parseMineralComposition("CaSO₄·2H₂O");
    const counts = Object.fromEntries(model.composition.map(({ element, count }) => [element, count]));

    expect(counts).toEqual({ Ca: 1, S: 1, O: 6, H: 4 });
    expect(model.atomCount).toBe(12);
  });

  it("parses every mineral formula in the world-generation catalog", () => {
    for (const species of MINERAL_SPECIES) {
      const model = parseMineralComposition(species.formula);
      expect(model.composition.length, species.name).toBeGreaterThan(0);
      if (model.atomCount !== null) {
        expect(model.atomCount, species.name).toBe(
          model.composition.reduce((total, item) => total + item.count, 0),
        );
      }
    }
  });
});
