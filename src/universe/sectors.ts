import { hashSeed, pick, randInt, randRange } from "../lib/prng";
import type { GalaxyMeta, UniverseSector } from "../types";

export const UNIVERSE_SECTOR_SIZE = 740;

const sectorCache = new Map<string, UniverseSector>();

export function clearSectorCache(): void {
  sectorCache.clear();
}

export function getUniverseSector(sx: number, sy: number, masterSeed: number): UniverseSector {
  const key = `${masterSeed}:${sx}:${sy}`;
  const cached = sectorCache.get(key);
  if (cached) return cached;

  const sSeed = hashSeed(masterSeed, 99991, sx, sy);
  const galaxies: GalaxyMeta[] = [];
  const morphologies = ["Spiral", "Barred Spiral", "Elliptical", "Irregular"];
  const prefixes = ["NGC", "IC", "Aeth", "Vela", "Khor", "Zel", "Myr", "Thal", "Orin", "Syr"];

  const count = randInt(sSeed, 1, 5, 7);
  const originX = sx * UNIVERSE_SECTOR_SIZE;
  const originY = sy * UNIVERSE_SECTOR_SIZE;

  for (let i = 0; i < count; i++) {
    const gSeed = hashSeed(sSeed, 100 + i);
    const t = i / Math.max(1, count - 1) - 0.5;
    const localX = t * (UNIVERSE_SECTOR_SIZE * 0.72) + randRange(gSeed, 1, -110, 110);
    const localY = Math.sin(t * 3.2 + sx * 0.7 + sy * 0.5) * 190 + randRange(gSeed, 2, -115, 115);

    const morph = sx === 0 && sy === 0 && i === 0 ? "Barred Spiral" : pick(morphologies, gSeed, 3);
    const radiusKpc = randRange(gSeed, 4, 24, 68);
    const ageGyr = morph === "Elliptical" ? randRange(gSeed, 5, 10.8, 13.4) : randRange(gSeed, 5, 6.8, 12.4);
    const name = `${pick(prefixes, gSeed, 6)}-${(gSeed % 8999) + 1000}`;
    const starCountBillions = Math.round(radiusKpc * randRange(gSeed, 13, 4.5, 11.2));
    const metallicity = Math.max(
      0.1,
      Math.min(2.5, 0.35 + 0.55 * (ageGyr / 13.4) * (morph === "Elliptical" ? 1.15 : 1) + randRange(gSeed, 14, -0.12, 0.12)),
    );

    galaxies.push({
      uid: `${sx}_${sy}_${i}`,
      sectorX: sx,
      sectorY: sy,
      indexInSector: i,
      seed: gSeed,
      name,
      morphology: morph,
      x: originX + localX,
      y: originY + localY,
      radiusKpc: +radiusKpc.toFixed(1),
      ageGyr: +ageGyr.toFixed(2),
      armCount: morph.includes("Spiral") ? randInt(gSeed, 8, 2, 5) : 0,
      tilt: randRange(gSeed, 10, 0.68, 1.0),
      rotationAngle: randRange(gSeed, 11, 0, Math.PI * 2),
      colorHue: randInt(gSeed, 12, 195, 295),
      starCountBillions,
      metallicity: +metallicity.toFixed(3),
    });
  }

  const sectorData: UniverseSector = { sx, sy, seed: sSeed, galaxies };
  if (sectorCache.size > 80) {
    const oldestKey = sectorCache.keys().next().value;
    if (oldestKey !== undefined) sectorCache.delete(oldestKey);
  }
  sectorCache.set(key, sectorData);
  return sectorData;
}
