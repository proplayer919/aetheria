import { hexToRgb } from "../lib/colors";
import { fbm2D, hashSeed } from "../lib/prng";
import type { CartographyBiome, SolidPlanet } from "../types";

const planetMapCache = new Map<string, HTMLCanvasElement>();
const biomeTopDownCache = new Map<string, HTMLCanvasElement>();

export function clearRenderCaches(): void {
  planetMapCache.clear();
  biomeTopDownCache.clear();
}

export function getPlanetRenderedCanvas(
  planet: SolidPlanet,
  requestedScale: number = 1,
): HTMLCanvasElement {
  const detailScale = requestedScale >= 4 ? 4 : requestedScale >= 2 ? 2 : 1;
  const cacheKey = `${planet.seed}:${detailScale}`;
  const cached = planetMapCache.get(cacheKey);
  if (cached) return cached;

  const offW = 360 * detailScale;
  const offH = 180 * detailScale;
  const off = document.createElement("canvas");
  off.width = offW;
  off.height = offH;
  const octx = off.getContext("2d")!;

  const seaLevel = planet.hasLiquid ? (planet.type === "Pelagic Ocean World" ? 0.64 : 0.48) : -1;
  const deg = planet.degradation;
  const floraColor = planet.ecology.floraColor || "#16a34a";

  for (let py = 0; py < offH; py++) {
    const latNorm = (py / offH) * 2 - 1;
    const absLat = Math.abs(latNorm);

    for (let px = 0; px < offW; px++) {
      const angle = (px / offW) * Math.PI * 2;
      const nx = Math.cos(angle) * 2.2 + 4.0;
      const nz = Math.sin(angle) * 2.2 + 4.0;
      const ny = latNorm * 2.4 + 4.0;

      if (planet.type.includes("Giant")) {
        const band = Math.sin(latNorm * 18 + fbm2D(nx * 1.5, ny * 3, planet.seed, 3) * 3.5);
        octx.fillStyle = band > 0.25 ? planet.secondaryColor : band < -0.3 ? "#1e293b" : planet.color;
        octx.fillRect(px, py, 1, 1);
        continue;
      }

      const elev = fbm2D(nx, ny + nz * 0.45, planet.seed, 5);
      const moist = fbm2D(nx + 11.3, ny + 7.7, planet.seed + 55, 3);

      if ((planet.hasLiquid || planet.type === "Cryo-Dwarf") && absLat > 0.8 + (elev - 0.5) * 0.14) {
        octx.fillStyle = "#e2e8f0";
      } else if (elev < seaLevel) {
        const depth = elev / Math.max(0.01, seaLevel);
        octx.fillStyle = depth < 0.55 ? "#0c4a6e" : depth < 0.85 ? "#0369a1" : "#0284c7";
      } else {
        const landH = seaLevel > 0 ? (elev - seaLevel) / Math.max(0.01, 1 - seaLevel) : elev;
        if (landH > 0.72) {
          octx.fillStyle = "#94a3b8";
        } else if (landH > 0.52) {
          octx.fillStyle = "#57534e";
        } else if (planet.hasBiosphere) {
          if (deg > 0.65 && moist < 0.55) {
            octx.fillStyle = "#92400e";
          } else if (moist > 0.36) {
            octx.fillStyle = floraColor;
          } else {
            octx.fillStyle = "#b45309";
          }
        } else {
          octx.fillStyle = elev > 0.5 ? planet.secondaryColor : planet.color;
        }
      }
      octx.fillRect(px, py, 1, 1);
    }
  }

  if (planetMapCache.size > 24) {
    const oldest = planetMapCache.keys().next().value;
    if (oldest !== undefined) planetMapCache.delete(oldest);
  }
  planetMapCache.set(cacheKey, off);
  return off;
}

export function getBiomeTopDownCanvas(planet: SolidPlanet, biome: CartographyBiome): HTMLCanvasElement {
  const cacheKey = `${planet.seed}:${biome.id}`;
  const cached = biomeTopDownCache.get(cacheKey);
  if (cached) return cached;

  const offW = 420;
  const offH = 260;
  const off = document.createElement("canvas");
  off.width = offW;
  off.height = offH;
  const octx = off.getContext("2d")!;

  const seedBase = hashSeed(planet.seed, 9000 + biome.id);
  const deg = planet.degradation;
  const floraHex = planet.ecology.floraColor || "#16a34a";

  const baseRgb = hexToRgb(biome.color);
  const floraRgb = hexToRgb(floraHex);

  const img = octx.createImageData(offW, offH);
  const data = img.data;

  for (let py = 0; py < offH; py++) {
    for (let px = 0; px < offW; px++) {
      const nx = px * 0.014 + biome.id * 3.7;
      const ny = py * 0.014 + biome.id * 2.1;

      const elev = fbm2D(nx, ny, seedBase, 5);
      const elevRight = fbm2D(nx + 0.025, ny, seedBase, 5);
      const elevDown = fbm2D(nx, ny + 0.025, seedBase, 5);
      const detail = fbm2D(nx * 3.2, ny * 3.2, seedBase + 31, 3);

      const riverWave = Math.sin(px * 0.012 + fbm2D(nx * 0.8, ny * 0.8, seedBase + 77, 3) * 4.5);
      const riverDist = Math.abs(py / offH - (0.52 + riverWave * 0.22));
      const isWater = planet.hasLiquid && (biome.kind === "Deep Ocean" || elev < 0.31 || riverDist < 0.026);

      const contourDist = Math.abs(elev * 12.5 - Math.round(elev * 12.5));
      const isContour = !isWater && contourDist < 0.045;

      const slope = ((elev - elevRight) + (elev - elevDown)) * 4.8;
      const shade = Math.max(0.62, Math.min(1.38, 1.0 + slope));

      let r = baseRgb[0];
      let g = baseRgb[1];
      let b = baseRgb[2];

      if (isWater) {
        const depth = biome.kind === "Deep Ocean" ? 0.65 : Math.max(0.45, 1.0 - riverDist * 14);
        r = Math.round(6 * depth + 14);
        g = Math.round(95 * depth + 35);
        b = Math.round(165 * depth + 55);
      } else if (planet.hasBiosphere && !planet.type.includes("Giant")) {
        const vegMix = deg > 0.68 ? 0.15 : Math.max(0.15, Math.min(0.85, detail * 1.1));
        r = r * (1 - vegMix) + floraRgb[0] * vegMix;
        g = g * (1 - vegMix) + floraRgb[1] * vegMix;
        b = b * (1 - vegMix) + floraRgb[2] * vegMix;

        if (elev > 0.72) {
          r = r * 0.45 + 135 * 0.55;
          g = g * 0.45 + 130 * 0.55;
          b = b * 0.45 + 125 * 0.55;
        }
      }

      if (!isWater) {
        r *= shade;
        g *= shade;
        b *= shade;
        if (isContour) {
          r *= 0.78;
          g *= 0.82;
          b *= 0.85;
        }
      }

      const idx = (py * offW + px) * 4;
      data[idx] = Math.max(0, Math.min(255, r));
      data[idx + 1] = Math.max(0, Math.min(255, g));
      data[idx + 2] = Math.max(0, Math.min(255, b));
      data[idx + 3] = 255;
    }
  }

  octx.putImageData(img, 0, 0);

  if (biomeTopDownCache.size > 24) {
    const oldest = biomeTopDownCache.keys().next().value;
    if (oldest !== undefined) biomeTopDownCache.delete(oldest);
  }
  biomeTopDownCache.set(cacheKey, off);
  return off;
}
