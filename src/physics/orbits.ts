import { AU_M, EARTH_MASS_KG, SOLAR_MASS_KG, SOLAR_RADIUS_M } from "./constants";

/**
 * Kepler's third law: P^2 = a^3 / (M_1 + M_2) in years, AU, and solar masses.
 */
export function keplerPeriodYears(orbitAu: number, totalMassSolar: number): number {
  const a = Math.max(1e-6, orbitAu);
  const m = Math.max(1e-6, totalMassSolar);
  return Math.sqrt((a * a * a) / m);
}

/**
 * Hill sphere radius: r_H = a * (m_p / (3 * M_*))^(1/3).
 */
export function hillRadiusAu(orbitAu: number, planetMassEarth: number, starMassSolar: number): number {
  const mPlanetSolar = (Math.max(1e-9, planetMassEarth) * EARTH_MASS_KG) / SOLAR_MASS_KG;
  return Math.max(1e-6, orbitAu) * Math.cbrt(mPlanetSolar / (3 * Math.max(1e-6, starMassSolar)));
}

/**
 * Fluid Roche limit around a stellar primary:
 * d = 2.44 * R_primary * (rho_primary / rho_planet)^(1/3), converted to AU.
 */
export function rocheLimitAu(
  _planetRadiusEarth: number,
  planetDensityGcc: number,
  primaryMassSolar: number,
): number {
  const primaryRadiusM = Math.pow(Math.max(0.08, primaryMassSolar), 0.8) * SOLAR_RADIUS_M;
  const primaryVolCm3 = (4 / 3) * Math.PI * Math.pow(primaryRadiusM * 100, 3);
  const primaryDensityGcc = (Math.max(0.08, primaryMassSolar) * SOLAR_MASS_KG * 1000) / primaryVolCm3;
  const rocheM = 2.44 * primaryRadiusM * Math.cbrt(primaryDensityGcc / Math.max(0.1, planetDensityGcc));
  return rocheM / AU_M;
}

/**
 * Fluid Roche limit around a planet (for ring systems):
 * d = 2.44 * R_planet * (rho_planet / rho_satellite)^(1/3) in km.
 */
export function planetRingRocheLimitKm(
  planetRadiusKm: number,
  planetDensityGcc: number,
  satelliteDensityGcc = 0.9,
): number {
  return 2.44 * Math.max(1, planetRadiusKm) * Math.cbrt(Math.max(0.1, planetDensityGcc) / Math.max(0.1, satelliteDensityGcc));
}
