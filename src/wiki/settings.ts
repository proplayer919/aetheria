export const DEFAULT_UNIVERSE_SEED = 42077;

export const UNIVERSE_SEED_STORAGE_KEY = "aetheria.universeSeed";

const MIN_UNIVERSE_SEED = 1;
const MAX_UNIVERSE_SEED = 999999999;

const SEED_PATTERN = /^[1-9]\d*$/;

export interface SeedStorage {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
  removeItem(key: string): void;
}

const memoryValues = new Map<string, string>();

const memoryStorage: SeedStorage = {
  getItem: (key) => memoryValues.get(key) ?? null,
  setItem: (key, value) => void memoryValues.set(key, value),
  removeItem: (key) => void memoryValues.delete(key),
};

function defaultStorage(): SeedStorage {
  if (typeof window === "undefined") {
    return memoryStorage;
  }

  try {
    return window.localStorage;
  } catch {
    return memoryStorage;
  }
}

export function resolveSeedStorage(storage?: SeedStorage): SeedStorage {
  return storage ?? defaultStorage();
}

export function isValidUniverseSeed(value: string | number): boolean {
  if (typeof value === "string") {
    if (!SEED_PATTERN.test(value)) {
      return false;
    }
  }

  const seed = typeof value === "string" ? Number(value) : value;

  return Number.isInteger(seed) && seed >= MIN_UNIVERSE_SEED && seed <= MAX_UNIVERSE_SEED;
}

export function readUniverseSeed(storage?: SeedStorage): number {
  const store = resolveSeedStorage(storage);
  const raw = store.getItem(UNIVERSE_SEED_STORAGE_KEY);

  if (raw !== null && isValidUniverseSeed(raw)) {
    return Number(raw);
  }

  return DEFAULT_UNIVERSE_SEED;
}

export function writeUniverseSeed(seed: number, storage?: SeedStorage): number {
  if (!isValidUniverseSeed(seed)) {
    throw new RangeError(
      `Universe seed must be an integer from ${MIN_UNIVERSE_SEED} to ${MAX_UNIVERSE_SEED}; received ${String(seed)}`,
    );
  }

  const store = resolveSeedStorage(storage);
  store.setItem(UNIVERSE_SEED_STORAGE_KEY, String(seed));

  return seed;
}

export function randomUniverseSeed(random: () => number = Math.random): number {
  return 10000 + Math.floor(random() * 890000);
}
