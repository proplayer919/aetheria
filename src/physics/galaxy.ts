/**
 * M-M_bulge scaling relation (Kormendy & Ho 2013):
 * M_BH ~ 0.0049 * M_bulge (in M_sun). Spiral bulges hold ~20% of stellar mass; ellipticals ~90%.
 */
export function centralBlackHoleMassSolar(input: {
  starCountBillions: number;
  morphology: string;
  ageGyr: number;
}): number {
  const stellarMassSolar = Math.max(0.1, input.starCountBillions) * 1e9 * 0.65;
  const bulgeFrac = input.morphology === "Elliptical" ? 0.9 : input.morphology.includes("Spiral") ? 0.22 : 0.12;
  const ageFactor = 0.7 + 0.3 * Math.min(1, input.ageGyr / 12);
  return Math.max(1e5, stellarMassSolar * bulgeFrac * 0.0049 * ageFactor);
}

/**
 * Continuous 2D stellar surface density profile for a galaxy (bulge + spiral arms + exponential disk).
 */
export function galaxyDensityAt(
  input: { morphology: string; armCount: number; tilt: number; worldRadius: number },
  x: number,
  y: number,
): number {
  const R = Math.max(50, input.worldRadius);
  const ty = input.morphology === "Elliptical" ? y / 0.78 : y / Math.max(0.25, input.tilt);
  const r = Math.hypot(x, ty);
  if (r > R * 1.15) return 0;

  const bulgeScale = R * 0.18;
  const diskScale = R * 0.42;
  const bulge = 1.6 * Math.exp(-r / bulgeScale);
  const disk = Math.exp(-r / diskScale);

  if (input.morphology.includes("Spiral") && input.armCount > 0) {
    const theta = Math.atan2(ty, x);
    const t = Math.min(1, r / R);
    const spiralPhase = theta - t * 4.1;
    const armSignal = 0.5 + 0.5 * Math.cos(input.armCount * spiralPhase);
    return bulge + disk * (0.35 + 0.65 * Math.pow(armSignal, 1.5));
  }

  return bulge + disk;
}

/**
 * Classifies a galactic coordinate (x, y) into a named structural region.
 */
export function galaxyRegionAt(
  input: { morphology: string; armCount: number; tilt: number; worldRadius: number },
  x: number,
  y: number,
): string {
  const R = Math.max(50, input.worldRadius);
  const ty = input.morphology === "Elliptical" ? y / 0.78 : y / Math.max(0.25, input.tilt);
  const r = Math.hypot(x, ty);

  if (input.morphology === "Elliptical") {
    return r < R * 0.24 ? "Galactic Bulge" : "Spheroid Halo";
  }

  if (input.morphology.includes("Spiral")) {
    if (r < R * 0.22) return "Galactic Bulge";
    const arms = Math.max(1, input.armCount);
    const theta = Math.atan2(ty, x);
    const t = Math.min(1, r / R);
    const raw = (theta - t * 4.1) % (Math.PI * 2);
    const norm = raw < 0 ? raw + Math.PI * 2 : raw;
    const armIdx = Math.floor((norm / (Math.PI * 2)) * arms) % arms;
    return `Spiral Arm ${armIdx + 1}`;
  }

  return r < R * 0.22 ? "Galactic Core" : "Starburst Knot";
}
