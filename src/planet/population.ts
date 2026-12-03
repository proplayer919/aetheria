import { getSystemCatalog } from "../galaxy/systemCatalog";
import type { Building, GalaxyDetail, Planet, Settlement, StarSystem } from "../types";

type PopulatedSettlement = Pick<Settlement, "population">;

export function estimateSettlementPopulation(
  settlements: readonly PopulatedSettlement[],
): number {
  return settlements.reduce((total, settlement) => total + settlement.population, 0);
}

export function estimatePlanetPopulation(planet: Planet): number {
  return planet.isBelt ? 0 : estimateSettlementPopulation(planet.cartography.settlements);
}

export function estimateSystemPopulation(system: Pick<StarSystem, "planets">): number {
  return system.planets.reduce((total, planet) => total + estimatePlanetPopulation(planet), 0);
}

export function estimateGalaxyPopulation(galaxy: GalaxyDetail): number {
  const catalog = getSystemCatalog(galaxy);
  const sampleIds = catalog.sample(64, galaxy.meta.seed);
  if (sampleIds.length === 0) return 0;
  let samplePop = 0;
  let count = 0;
  for (const id of sampleIds) {
    const sys = catalog.resolveSystem(id);
    if (!sys) continue;
    samplePop += estimateSystemPopulation(sys);
    count++;
  }
  if (count === 0) return 0;
  return Math.round((samplePop / count) * galaxy.catalogTotal);
}

function buildingPopulationWeight(role: string): number {
  if (/\b(habitat|residential|dwelling|housing)\b/i.test(role)) return 8;
  if (/\b(governance|archive|starport|forum|exchange|civic)\b/i.test(role)) return 1.5;
  return 1;
}

export function estimateBuildingPopulations(
  settlement: {
    population: Settlement["population"];
    buildings: readonly Pick<Building, "id" | "role">[];
  },
): ReadonlyMap<number, number> {
  const { buildings } = settlement;
  if (buildings.length === 0) return new Map();

  const population = Math.max(0, Math.floor(settlement.population));
  const weights = buildings.map((building) => buildingPopulationWeight(building.role));
  const totalWeight = weights.reduce((total, weight) => total + weight, 0);
  const shares = weights.map((weight) => (population * weight) / totalWeight);
  const estimates = shares.map(Math.floor);
  const remainderOrder = shares
    .map((share, index) => ({ index, fraction: share - estimates[index] }))
    .sort((left, right) => right.fraction - left.fraction || left.index - right.index);

  for (let remaining = population - estimates.reduce((total, estimate) => total + estimate, 0), i = 0;
    remaining > 0;
    remaining--, i++
  ) {
    estimates[remainderOrder[i % remainderOrder.length].index]++;
  }

  return new Map(buildings.map((building, index) => [building.id, estimates[index]]));
}
