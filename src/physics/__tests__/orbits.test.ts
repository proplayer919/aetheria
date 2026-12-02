import { describe, expect, it } from "vitest";
import { hillRadiusAu, keplerPeriodYears, rocheLimitAu } from "../orbits";

describe("orbital physics", () => {
  it("gives Earth a one-year period", () => {
    expect(keplerPeriodYears(1, 1)).toBeCloseTo(1, 6);
  });

  it("gives Earth a Hill radius near 0.01 AU", () => {
    expect(hillRadiusAu(1, 1, 1)).toBeGreaterThan(0.005);
    expect(hillRadiusAu(1, 1, 1)).toBeLessThan(0.02);
  });

  it("keeps the Roche limit inside the Hill radius for a rocky planet", () => {
    expect(rocheLimitAu(1, 5.5, 1)).toBeLessThan(hillRadiusAu(1, 1, 1));
  });
});
