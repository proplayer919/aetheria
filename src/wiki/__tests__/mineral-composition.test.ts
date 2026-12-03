import { describe, expect, it } from "vitest";
import { MINERAL_SPECIES } from "../../physics/geology";
import { createMineralAtomModel } from "../mineralComposition";

describe("mineral atom composition", () => {
  it("builds the exact atom counts for a beryl formula unit", () => {
    const model = createMineralAtomModel("Be₃Al₂Si₆O₁₈", "Hexagonal");
    const counts = Object.fromEntries(model.composition.map(({ element, count }) => [element, count]));

    expect(counts).toEqual({ Be: 3, Al: 2, Si: 6, O: 18 });
    expect(model.atoms).toHaveLength(29);
    expect(model.variableSites).toEqual([]);
  });

  it("uses a visible endmember for minerals with substitution sites", () => {
    const model = createMineralAtomModel("Ca₅(PO₄)₃(F,Cl,OH)", "Hexagonal");
    const counts = Object.fromEntries(model.composition.map(({ element, count }) => [element, count]));

    expect(counts).toEqual({ Ca: 5, P: 3, O: 12, F: 1 });
    expect(model.variableSites).toEqual([["F", "Cl", "OH"]]);
  });

  it("applies hydrate coefficients across a mineral formula", () => {
    const model = createMineralAtomModel("CaSO₄·2H₂O", "Monoclinic");
    const counts = Object.fromEntries(model.composition.map(({ element, count }) => [element, count]));

    expect(counts).toEqual({ Ca: 1, S: 1, O: 6, H: 4 });
    expect(model.atoms).toHaveLength(12);
  });

  it("parses every mineral formula in the world-generation catalog", () => {
    for (const species of MINERAL_SPECIES) {
      const model = createMineralAtomModel(species.formula, species.crystalSystem);
      expect(model.atoms.length, species.name).toBeGreaterThan(0);
      expect(model.atoms.length, species.name).toBe(
        model.composition.reduce((total, item) => total + item.count, 0),
      );
    }
  });
});
