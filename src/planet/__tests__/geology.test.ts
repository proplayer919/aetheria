import { describe, expect, it } from "vitest";
import { generatePlanetGeology } from "../geology";

describe("giant-planet geology", () => {
  it.each(["Gas Giant", "Ice Giant"])("does not invent surface geology for a %s", (planetType) => {
    const geology = generatePlanetGeology(481516, planetType, 1, false, null);

    expect(geology.crustRegime).toContain("No solid surface");
    expect(geology.tectonics).toBe("Deep atmospheric convection");
    expect(geology.rocks).toEqual([]);
    expect(geology.minerals).toEqual([]);
  });
});
