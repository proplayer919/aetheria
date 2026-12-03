import {
  useEffect,
  useId,
  useMemo,
  useRef,
  useState,
  type KeyboardEvent,
  type PointerEvent,
} from "react";
import { scaleLinear } from "d3-scale";
import type { Mineral } from "../../types";
import { parseMineralComposition } from "../mineralComposition";
import type { FigureSpec } from "../content/types";
import { parsePath } from "../ids";
import { resolveEntity } from "../resolve";
import {
  clampFigureView,
  MAX_FIGURE_SCALE,
  zoomFigureView,
  type FigureSize,
  type FigureView,
} from "./figureViewport";

interface MineralCompositionFigureProps {
  spec: FigureSpec;
  className: string;
}

const DIAGRAM_WIDTH = 720;
const DIAGRAM_HEIGHT = 420;
const DIAGRAM_SIZE = { width: DIAGRAM_WIDTH, height: DIAGRAM_HEIGHT };
const BAR_WIDTH = 360;
const ROW_START = 112;
const ROW_HEIGHT = 42;

interface PointerDrag {
  pointerId: number;
  x: number;
  y: number;
  viewX: number;
  viewY: number;
}

function mineralForFigure(spec: FigureSpec): Mineral | null {
  const id = parsePath(spec.entityPath);
  if (!id || !("universeSeed" in id) || id.kind !== "mineral") return null;
  const entity = resolveEntity(id);
  return entity && "formula" in entity.payload ? entity.payload : null;
}

export function MineralCompositionFigure({ spec, className }: MineralCompositionFigureProps) {
  const titleId = useId();
  const instructionsId = useId();
  const mineral = mineralForFigure(spec);
  const viewportRef = useRef<HTMLDivElement>(null);
  const dragStart = useRef<PointerDrag | null>(null);
  const [viewport, setViewport] = useState<FigureSize>({ width: 0, height: 0 });
  const [view, setView] = useState<FigureView>({ scale: 1, x: 0, y: 0 });
  const result = useMemo(() => {
    if (!mineral) return { model: null, issue: "This mineral's composition could not be loaded." };
    try {
      return { model: parseMineralComposition(mineral.formula), issue: null };
    } catch (error) {
      return {
        model: null,
        issue: error instanceof Error ? error.message : "The mineral formula could not be parsed.",
      };
    }
  }, [mineral?.formula, mineral?.crystalSystem]);

  useEffect(() => {
    const element = viewportRef.current;
    if (!element || typeof ResizeObserver === "undefined") return;
    const observer = new ResizeObserver(([entry]) => {
      setViewport({ width: entry.contentRect.width, height: entry.contentRect.height });
    });
    observer.observe(element);
    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    setView({ scale: 1, x: 0, y: 0 });
  }, [spec.entityPath, spec.width, spec.height]);

  useEffect(() => {
    setView((current) => clampFigureView(current, DIAGRAM_SIZE, viewport));
  }, [viewport]);

  useEffect(() => {
    const element = viewportRef.current;
    if (!element) return;
    const handleWheel = (event: globalThis.WheelEvent) => {
      event.preventDefault();
      const rect = element.getBoundingClientRect();
      setView((current) => zoomFigureView(
        current,
        current.scale * Math.exp(-event.deltaY * 0.0015),
        { x: event.clientX - rect.left, y: event.clientY - rect.top },
        DIAGRAM_SIZE,
        viewport,
      ));
    };
    element.addEventListener("wheel", handleWheel, { passive: false });
    return () => element.removeEventListener("wheel", handleWheel);
  }, [viewport]);

  function zoomBy(factor: number) {
    setView((current) => zoomFigureView(
      current,
      current.scale * factor,
      { x: viewport.width / 2, y: viewport.height / 2 },
      DIAGRAM_SIZE,
      viewport,
    ));
  }

  function panBy(x: number, y: number) {
    setView((current) => clampFigureView(
      { ...current, x: current.x + x, y: current.y + y },
      DIAGRAM_SIZE,
      viewport,
    ));
  }

  function startPan(event: PointerEvent<HTMLDivElement>) {
    if (
      view.scale <= 1 ||
      event.button !== 0 ||
      (event.target instanceof Element && event.target.closest(".figure-controls"))
    ) return;
    event.preventDefault();
    event.currentTarget.setPointerCapture(event.pointerId);
    dragStart.current = {
      pointerId: event.pointerId,
      x: event.clientX,
      y: event.clientY,
      viewX: view.x,
      viewY: view.y,
    };
  }

  function movePan(event: PointerEvent<HTMLDivElement>) {
    const start = dragStart.current;
    if (!start || start.pointerId !== event.pointerId) return;
    setView((current) => clampFigureView({
      ...current,
      x: start.viewX + event.clientX - start.x,
      y: start.viewY + event.clientY - start.y,
    }, DIAGRAM_SIZE, viewport));
  }

  function endPan(event: PointerEvent<HTMLDivElement>) {
    if (dragStart.current?.pointerId !== event.pointerId) return;
    dragStart.current = null;
    if (event.currentTarget.hasPointerCapture(event.pointerId)) {
      event.currentTarget.releasePointerCapture(event.pointerId);
    }
  }

  function handleKeyDown(event: KeyboardEvent<HTMLDivElement>) {
    switch (event.key) {
      case "+":
      case "=":
        event.preventDefault();
        zoomBy(1.25);
        break;
      case "-":
        event.preventDefault();
        zoomBy(0.8);
        break;
      case "ArrowLeft":
        event.preventDefault();
        panBy(-32, 0);
        break;
      case "ArrowRight":
        event.preventDefault();
        panBy(32, 0);
        break;
      case "ArrowUp":
        event.preventDefault();
        panBy(0, -32);
        break;
      case "ArrowDown":
        event.preventDefault();
        panBy(0, 32);
        break;
      case "Home":
        event.preventDefault();
        setView({ scale: 1, x: 0, y: 0 });
        break;
    }
  }

  if (!mineral) return null;

  const rows = result.model?.composition ?? [];
  const maxCount = Math.max(1, ...rows.map((item) => item.count));
  const barScale = scaleLinear().domain([0, maxCount]).range([0, BAR_WIDTH]);

  return (
    <figure className={`${className} mineral-composition-figure`}>
      {result.model ? (
        <div
          ref={viewportRef}
          className={`figure-viewport${view.scale > 1 ? " is-zoomed" : ""}`}
          role="group"
          aria-label={`Interactive figure: ${spec.alt}`}
          aria-describedby={instructionsId}
          tabIndex={0}
          onKeyDown={handleKeyDown}
          onPointerDown={startPan}
          onPointerMove={movePan}
          onPointerUp={endPan}
          onPointerCancel={endPan}
        >
          <svg
            className="mineral-composition-diagram"
            viewBox={`0 0 ${DIAGRAM_WIDTH} ${DIAGRAM_HEIGHT}`}
            role="img"
            aria-labelledby={titleId}
            style={{ transform: `translate(${view.x}px, ${view.y}px) scale(${view.scale})` }}
          >
            <title id={titleId}>{`${mineral.speciesName} formula composition: ${mineral.formula}. ${
              result.model.atomCount === null
                ? `Variable substitution groups: ${result.model.variableSites.map((site) => site.join(", ")).join("; ")}.`
                : `${result.model.atomCount} atoms per formula unit.`
            } Crystal coordinates and bonds are not represented.`}</title>
            <text className="mineral-composition-title" x="24" y="30">
              {mineral.speciesName}
            </text>
            <text className="mineral-composition-subtitle" x="24" y="58">
              {mineral.formula} · {mineral.crystalSystem}
            </text>
            {rows.map((item, index) => {
              const y = ROW_START + index * ROW_HEIGHT;
              return (
                <g className="mineral-composition-row" key={item.element}>
                  <text className="mineral-composition-element" x="24" y={y + 22}>
                    {item.element}
                  </text>
                  <rect
                    className="mineral-composition-bar-track"
                    x="112"
                    y={y + 5}
                    width={BAR_WIDTH}
                    height="20"
                    rx="4"
                  />
                  <rect
                    className="mineral-composition-bar"
                    x="112"
                    y={y + 5}
                    width={barScale(item.count)}
                    height="20"
                    rx="4"
                  />
                  <text className="mineral-composition-count" x="500" y={y + 22}>
                    × {item.count}
                  </text>
                </g>
              );
            })}
            {result.model.variableSites.map((site, index) => {
              const y = ROW_START + (rows.length + index) * ROW_HEIGHT;
              return (
                <g className="mineral-composition-variable-row" key={site.join("/")}>
                  <text className="mineral-composition-element" x="24" y={y + 22}>
                    Site
                  </text>
                  <text className="mineral-composition-variable" x="112" y={y + 22}>
                    {site.join(" / ")}
                  </text>
                </g>
              );
            })}
          </svg>
          <div className="figure-controls">
            <button type="button" aria-label="Zoom out" disabled={view.scale <= 1} onClick={() => zoomBy(0.8)}>
              −
            </button>
            <output aria-live="polite">{Math.round(view.scale * 100)}%</output>
            <button
              type="button"
              aria-label="Zoom in"
              disabled={view.scale >= MAX_FIGURE_SCALE}
              onClick={() => zoomBy(1.25)}
            >
              +
            </button>
            <button
              type="button"
              aria-label="Reset figure view"
              disabled={view.scale === 1 && view.x === 0 && view.y === 0}
              onClick={() => setView({ scale: 1, x: 0, y: 0 })}
            >
              Reset
            </button>
          </div>
        </div>
      ) : (
        <p className="mineral-composition-error" role="status">{result.issue}</p>
      )}
      <p id={instructionsId} className="visually-hidden">
        Use the mouse wheel or zoom controls to zoom. When zoomed, drag the diagram or use arrow keys to pan.
      </p>
    </figure>
  );
}
