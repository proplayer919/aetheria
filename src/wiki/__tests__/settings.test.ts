import { describe, expect, it } from "vitest";
import {
  DEFAULT_UNIVERSE_SEED,
  isValidUniverseSeed,
  randomUniverseSeed,
  readUniverseSeed,
  writeUniverseSeed,
  type SeedStorage,
} from "../settings";

function memory(initial: Record<string, string> = {}): SeedStorage & { values: Map<string, string> } {
  const values = new Map(Object.entries(initial));
  return {
    values,
    getItem: (key) => values.get(key) ?? null,
    setItem: (key, value) => void values.set(key, value),
    removeItem: (key) => void values.delete(key),
  };
}

describe("settings", () => {
  it("defaults to 42077", () => {
    expect(readUniverseSeed(memory())).toBe(DEFAULT_UNIVERSE_SEED);
  });

  it("rejects corrupt stored values", () => {
    expect(readUniverseSeed(memory({ "aetheria.universeSeed": "abc" }))).toBe(42077);
    expect(readUniverseSeed(memory({ "aetheria.universeSeed": "0" }))).toBe(42077);
    expect(readUniverseSeed(memory({ "aetheria.universeSeed": "12.5" }))).toBe(42077);
  });

  it("persists a valid seed", () => {
    const storage = memory();
    expect(writeUniverseSeed(9134, storage)).toBe(9134);
    expect(storage.getItem("aetheria.universeSeed")).toBe("9134");
    expect(readUniverseSeed(storage)).toBe(9134);
  });

  it("validates seed bounds", () => {
    expect(isValidUniverseSeed(0)).toBe(false);
    expect(isValidUniverseSeed(1)).toBe(true);
    expect(isValidUniverseSeed(42077)).toBe(true);
    expect(isValidUniverseSeed(12.5)).toBe(false);
    expect(isValidUniverseSeed(999999999)).toBe(true);
    expect(isValidUniverseSeed(1000000000)).toBe(false);
  });

  it("randomises within range", () => {
    expect(randomUniverseSeed(() => 0)).toBe(10000);
    expect(randomUniverseSeed(() => 0.999999)).toBe(899999);
  });
});
