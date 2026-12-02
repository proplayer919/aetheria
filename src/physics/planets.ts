import { SOLAR_LUM_W, AU_M, SIGMA_SB } from "./constants";

/**
 * Planetary radiative equilibrium temperature:
 * T_eq = (L * (1 - A) / (16 * pi * sigma * a^2))^(1/4).
 */
export function equilibriumTemperatureK(lumSolar: number, orbitAu: number, bondAlbedo: number): number {
  const lW = Math.max(1e-9, lumSolar) * SOLAR_LUM_W;
  const aM = Math.max(1e-4, orbitAu) * AU_M;
  const a = Math.max(0, Math.min(0.99, bondAlbedo));
  return Math.pow((lW * (1 - a)) / (16 * Math.PI * SIGMA_SB * aM * aM), 0.25);
}

/**
 * Empirical mass-radius power laws (Chen & Kipping 2017):
 * R/R_earth = M^0.28 for rocky/super-Earth, M^0.55 for volatile-rich/giants.
 */
export function massRadiusEarth(massEarth: number, planetClass: string): number {
  const m = Math.max(1e-4, massEarth);
  const lower = planetClass.toLowerCase();
  if (lower.includes("giant") || lower.includes("neptune") || lower.includes("jovian")) {
    return Math.pow(m, 0.55);
  }
  return Math.pow(m, 0.28);
}

/**
 * Bulk density in g/cm^3 (Earth = 5.514 g/cm^3).
 */
export function bulkDensityGcc(massEarth: number, radiusEarth: number): number {
  const r = Math.max(1e-4, radiusEarth);
  return 5.514 * (Math.max(1e-6, massEarth) / (r * r * r));
}

/**
 * Classifies planet into standard exoplanet mass-radius-temperature regimes.
 */
export function classifyPlanet(input: {
  massEarth: number;
  radiusEarth: number;
  equilibriumTempK: number;
  hasAtmosphere: boolean;
}): "terrestrial" | "super-earth" | "mini-neptune" | "ice-giant" | "gas-giant" | "dwarf" {
  if (input.massEarth >= 50) return "gas-giant";
  if (input.massEarth >= 10) return "ice-giant";
  if (input.massEarth >= 2.2 && (input.radiusEarth >= 1.6 || input.hasAtmosphere)) return "mini-neptune";
  if (input.massEarth >= 1.8) return "super-earth";
  if (input.massEarth < 0.1) return "dwarf";
  return "terrestrial";
}
