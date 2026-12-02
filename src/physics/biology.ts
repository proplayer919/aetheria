/**
 * Lindeman (1942) ecological trophic transfer efficiency: 5% to 20% between trophic levels.
 */
export const TROPHIC_EFFICIENCY_RANGE = [0.05, 0.2] as const;

/**
 * Maximum sustainable predator biomass for a given prey biomass (20% upper trophic bound).
 */
export function predatorBiomassLimit(preyBiomass: number): number {
  return Math.max(0, preyBiomass) * TROPHIC_EFFICIENCY_RANGE[1];
}
