export interface FigureSize {
  width: number;
  height: number;
}

export interface FigurePoint {
  x: number;
  y: number;
}

export interface FigureView extends FigurePoint {
  scale: number;
}

export function unprojectFigurePoint(
  point: FigurePoint,
  view: FigureView,
  image: FigureSize,
  viewport: FigureSize,
): FigurePoint {
  const scaleX = image.width / viewport.width;
  const scaleY = image.height / viewport.height;
  return {
    x: (point.x * scaleX - image.width / 2 - view.x * scaleX) / view.scale + image.width / 2,
    y: (point.y * scaleY - image.height / 2 - view.y * scaleY) / view.scale + image.height / 2,
  };
}

export const MAX_FIGURE_SCALE = 12;
export const MAX_GALAXY_FIGURE_SCALE = 1_000_000;
const MIN_SCALE = 1;

function boundedScale(scale: number, maxScale: number): number {
  if (!Number.isFinite(scale)) return MIN_SCALE;
  return Math.min(maxScale, Math.max(MIN_SCALE, scale));
}

export function clampFigureView(
  view: FigureView,
  image: FigureSize,
  viewport: FigureSize,
  maxScale = MAX_FIGURE_SCALE,
): FigureView {
  const scale = boundedScale(view.scale, maxScale);
  const fitScale = image.width > 0 && image.height > 0 && viewport.width > 0 && viewport.height > 0
    ? Math.min(viewport.width / image.width, viewport.height / image.height)
    : 0;
  const maxX = Math.max(0, (image.width * fitScale * scale - viewport.width) / 2);
  const maxY = Math.max(0, (image.height * fitScale * scale - viewport.height) / 2);
  const x = Math.min(maxX, Math.max(-maxX, Number.isFinite(view.x) ? view.x : 0));
  const y = Math.min(maxY, Math.max(-maxY, Number.isFinite(view.y) ? view.y : 0));

  return {
    scale,
    x: x === 0 ? 0 : x,
    y: y === 0 ? 0 : y,
  };
}

export function zoomFigureView(
  current: FigureView,
  scale: number,
  anchor: FigurePoint,
  image: FigureSize,
  viewport: FigureSize,
  maxScale = MAX_FIGURE_SCALE,
): FigureView {
  const nextScale = boundedScale(scale, maxScale);
  const startingView = clampFigureView(current, image, viewport, maxScale);
  const pointX = anchor.x - viewport.width / 2;
  const pointY = anchor.y - viewport.height / 2;
  const imageX = (pointX - startingView.x) / startingView.scale;
  const imageY = (pointY - startingView.y) / startingView.scale;

  return   clampFigureView(
    {
      scale: nextScale,
      x: pointX - imageX * nextScale,
      y: pointY - imageY * nextScale,
    },
    image,
    viewport,
  maxScale,
  );
}
