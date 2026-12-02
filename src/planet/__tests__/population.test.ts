import { describe, expect, it } from "vitest";
import {
  estimateBuildingPopulations,
  estimateSettlementPopulation,
} from "../population";

describe("population estimates", () => {
  it("totals settlement populations without dropping any residents", () => {
    expect(estimateSettlementPopulation([
      { population: 128_400 },
      { population: 71_600 },
    ])).toBe(200_000);
    expect(estimateSettlementPopulation([])).toBe(0);
  });

  it("allocates a settlement total across buildings and prioritizes habitation", () => {
    const settlement = {
      population: 10_003,
      buildings: [
        { id: 0, role: "Governance Citadel" },
        { id: 1, role: "Primary Habitat Arcology" },
        { id: 2, role: "Geothermal & Core Tap" },
      ],
    };

    const estimates = estimateBuildingPopulations(settlement);

    expect(Array.from(estimates.values()).reduce((total, value) => total + value, 0))
      .toBe(settlement.population);
    expect(estimates.get(1)).toBeGreaterThan(estimates.get(0)!);
    expect(estimateBuildingPopulations({ population: 1, buildings: [] }).size).toBe(0);
  });
});
