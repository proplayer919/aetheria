import {
  useEffect,
  useId,
  useRef,
  useState,
  type KeyboardEvent,
  type MouseEvent,
  type PointerEvent,
  type WheelEvent,
} from "react";
import { useNavigate } from "react-router-dom";
import type { ExplorerState, HoverTarget } from "../../types";
import type { FigureSpec } from "../content/types";
import { parsePath, type WikiEntityId } from "../ids";
import { buildFigureStateForSpec } from "../figures/specs";
import { drawFigure } from "../figures/render";
import { findFigureTarget, figureTargetPath } from "../figures/interactions";
import { galaxyFigureCamera } from "../../render/scales/galaxy";
import { UNIVERSE_SECTOR_SIZE } from "../../universe/sectors";
import { useLinkPreview } from "./LinkPreview";
import { resolveEntity } from "../resolve";
import { getSystemCatalog } from "../../galaxy/systemCatalog";
import type { PlanetGlobeThreeRenderer } from "../../render/scales/planetGlobeThree";
import {
  clampFigureView,
  MAX_FIGURE_SCALE,
  MAX_GALAXY_FIGURE_SCALE,
  unprojectFigurePoint,
  zoomFigureView,
  type FigureSize,
  type FigureView,
} from "./figureViewport";

type PointerDrag = {
  pointerId: number;
  x: number;
  y: number;
  viewX: number;
  viewY: number;
};

const UNIVERSE_INITIAL_SCALE = 0.52;
const UNIVERSE_MIN_SCALE = 0.3;

function zoomUniverseView(
  current: FigureView,
  scale: number,
  anchor: { x: number; y: number },
  viewport: FigureSize,
): FigureView {
  const nextScale = Math.min(MAX_FIGURE_SCALE, Math.max(UNIVERSE_MIN_SCALE, scale));
  const pointX = anchor.x - viewport.width / 2;
  const pointY = anchor.y - viewport.height / 2;
  const worldX = (pointX - current.x) / current.scale;
  const worldY = (pointY - current.y) / current.scale;
  return {
    scale: nextScale,
    x: pointX - worldX * nextScale,
    y: pointY - worldY * nextScale,
  };
}

interface CanvasFigureProps {
  spec: FigureSpec;
  className: string;
}

export function CanvasFigure({ spec, className }: CanvasFigureProps) {
  const [state, setState] = useState<ExplorerState | null>(null);
  const [viewport, setViewport] = useState<FigureSize>({ width: 0, height: 0 });
  const [view, setView] = useState<FigureView>({ scale: 1, x: 0, y: 0 });
  const [globeRotated, setGlobeRotated] = useState(false);
  const [hoverTarget, setHoverTarget] = useState<HoverTarget | null>(null);
  const viewportRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const globeRenderer = useRef<PlanetGlobeThreeRenderer | null>(null);
  const [globeReady, setGlobeReady] = useState(false);
  const [globeError, setGlobeError] = useState<string | null>(null);
  const dragStart = useRef<PointerDrag | null>(null);
  const suppressClick = useRef(false);
  const targets = useRef<HoverTarget[]>([]);
  const ownerId = useRef<WikiEntityId | null>(null);
  const instructionsId = useId();
  const navigate = useNavigate();
  const linkPreview = useLinkPreview();
  const maxScale = spec.kind === "galaxy" ? MAX_GALAXY_FIGURE_SCALE : MAX_FIGURE_SCALE;

  useEffect(() => {
    const id = parsePath(spec.entityPath);
    const entity = id && "universeSeed" in id ? resolveEntity(id) : null;
    ownerId.current = id && "universeSeed" in id ? id : null;
    setState(entity ? buildFigureStateForSpec(entity, spec) : null);
    setView({
      scale: spec.kind === "universe" ? UNIVERSE_INITIAL_SCALE : 1,
      x: 0,
      y: 0,
    });
    setGlobeRotated(false);
    setHoverTarget(null);
  }, [spec.entityPath, spec.kind, spec.width, spec.height]);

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
    if (spec.kind !== "planet-globe") {
      setGlobeReady(false);
      setGlobeError(null);
      return;
    }
    if (!state) return;
    const canvas = canvasRef.current;
    const system = state.galaxy && state.selectedSystemId !== undefined
      ? getSystemCatalog(state.galaxy).resolveSystem(state.selectedSystemId)
      : null;
    const planet = system?.planets[state.selectedPlanetId];
    if (!canvas || !planet || planet.isBelt) {
      setGlobeError("This planet's 3D globe could not be loaded.");
      return;
    }

    let cancelled = false;
    setGlobeReady(false);
    setGlobeError(null);
    void import("../../render/scales/planetGlobeThree")
      .then(({ createPlanetGlobeThreeRenderer }) => {
        if (cancelled) return;
        const renderer = createPlanetGlobeThreeRenderer(canvas, planet, spec.width, spec.height);
        globeRenderer.current = renderer;
        setGlobeReady(true);
      })
      .catch((error: unknown) => {
        if (cancelled) return;
        const detail = error instanceof Error ? error.message : "WebGL is unavailable.";
        setGlobeError(`The 3D globe could not be rendered. ${detail}`);
      });

    return () => {
      cancelled = true;
      globeRenderer.current?.dispose();
      globeRenderer.current = null;
    };
  }, [spec.kind, spec.width, spec.height, state]);

  useEffect(() => {
    const element = viewportRef.current;
    if (!element) return;
    const handleWheel = (event: globalThis.WheelEvent) => {
      event.preventDefault();
      const rect = element.getBoundingClientRect();
      const anchor = { x: event.clientX - rect.left, y: event.clientY - rect.top };
      setView((current) => spec.kind === "universe"
        ? zoomUniverseView(
            current,
            current.scale * Math.exp(-event.deltaY * 0.0015),
            anchor,
            viewport,
          )
        : zoomFigureView(
            current,
            current.scale * Math.exp(-event.deltaY * 0.0015),
            anchor,
            { width: spec.width, height: spec.height },
            viewport,
            maxScale,
          ));
    };
    element.addEventListener("wheel", handleWheel, { passive: false });
    return () => element.removeEventListener("wheel", handleWheel);
  }, [spec.kind, spec.width, spec.height, viewport, maxScale]);

  useEffect(() => {
    if (spec.kind === "universe") {
      setView((current) => ({
        ...current,
        scale: Math.min(MAX_FIGURE_SCALE, Math.max(UNIVERSE_MIN_SCALE, current.scale)),
      }));
      return;
    }
    setView((current) =>
      clampFigureView(current, { width: spec.width, height: spec.height }, viewport, maxScale),
    );
  }, [spec.kind, spec.width, spec.height, viewport, maxScale]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas || !state) return;
    const panX = viewport.width > 0 ? (view.x * spec.width) / viewport.width : 0;
    const panY = viewport.height > 0 ? (view.y * spec.height) / viewport.height : 0;
    if (spec.kind === "planet-globe") {
      if (globeReady) {
        globeRenderer.current?.render({
          view: { scale: view.scale, x: panX, y: panY },
          detailScale: view.scale,
        });
      }
      targets.current = [];
      return;
    }
    const context = canvas.getContext("2d");
    if (!context) return;

    canvas.width = spec.width * 2;
    canvas.height = spec.height * 2;
    if (spec.kind === "universe" || spec.kind === "galaxy") {
      context.setTransform(2, 0, 0, 2, 0, 0);
    } else {
      context.setTransform(
        2 * view.scale,
        0,
        0,
        2 * view.scale,
        2 * (spec.width / 2 + panX - (spec.width / 2) * view.scale),
        2 * (spec.height / 2 + panY - (spec.height / 2) * view.scale),
      );
    }
    const renderState: ExplorerState = {
      ...state,
      camera: { ...state.camera },
      targetCamera: { ...state.targetCamera },
      hoverTargets: [],
      planetRotation: undefined,
      planetMapDetailScale: spec.kind === "planet-map"
        ? view.scale >= 4 ? 4 : view.scale >= 2 ? 2 : 1
        : undefined,
    };
    if (spec.kind === "universe") {
      const owner = ownerId.current;
      const centerX = owner?.kind === "intergalactic-space"
        ? (owner.sx + 0.5) * UNIVERSE_SECTOR_SIZE
        : 0;
      const centerY = owner?.kind === "intergalactic-space"
        ? (owner.sy + 0.5) * UNIVERSE_SECTOR_SIZE
        : 0;
      renderState.camera = {
        x: panX - centerX * view.scale,
        y: panY - centerY * view.scale,
        zoom: view.scale,
      };
      renderState.targetCamera = { ...renderState.camera };
    } else if (spec.kind === "galaxy") {
      renderState.camera = galaxyFigureCamera(
        state.camera,
        { scale: view.scale, x: panX, y: panY },
      );
      renderState.targetCamera = { ...renderState.camera };
    }
    drawFigure(context, spec, renderState);
    targets.current = renderState.hoverTargets;
  }, [globeReady, spec.entityPath, spec.kind, spec.width, spec.height, state, view, viewport]);

  function zoomBy(factor: number) {
    const center = { x: viewport.width / 2, y: viewport.height / 2 };
    setView((current) => spec.kind === "universe"
      ? zoomUniverseView(current, current.scale * factor, center, viewport)
      : zoomFigureView(
          current,
          current.scale * factor,
          center,
          { width: spec.width, height: spec.height },
          viewport,
          maxScale,
        ));
  }

  function panBy(x: number, y: number) {
    setView((current) => {
      const next = { ...current, x: current.x + x, y: current.y + y };
      return spec.kind === "universe"
        ? next
        : clampFigureView(next, { width: spec.width, height: spec.height }, viewport, maxScale);
    });
  }

  function updateHover(event: PointerEvent<HTMLDivElement>) {
    if (event.pointerType === "touch") return;
    if (event.target instanceof Element && event.target.closest(".figure-controls")) {
      setHoverTarget(null);
      linkPreview.hide();
      return;
    }
    const owner = ownerId.current;
    const element = viewportRef.current;
    if (!owner || !element) return;
    const rect = element.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) return;

    const pointer = { x: event.clientX - rect.left, y: event.clientY - rect.top };
    const point = spec.kind === "universe" || spec.kind === "galaxy"
      ? { x: pointer.x * spec.width / rect.width, y: pointer.y * spec.height / rect.height }
      : unprojectFigurePoint(pointer, view, { width: spec.width, height: spec.height }, { width: rect.width, height: rect.height });
    const target = findFigureTarget(targets.current, point.x, point.y);
    setHoverTarget((current) => {
      const targetKey = target && [
        target.type,
        target.id,
        target.galaxyMeta?.uid,
        target.sectorX,
        target.sectorY,
        target.filamentAxis,
      ].join(":");
      const currentKey = current && [
        current.type,
        current.id,
        current.galaxyMeta?.uid,
        current.sectorX,
        current.sectorY,
        current.filamentAxis,
      ].join(":");
      return targetKey === currentKey ? current : target;
    });

    const path = target ? figureTargetPath(owner, target) : null;
    if (target && path) {
      linkPreview.show(path, target.title, event.clientX, event.clientY);
    } else {
      linkPreview.hide();
    }
  }

  function startPointer(event: PointerEvent<HTMLDivElement>) {
    if (
      event.button !== 0 ||
      spec.kind === "planet-globe" ||
      (event.target instanceof Element && event.target.closest(".figure-controls"))
    ) return;
    if (spec.kind !== "universe" && view.scale <= 1) return;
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

  function movePointer(event: PointerEvent<HTMLDivElement>) {
    const start = dragStart.current;
    if (!start || start.pointerId !== event.pointerId) {
      if (spec.kind === "planet-globe" && event.buttons !== 0) setGlobeRotated(true);
      updateHover(event);
      return;
    }
    setHoverTarget(null);
    linkPreview.hide();
    const deltaX = event.clientX - start.x;
    const deltaY = event.clientY - start.y;
    if (Math.hypot(deltaX, deltaY) > 3) suppressClick.current = true;
    setView((current) => {
      const next = { ...current, x: start.viewX + deltaX, y: start.viewY + deltaY };
      return spec.kind === "universe"
        ? next
        : clampFigureView(next, { width: spec.width, height: spec.height }, viewport, maxScale);
    });
  }

  function endPointer(event: PointerEvent<HTMLDivElement>) {
    if (dragStart.current?.pointerId !== event.pointerId) return;
    dragStart.current = null;
    if (event.currentTarget.hasPointerCapture(event.pointerId)) {
      event.currentTarget.releasePointerCapture(event.pointerId);
    }
  }

  function handleClick(event: MouseEvent<HTMLDivElement>) {
    if (suppressClick.current) {
      suppressClick.current = false;
      return;
    }
    if (
      spec.kind === "planet-globe" ||
      (event.target instanceof Element && event.target.closest(".figure-controls"))
    ) return;
    const owner = ownerId.current;
    const element = viewportRef.current;
    if (!owner || !element) return;

    const rect = element.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) return;
    const pointer = { x: event.clientX - rect.left, y: event.clientY - rect.top };
    const point = spec.kind === "universe" || spec.kind === "galaxy"
      ? { x: pointer.x * spec.width / rect.width, y: pointer.y * spec.height / rect.height }
      : unprojectFigurePoint(pointer, view, { width: spec.width, height: spec.height }, { width: rect.width, height: rect.height });
    const target = findFigureTarget(targets.current, point.x, point.y);
    const path = target ? figureTargetPath(owner, target) : null;
    if (path) {
      linkPreview.hide();
      navigate(`/wiki/${path}`);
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
        setView({ scale: spec.kind === "universe" ? UNIVERSE_INITIAL_SCALE : 1, x: 0, y: 0 });
        globeRenderer.current?.reset();
        setGlobeRotated(false);
        break;
    }
  }

  function resetView() {
    setView({ scale: spec.kind === "universe" ? UNIVERSE_INITIAL_SCALE : 1, x: 0, y: 0 });
    globeRenderer.current?.reset();
    setGlobeRotated(false);
  }

  const isGlobe = spec.kind === "planet-globe";
  return (
    <figure className={className}>
      <div
        ref={viewportRef}
        className={`figure-viewport${view.scale > 1 || spec.kind === "universe" ? " is-zoomed" : ""}${isGlobe ? " is-rotatable" : ""}${hoverTarget ? " is-targeted" : ""}`}
        role="group"
        aria-label={`Interactive figure: ${spec.alt}`}
        aria-describedby={instructionsId}
        tabIndex={0}
        onKeyDown={handleKeyDown}
        onPointerDown={startPointer}
        onPointerMove={movePointer}
        onPointerUp={endPointer}
        onPointerCancel={endPointer}
        onPointerLeave={() => {
          setHoverTarget(null);
          linkPreview.hide();
        }}
        onClick={handleClick}
      >
        {state ? (
          <canvas
            ref={canvasRef}
            className="interactive-figure-canvas"
            aria-label={spec.alt}
          />
        ) : (
          <div className="figure-placeholder" role="img" aria-label={spec.alt} />
        )}
        {isGlobe && !globeReady && !globeError && (
          <div className="figure-render-status" role="status">Loading 3D globe…</div>
        )}
        {isGlobe && globeError && (
          <div className="figure-render-status" role="status">{globeError}</div>
        )}
        <div className="figure-controls">
          <button
            type="button"
            aria-label="Zoom out"
            disabled={view.scale <= (spec.kind === "universe" ? UNIVERSE_MIN_SCALE : 1)}
            onClick={() => zoomBy(0.8)}
          >
            −
          </button>
          <output aria-live="polite">{Math.round(view.scale * 100)}%</output>
          <button
            type="button"
            aria-label="Zoom in"
            disabled={view.scale >= maxScale}
            onClick={() => zoomBy(1.25)}
          >
            +
          </button>
          <button
            type="button"
            aria-label="Reset figure view"
            disabled={view.scale === 1 && view.x === 0 && view.y === 0 && (!isGlobe || !globeRotated)}
            onClick={resetView}
          >
            Reset
          </button>
        </div>
      </div>
      <p id={instructionsId} className="visually-hidden">
        {isGlobe
          ? "Drag the globe to rotate it. Use the mouse wheel or zoom controls to change scale."
            : spec.kind === "universe"
              ? "Hover over a galaxy, cluster, or filament for a preview and click to open its article. Use the mouse wheel or zoom controls to zoom, then drag or use arrow keys to pan. New sectors generate as you move."
              : "Hover over a mapped object for a preview and click to open its article. Use the mouse wheel or zoom controls to zoom. When zoomed, drag or use arrow keys to pan within this view."}
      </p>
      <figcaption>{spec.caption}</figcaption>
    </figure>
  );
}
