import { describe, expect, it } from "vitest";
import { readVisited, recordVisited, clearVisited, type VisitedEntry } from "../visited";
import type { SeedStorage } from "../settings";

function memory(): SeedStorage & { values: Map<string, string> } {
  const values = new Map<string, string>();
  return {
    values,
    getItem: (key) => values.get(key) ?? null,
    setItem: (key, value) => void values.set(key, value),
    removeItem: (key) => void values.delete(key),
  };
}

describe("visited", () => {
  it("dedupes and caps at 50 newest entries", () => {
    const storage = memory();
    for (let i = 0; i < 60; i++) {
      const entry: VisitedEntry = {
        title: `T${i}`,
        path: `42077/g/0/0/${i}`,
        universeSeed: 42077,
        visitedAt: i,
      };
      recordVisited(entry, storage);
    }
    const entries = readVisited(storage);
    expect(entries).toHaveLength(50);
    expect(entries[0].title).toBe("T59");
    recordVisited({ title: "T59 updated", path: "42077/g/0/0/59", universeSeed: 42077, visitedAt: 99 }, storage);
    expect(readVisited(storage)).toHaveLength(50);
    expect(readVisited(storage)[0].title).toBe("T59 updated");
  });

  it("ignores malformed stored data and clears the storage key", () => {
    const storage = memory();
    storage.setItem("aetheria.visited", "{");
    expect(readVisited(storage)).toEqual([]);
    recordVisited({ title: "A", path: "42077/g/0/0/0", universeSeed: 42077, visitedAt: 1 }, storage);
    clearVisited(storage);
    expect(storage.getItem("aetheria.visited")).toBeNull();
    expect(readVisited(storage)).toEqual([]);
  });
});
