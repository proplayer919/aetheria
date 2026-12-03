import {
  useEffect,
  useId,
  useRef,
  useState,
  type KeyboardEvent,
  type PointerEvent,
} from "react";
import type { FigureSpec } from "../content/types";
import { renderFigure } from "../figures/render";
import { CanvasFigure } from "./CanvasFigure";
import { MineralCompositionFigure } from "./MineralCompositionFigure";
import {
  clampFigureView,
  MAX_FIGURE_SCALE,
  zoomFigureView,
  type FigureSize,
  type FigureView,
} from "./figureViewport";

interface FigureProps {
  spec: FigureSpec;
  render?: (spec: FigureSpec) => string | null;
  className?: string;
}

export function Figure(props: FigureProps) {
  const { spec, className = "article-figure" } = props;
  if (!props.render && spec.kind === "mineral") {
    return <MineralCompositionFigure spec={spec} className={className} />;
  }
  if (
    !props.render &&
    (spec.kind === "universe" ||
      spec.kind === "galaxy" ||
      spec.kind === "cluster" ||
      spec.kind === "system" ||
      spec.kind === "biome" ||
      spec.kind === "planet-map" ||
      spec.kind === "planet-globe" ||
      spec.kind === "settlement")
  ) {
    return <CanvasFigure spec={spec} className={className} />;
  }
  return <StaticFigure {...props} render={props.render ?? renderFigure} className={className} />;
}

function StaticFigure({ spec, render = renderFigure, className = "article-figure" }: FigureProps) {
  const [src, setSrc] = useState<string | null>(null);
  const [viewport, setViewport] = useState<FigureSize>({ width: 0, height: 0 });
  const [image, setImage] = useState<FigureSize>({ width: 0, height: 0 });
  const [view, setView] = useState<FigureView>({ scale: 1, x: 0, y: 0 });
  const viewportRef = useRef<HTMLDivElement>(null);
  const dragStart = useRef<{
    pointerId: number;
    x: number;
    y: number;
    viewX: number;
    viewY: number;
  } | null>(null);
  const instructionsId = useId();

  useEffect(() => {
    setSrc(render(spec));
    setImage({ width: 0, height: 0 });
    setView({ scale: 1, x: 0, y: 0 });
  }, [render, spec]);

  useEffect(() => {
    const element = viewportRef.current;
    if (!element || typeof ResizeObserver === "undefined") return;
    const observer = new ResizeObserver(([entry]) => {
      setViewport({ width: entry.contentRect.width, height: entry.contentRect.height });
    });
    observer.observe(element);
    return () => observer.disconnect();
  }, [src]);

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
        image,
        viewport,
      ));
    };
    element.addEventListener("wheel", handleWheel, { passive: false });
    return () => element.removeEventListener("wheel", handleWheel);
  }, [image, viewport]);

  useEffect(() => {
    setView((current) => clampFigureView(current, image, viewport));
  }, [image, viewport]);

  function zoomBy(factor: number, anchor?: { x: number; y: number }) {
    const center = anchor ?? { x: viewport.width / 2, y: viewport.height / 2 };
    setView((current) => zoomFigureView(current, current.scale * factor, center, image, viewport));
  }

  function panBy(x: number, y: number) {
    setView((current) => clampFigureView({ ...current, x: current.x + x, y: current.y + y }, image, viewport));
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
    }, image, viewport));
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

  return (
    <figure className={className}>
      {src ? (
        <>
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
            <img
              src={src}
              alt={spec.alt}
              onLoad={(event) => setImage({
                width: event.currentTarget.naturalWidth,
                height: event.currentTarget.naturalHeight,
              })}
              style={{ transform: `translate(${view.x}px, ${view.y}px) scale(${view.scale})` }}
            />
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
          <p id={instructionsId} className="visually-hidden">
            Use the mouse wheel or zoom controls. When zoomed, drag the image or use arrow keys to pan. The image stays within this view.
          </p>
        </>
      ) : (
        <div className="figure-placeholder" role="img" aria-label={spec.alt} />
      )}
      <figcaption>{spec.caption}</figcaption>
    </figure>
  );
}
