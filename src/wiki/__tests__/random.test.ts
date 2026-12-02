import { describe, expect, it } from "vitest";
import { parsePath } from "../ids";
import { resolveEntity } from "../resolve";
import {
  pickRandomArticlePath,
  pickRandomUniverseGalaxyPath,
  randomArticleGroups,
} from "../random";

function galaxy() {
  const id = parsePath("42077/g/0/0/0");
  if (!id || !("universeSeed" in id)) throw new Error("not an entity id");
  const entity = resolveEntity(id);
  if (!entity) throw new Error("not resolved");
  return entity;
}

describe("random articles", () => {
  it("offers pages from beyond the galaxy level", () => {
    const groups = randomArticleGroups(galaxy());
    expect(groups.some((group) => group.kind === "system")).toBe(true);
    expect(groups.some((group) => group.kind === "planet")).toBe(true);
    expect(groups.some((group) => group.kind === "currency")).toBe(true);
    expect(groups.some((group) => group.kind === "polity")).toBe(true);
    expect(groups.some((group) => group.kind === "architecture")).toBe(true);
    expect(groups.some((group) => group.kind === "concept")).toBe(true);
  });

  it("can select a non-galaxy article deterministically", () => {
    const path = pickRandomArticlePath(
      [{ kind: "planet", paths: ["42077/g/0/0/0/sys/0/pl/0"] }],
      () => 0,
    );
    expect(path && parsePath(path)).toMatchObject({ kind: "planet" });
  });

  it("samples random articles from well beyond the central galaxy", () => {
    const path = pickRandomUniverseGalaxyPath(42077, () => 0.99999);
    expect(parsePath(path)).toMatchObject({
      kind: "galaxy",
      sx: 10000,
      sy: 10000,
    });
  });
});
