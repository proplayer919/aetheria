import { AMU_KG, EARTH_MASS_KG, EARTH_RADIUS_M, G, K_B } from "./constants";

/**
 * Escape velocity: v_esc = sqrt(2 * G * M / R) in km/s (Earth = 11.186 km/s).
 */
export function escapeVelocityKms(massEarth: number, radiusEarth: number): number {
  const mKg = Math.max(1e-6, massEarth) * EARTH_MASS_KG;
  const rM = Math.max(1e-4, radiusEarth) * EARTH_RADIUS_M;
  return Math.sqrt((2 * G * mKg) / rM) / 1000;
}

/**
 * Jeans thermal escape parameter: lambda = (m_mol * v_esc^2) / (2 * k_B * T).
 */
export function jeansEscapeParameter(tempK: number, molecularMassAmu: number, escapeVelocityKmsVal: number): number {
  const mKg = Math.max(1, molecularMassAmu) * AMU_KG;
  const vMs = Math.max(0, escapeVelocityKmsVal) * 1000;
  const t = Math.max(1, tempK);
  return (mKg * vMs * vMs) / (2 * K_B * t);
}

/**
 * Atmospheric retention criterion (Catling & Kasting 2017):
 * A species is retained over geologic time (~Gyr) when lambda >= 6 * (1 + ln(max(1, ageGyr))).
 */
export function retainsGas(
  tempK: number,
  molecularMassAmu: number,
  escapeVelocityKmsVal: number,
  escapeTimeGyr: number,
): boolean {
  const lambda = jeansEscapeParameter(tempK, molecularMassAmu, escapeVelocityKmsVal);
  const threshold = 6 * (1 + 0.35 * Math.log(Math.max(1, escapeTimeGyr)));
  return lambda >= threshold;
}

/**
 * Atmospheric scale height: H = k_B * T / (mu * g) in km.
 */
export function scaleHeightKm(tempK: number, meanMolecularMassAmu: number, gravityG: number): number {
  const muKg = Math.max(1, meanMolecularMassAmu) * AMU_KG;
  const gMs2 = Math.max(1e-4, gravityG) * 9.80665;
  return (K_B * Math.max(1, tempK)) / (muKg * gMs2) / 1000;
}
