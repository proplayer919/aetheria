import { randFloat } from "../lib/prng";
import type { RacePalette, SpectralClass } from "../types";

export const RACE_PALETTES: RacePalette[] = [
  { primary: "#22d3ee", glow: "rgba(34, 211, 238, 0.16)" },
  { primary: "#f472b6", glow: "rgba(244, 114, 182, 0.16)" },
  { primary: "#a78bfa", glow: "rgba(167, 139, 250, 0.16)" },
  { primary: "#34d399", glow: "rgba(52, 211, 153, 0.16)" },
  { primary: "#fbbf24", glow: "rgba(251, 191, 36, 0.16)" },
  { primary: "#fb7185", glow: "rgba(251, 113, 133, 0.16)" },
];

export const SPECTRAL_CLASSES: SpectralClass[] = [
  { code: "O", temp: 34000, color: "#9bb0ff", massMin: 16, massMax: 45, weight: 0.02 },
  { code: "B", temp: 18000, color: "#aabfff", massMin: 2.5, massMax: 15, weight: 0.05 },
  { code: "A", temp: 8500, color: "#cad7ff", massMin: 1.5, massMax: 2.4, weight: 0.1 },
  { code: "F", temp: 6500, color: "#f8f7ff", massMin: 1.1, massMax: 1.45, weight: 0.16 },
  { code: "G", temp: 5750, color: "#fff4ea", massMin: 0.85, massMax: 1.08, weight: 0.22 },
  { code: "K", temp: 4400, color: "#ffd2a1", massMin: 0.5, massMax: 0.82, weight: 0.25 },
  { code: "M", temp: 3100, color: "#ffcc6f", massMin: 0.12, massMax: 0.48, weight: 0.2 },
];

export function pickSpectralClass(seed: number): SpectralClass {
  const r = randFloat(seed, 1);
  let acc = 0;
  for (const s of SPECTRAL_CLASSES) {
    acc += s.weight;
    if (r <= acc) return s;
  }
  return SPECTRAL_CLASSES[4];
}
