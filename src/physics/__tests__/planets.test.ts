import { describe, expect, it } from "vitest";
import { escapeVelocityKms } from "../atmospheres";
import { bulkDensityGcc, equilibriumTemperatureK, massRadiusEarth } from "../planets";

describe("planetary physics", () => {
  it("gives Earth the standard escape velocity", () => {
    expect(escapeVelocityKms(1, 1)).toBeCloseTo(11.19, 0);
  });

  it("gives Earth an equilibrium temperature near 255 K at bond albedo 0.3", () => {
    expect(equilibriumTemperatureK(1, 1, 0.3)).toBeCloseTo(255, 0);
  });

  it("computes Earth's bulk density", () => {
    expect(bulkDensityGcc(1, 1)).toBeCloseTo(5.51, 1);
  });

  it("uses a mass-radius relation that does not make massive gas giants inflate without bound", () => {
    expect(massRadiusEarth(17.15, "Ice Giant")).toBeCloseTo(4.3, 0);
    expect(massRadiusEarth(318, "Gas Giant")).toBeLessThan(15);
    expect(massRadiusEarth(380, "Gas Giant")).toBeCloseTo(13.6, 0);
    expect(massRadiusEarth(1000, "Gas Giant")).toBeLessThan(massRadiusEarth(380, "Gas Giant"));
  });
});
