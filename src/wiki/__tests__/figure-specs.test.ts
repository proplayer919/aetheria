import { describe, expect, it } from "vitest";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { getSystemCatalog } from "../../galaxy/systemCatalog";
import { parseMineralComposition } from "../mineralComposition";
import { parsePath } from "../ids";
import { resolveEntity } from "../resolve";
import {
  buildFigureState,
  buildFigureStateForSpec,
  figureDataUrlForSvg,
  figureSpecsForEntity,
} from "../figures/specs";
import { renderFigure } from "../figures/render";
import { Figure } from "../ui/Figure";
import { rotateGlobePoint } from "../../render/scales/planet";

function entity(path: string) {
  const id = parsePath(path);
  if (!id || !("universeSeed" in id)) throw new Error("not entity");
  const resolved = resolveEntity(id);
  if (!resolved) throw new Error("not resolved");
  return resolved;
}

describe("figure specs", () => {
  it("gives a galaxy a figure", () => {
    const specs = figureSpecsForEntity(entity("42077/g/0/0/0"));
    expect(specs).toHaveLength(1);
    expect(specs[0].kind).toBe("galaxy");
    expect(specs[0].alt.length).toBeGreaterThan(0);
    expect(specs[0].caption.length).toBeGreaterThan(0);
  });

  it("gives a planet map and globe", () => {
    const specs = figureSpecsForEntity(entity("42077/g/0/0/0/sys/0/pl/0"));
    expect(specs.map((spec) => spec.kind)).toEqual(["planet-map", "planet-globe"]);
  });

  it("renders formula composition without inventing structural coordinates or bonds", () => {
    const mineral = entity("42077/g/0/0/0/sys/0/pl/0/geo/min/0");
    const [spec] = figureSpecsForEntity(mineral);
    if (!spec || !("formula" in mineral.payload)) throw new Error("expected a mineral figure");
    const model = parseMineralComposition(mineral.payload.formula);
    const html = renderToStaticMarkup(createElement(Figure, { spec }));

    expect(html).toContain("<svg");
    expect(html.match(/class="mineral-composition-row"/g)).toHaveLength(model.composition.length);
    expect(html).toContain("Crystal coordinates and bonds are not represented.");
    expect(html).not.toContain("mineral-composition-connection");
    expect(html).not.toContain("mineral-composition-atom");
    expect(html).toContain('class="figure-viewport"');
    expect(html).toContain('aria-label="Zoom in"');
    expect(html).toContain('aria-label="Zoom out"');
    expect(html).toContain("When zoomed, drag the diagram or use arrow keys to pan.");
  });

  it("rotates globe surface points in three dimensions", () => {
    const point = rotateGlobePoint(0, 0, 1, Math.PI / 2, 0);
    expect(point.x).toBeCloseTo(1);
    expect(point.y).toBeCloseTo(0);
    expect(point.z).toBeCloseTo(0);
  });

  it("gives a belt no planetary figure", () => {
    const galaxy = entity("42077/g/0/0/0");
    const catalog = getSystemCatalog(galaxy.galaxy!);
    const beltSystem = catalog
      .sample(128)
      .map((id) => catalog.resolveSystem(id))
      .find((system) => system?.planets.some((planet) => planet.isBelt));
    if (!beltSystem) throw new Error("expected a belt system");
    const beltPlanet = beltSystem.planets.find((planet) => planet.isBelt)!;
    expect(figureSpecsForEntity(entity(`42077/g/0/0/0/sys/${beltSystem.id}/pl/${beltPlanet.id}`))).toEqual([]);
  });

  it("is deterministic", () => {
    expect(figureSpecsForEntity(entity("42077/g/0/0/0"))).toEqual(
      figureSpecsForEntity(entity("42077/g/0/0/0")),
    );
  });

  it("builds a static renderer state for an entity", () => {
    const state = buildFigureState(entity("42077/g/0/0/0/sys/0/pl/0"));
    expect(state?.scale).toBe("planet");
    expect(state?.planetRenderMode).toBe("map");
    expect(state?.animating).toBe(false);
    expect(state?.camera.zoom).toBeGreaterThan(0);
  });

  it("frames the galaxy close to the figure bounds by default", () => {
    const galaxy = entity("42077/g/0/0/0");
    const [spec] = figureSpecsForEntity(galaxy);
    const state = buildFigureStateForSpec(galaxy, spec);
    expect(state).not.toBeNull();
    expect((state!.camera.zoom * galaxy.galaxy!.worldRadius * 2) / spec.height).toBeGreaterThanOrEqual(0.85);
  });

  it("frames a cluster by its local radius instead of the galaxy origin", () => {
    const cluster = entity("42077/g/0/0/0/cluster/0");
    const [spec] = figureSpecsForEntity(cluster);
    const state = buildFigureStateForSpec(cluster, spec);
    const radius = (cluster.payload as { radius: number }).radius;

    expect(state).not.toBeNull();
    expect((state!.camera.zoom * radius * 2) / spec.height).toBeGreaterThanOrEqual(0.85);
  });

  it("selects the system at a cluster's center for its focused map", () => {
    const cluster = entity("42077/g/0/0/0/cluster/0");
    const location = cluster.payload as { x: number; y: number };
    const catalog = getSystemCatalog(cluster.galaxy!);
    const nearestId = catalog.nearestSystems(location.x, location.y, 1, cluster.galaxy!.worldRadius * 2)[0];
    const [spec] = figureSpecsForEntity(cluster);
    const state = buildFigureStateForSpec(cluster, spec);

    expect(state).not.toBeNull();
    expect(state!.selectedSystemId).toBe(nearestId);
  });

  it("wraps SVG in a data URL", () => {
    expect(figureDataUrlForSvg("<svg />")).toBe(
      "data:image/svg+xml;charset=utf-8,%3Csvg%20%2F%3E",
    );
  });

  it("renders SVG figures without a browser canvas", () => {
    const language = entity("42077/g/0/0/0/lang/0");
    const [spec] = figureSpecsForEntity(language);
    expect(renderFigure(spec)).toMatch(/^data:image\/svg\+xml;charset=utf-8,/);
  });
});
