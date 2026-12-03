import { describe, expect, it } from "vitest";
import {
  clampFigureView,
  MAX_GALAXY_FIGURE_SCALE,
  unprojectFigurePoint,
  zoomFigureView,
} from "../ui/figureViewport";

describe("figure viewport bounds", () => {
  const image = { width: 400, height: 200 };
  const viewport = { width: 300, height: 200 };

  it("keeps the full image in view and clamps panning to its visible edges", () => {
    expect(clampFigureView({ scale: 2, x: 1000, y: -1000 }, image, viewport)).toEqual({
      scale: 2,
      x: 150,
      y: -50,
    });
    expect(clampFigureView({ scale: 1, x: 100, y: -100 }, image, viewport)).toEqual({
      scale: 1,
      x: 0,
      y: 0,
    });
  });

  it("keeps zoom within fit and allows the expanded maximum scale", () => {
    const zoomedOut = zoomFigureView(
      { scale: 1, x: 80, y: -80 },
      0.25,
      { x: 150, y: 100 },
      image,
      viewport,
    );
    expect(zoomedOut).toEqual({ scale: 1, x: 0, y: 0 });

    const zoomedIn = zoomFigureView(
      { scale: 8, x: 0, y: 0 },
      20,
      { x: 150, y: 100 },
      image,
      viewport,
    );
    expect(zoomedIn.scale).toBe(12);
  });

  it("maps pointer coordinates back through zoom and CSS-scaled pan", () => {
    expect(
      unprojectFigurePoint(
        { x: 10, y: 0 },
        { scale: 2, x: 40, y: -20 },
        image,
        viewport,
      ),
    ).toEqual({ x: 80, y: 60 });
  });

  it("allows galaxy maps to zoom far enough to resolve catalog systems", () => {
    const zoomed = zoomFigureView(
      { scale: MAX_GALAXY_FIGURE_SCALE / 2, x: 0, y: 0 },
      MAX_GALAXY_FIGURE_SCALE * 2,
      { x: 150, y: 100 },
      image,
      viewport,
      MAX_GALAXY_FIGURE_SCALE,
    );
    expect(zoomed.scale).toBe(MAX_GALAXY_FIGURE_SCALE);
  });
});
