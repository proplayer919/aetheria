import { resolveSeedStorage, type SeedStorage } from "./settings";

const VISITED_STORAGE_KEY = "aetheria.visited";
const MAX_VISITED_ENTRIES = 50;

export interface VisitedEntry {
  title: string;
  path: string;
  universeSeed: number;
  visitedAt: number;
}

function isVisitedEntry(value: unknown): value is VisitedEntry {
  if (typeof value !== "object" || value === null) return false;
  const entry = value as Record<string, unknown>;
  return (
    typeof entry.title === "string" &&
    entry.title.length > 0 &&
    typeof entry.path === "string" &&
    entry.path.length > 0 &&
    typeof entry.universeSeed === "number" &&
    Number.isSafeInteger(entry.universeSeed) &&
    entry.universeSeed >= 1 &&
    entry.universeSeed <= 999999999 &&
    typeof entry.visitedAt === "number" &&
    Number.isFinite(entry.visitedAt)
  );
}

export function readVisited(storage?: SeedStorage): VisitedEntry[] {
  const raw = resolveSeedStorage(storage).getItem(VISITED_STORAGE_KEY);
  if (raw === null) return [];

  let parsed: unknown;
  try {
    parsed = JSON.parse(raw);
  } catch {
    return [];
  }
  if (!Array.isArray(parsed)) return [];

  return parsed
    .filter(isVisitedEntry)
    .sort((left, right) => right.visitedAt - left.visitedAt)
    .slice(0, MAX_VISITED_ENTRIES);
}

export function recordVisited(entry: VisitedEntry, storage?: SeedStorage): void {
  if (!isVisitedEntry(entry)) throw new TypeError("Invalid visited entry");
  const store = resolveSeedStorage(storage);
  const entries = readVisited(store).filter((candidate) => candidate.path !== entry.path);
  entries.push(entry);
  entries.sort((left, right) => right.visitedAt - left.visitedAt);
  store.setItem(VISITED_STORAGE_KEY, JSON.stringify(entries.slice(0, MAX_VISITED_ENTRIES)));
}

export function clearVisited(storage?: SeedStorage): void {
  resolveSeedStorage(storage).removeItem(VISITED_STORAGE_KEY);
}
