import { describe, expect, it } from "vitest";
import { escapeVelocityKms } from "../atmospheres";
import { bulkDensityGcc, equilibriumTemperatureK } from "../planets";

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
});
