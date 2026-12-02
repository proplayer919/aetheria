import { describe, expect, it } from "vitest";
import { generateStarSystem } from "../../galaxy/generateStarSystem";
import { effectiveTemperatureK } from "../stars";

describe("star generation", () => {
  it("derives temperature from luminosity and radius", () => {
    const system = generateStarSystem(3, 12345, 10, 20, "Spiral Arm 1", 1.0, null);
    for (const star of system.stars) {
      const derived = effectiveTemperatureK(star.lumSolar, star.radiusSolar);
      expect(Math.abs(star.tempK - derived) / derived).toBeLessThan(0.01);
      expect(star.initialMassSolar).toBeGreaterThan(0);
      expect(star.luminosityClass).toBeTruthy();
    }
  });
});
