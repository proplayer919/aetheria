import { describe, expect, it } from "vitest";
import { generateStarSystem } from "../../galaxy/generateStarSystem";
import { effectiveTemperatureK, habitableZoneAu } from "../stars";

describe("cross-generator invariants", () => {
  it("keeps every generated system physically bounded", () => {
    for (let seed = 1; seed <= 60; seed++) {
      const system = generateStarSystem(seed, seed * 7919, seed, -seed, "Spiral Arm 1", 0.8, null);
      expect(system.habZoneAu[0]).toBeCloseTo(habitableZoneAu(system.habitableLum)[0], 1);
      expect(system.habZoneAu[1]).toBeCloseTo(habitableZoneAu(system.habitableLum)[1], 1);
      for (const star of system.stars) {
        if (star.tempK !== undefined) {
          expect(Math.abs(star.tempK - effectiveTemperatureK(star.lumSolar, star.radiusSolar)) / star.tempK).toBeLessThan(0.01);
        } else {
          expect(star.objectClass).toBe("stellar-black-hole");
        }
      }
    }
  });
});
