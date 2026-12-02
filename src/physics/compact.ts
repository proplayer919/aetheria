import type { CompactObject } from "../types";
import { C_MS, G, SOLAR_LUM_W, SOLAR_MASS_KG } from "./constants";

/**
 * Schwarzschild radius: R_s = 2 G M / c^2 in km (~2.953 km per solar mass).
 */
export function schwarzschildRadiusKm(massSolar: number): number {
  const mKg = Math.max(1e-6, massSolar) * SOLAR_MASS_KG;
  return (2 * G * mKg) / (C_MS * C_MS) / 1000;
}

/**
 * Eddington luminosity (electron scattering in ionized hydrogen):
 * L_Edd ~ 1.26e31 W * (M / M_sun) = 3.2e4 L_sun * (M / M_sun).
 */
export function eddingtonLuminosityW(massSolar: number): number {
  return 3.2e4 * Math.max(1e-6, massSolar) * SOLAR_LUM_W;
}

/**
 * Unified AGN classification (Urry & Padovani 1995) by Eddington ratio, jet power, and viewing angle.
 */
export function agnClass(input: {
  eddingtonRatio: number;
  jetPowerW: number;
  viewingAngleDeg: number;
}): CompactObject["agnClass"] {
  if (input.eddingtonRatio <= 1e-4) return "quiet";
  if (input.eddingtonRatio < 0.01) return "liner";
  const radioLoud = input.jetPowerW >= 1e36;
  if (radioLoud) {
    if (input.viewingAngleDeg < 15) return "blazar";
    if (input.eddingtonRatio < 0.1) return "radio-galaxy";
    return "quasar";
  }
  if (input.eddingtonRatio >= 0.1) return "quasar";
  return "seyfert";
}
