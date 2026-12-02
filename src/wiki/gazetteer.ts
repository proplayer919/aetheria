import { getUniverseSector } from "../universe/sectors";
import { encodePath, type WikiEntityId } from "./ids";

export interface GazetteerEntry {
  name: string;
  seed: number;
  sx: number;
  sy: number;
  index: number;
  morphology: string;
  path: string;
}

interface GazetteerWorkerResponse {
  entries: GazetteerEntry[];
}

const gazetteerCache = new Map<string, GazetteerEntry[]>();

function cacheKey(universeSeed: number, radius: number): string {
  return `${universeSeed}:${radius}`;
}

function assertRadius(radius: number): void {
  if (!Number.isSafeInteger(radius) || radius < 0) {
    throw new RangeError(`Gazetteer radius must be a non-negative integer; received ${radius}`);
  }
}

function isGazetteerResponse(value: unknown): value is GazetteerWorkerResponse {
  if (typeof value !== "object" || value === null || !("entries" in value)) return false;
  const entries = value.entries;
  return (
    Array.isArray(entries) &&
    entries.every((entry) =>
      typeof entry === "object" &&
      entry !== null &&
      typeof entry.name === "string" &&
      typeof entry.seed === "number" &&
      typeof entry.sx === "number" &&
      typeof entry.sy === "number" &&
      typeof entry.index === "number" &&
      typeof entry.morphology === "string" &&
      typeof entry.path === "string"
    )
  );
}

export function buildGazetteer(universeSeed: number, radius = 50): GazetteerEntry[] {
  assertRadius(radius);
  const entries: GazetteerEntry[] = [];
  for (let sx = -radius; sx <= radius; sx += 1) {
    for (let sy = -radius; sy <= radius; sy += 1) {
      const sector = getUniverseSector(sx, sy, universeSeed);
      for (const galaxy of sector.galaxies) {
        const id: WikiEntityId = {
          kind: "galaxy",
          universeSeed,
          sx,
          sy,
          index: galaxy.indexInSector,
        };
        entries.push({
          name: galaxy.name,
          seed: galaxy.seed,
          sx,
          sy,
          index: galaxy.indexInSector,
          morphology: galaxy.morphology,
          path: encodePath(id),
        });
      }
    }
  }
  return entries;
}

export function loadGazetteer(
  universeSeed: number,
  workerFactory: () => Worker = () =>
    new Worker(new URL("./gazetteer.worker.ts", import.meta.url), { type: "module" }),
  radius = 50,
): Promise<GazetteerEntry[]> {
  assertRadius(radius);
  const key = cacheKey(universeSeed, radius);
  const cached = gazetteerCache.get(key);
  if (cached) return Promise.resolve(cached);

  return new Promise((resolve, reject) => {
    let worker: Worker | undefined;
    let settled = false;

    const finish = (entries: GazetteerEntry[]): void => {
      if (settled) return;
      settled = true;
      worker?.terminate();
      gazetteerCache.set(key, entries);
      resolve(entries);
    };

    const fallback = (): void => {
      if (settled) return;
      try {
        finish(buildGazetteer(universeSeed, radius));
      } catch (error) {
        settled = true;
        worker?.terminate();
        reject(error);
      }
    };

    try {
      worker = workerFactory();
    } catch {
      fallback();
      return;
    }

    worker.onmessage = (event: MessageEvent<unknown>) => {
      if (isGazetteerResponse(event.data)) finish(event.data.entries);
      else fallback();
    };
    worker.onerror = fallback;

    try {
      worker.postMessage({ universeSeed, radius });
    } catch {
      fallback();
    }
  });
}
