import type { ExplorerState } from "../../types";
import { getSystemCatalog } from "../../galaxy/systemCatalog";
import { formatTemperature } from "../../lib/temperature";
import { getPlanetRenderedCanvas } from "../textures";

type GlobeTextureBuffer = {
  canvas: HTMLCanvasElement;
  context: CanvasRenderingContext2D;
  sourcePixels: Uint8ClampedArray;
  sourceWidth: number;
  sourceHeight: number;
  image: ImageData;
};

const globeTextureBuffers = new WeakMap<HTMLCanvasElement, GlobeTextureBuffer>();

export function rotateGlobePoint(
  x: number,
  y: number,
  z: number,
  yaw: number,
  pitch: number,
): { x: number; y: number; z: number } {
  const cosPitch = Math.cos(pitch);
  const sinPitch = Math.sin(pitch);
  const pitchedY = y * cosPitch - z * sinPitch;
  const pitchedZ = y * sinPitch + z * cosPitch;
  const cosYaw = Math.cos(yaw);
  const sinYaw = Math.sin(yaw);

  return {
    x: x * cosYaw + pitchedZ * sinYaw,
    y: pitchedY,
    z: -x * sinYaw + pitchedZ * cosYaw,
  };
}

export function rotateGlobeFromDrag(
  rotation: { x: number; y: number },
  deltaX: number,
  deltaY: number,
): { x: number; y: number } {
  return {
    x: rotation.x - deltaX * 0.6,
    y: Math.max(-85, Math.min(85, rotation.y - deltaY * 0.6)),
  };
}

function globeBuffer(texture: HTMLCanvasElement, resolution: number): GlobeTextureBuffer | null {
  let buffer = globeTextureBuffers.get(texture);
  if (!buffer) {
    const sourceContext = texture.getContext("2d");
    const contextCanvas = document.createElement("canvas");
    const context = contextCanvas.getContext("2d");
    if (!sourceContext || !context) return null;
    const source = sourceContext.getImageData(0, 0, texture.width, texture.height);
    contextCanvas.width = resolution;
    contextCanvas.height = resolution;
    const outputContext = contextCanvas.getContext("2d");
    if (!outputContext) return null;
    buffer = {
      canvas: contextCanvas,
      context: outputContext,
      sourcePixels: source.data,
      sourceWidth: texture.width,
      sourceHeight: texture.height,
      image: outputContext.createImageData(resolution, resolution),
    };
    globeTextureBuffers.set(texture, buffer);
  } else if (buffer.canvas.width !== resolution || buffer.canvas.height !== resolution) {
    buffer.canvas.width = resolution;
    buffer.canvas.height = resolution;
    const context = buffer.canvas.getContext("2d");
    if (!context) return null;
    buffer.context = context;
    buffer.image = context.createImageData(resolution, resolution);
  }
  return buffer;
}

function renderGlobe(
  ctx: CanvasRenderingContext2D,
  texture: HTMLCanvasElement,
  radius: number,
  yaw: number,
  pitch: number,
): void {
  const resolution = Math.max(2, Math.ceil(radius * 4));
  const buffer = globeBuffer(texture, resolution);
  if (!buffer) return;

  const output = buffer.image.data;
  const lightX = -0.42;
  const lightY = -0.36;
  const lightZ = 0.83;
  for (let py = 0; py < resolution; py++) {
    const y = 1 - ((py + 0.5) * 2) / resolution;
    for (let px = 0; px < resolution; px++) {
      const x = ((px + 0.5) * 2) / resolution - 1;
      const depthSquared = 1 - x * x - y * y;
      if (depthSquared <= 0) continue;

      const z = Math.sqrt(depthSquared);
      const point = rotateGlobePoint(x, y, z, yaw, pitch);
      const longitude = Math.atan2(point.x, point.z);
      const latitude = Math.asin(Math.max(-1, Math.min(1, point.y)));
      const sourceX = Math.floor(
        ((longitude / (Math.PI * 2) + 0.5) * buffer.sourceWidth + buffer.sourceWidth) %
          buffer.sourceWidth,
      );
      const sourceY = Math.max(
        0,
        Math.min(buffer.sourceHeight - 1, Math.floor((0.5 - latitude / Math.PI) * buffer.sourceHeight)),
      );
      const sourceIndex = (sourceY * buffer.sourceWidth + sourceX) * 4;
      const outputIndex = (py * resolution + px) * 4;
      const diffuse = Math.max(0, x * lightX + y * lightY + z * lightZ);
      const shade = 0.18 + diffuse * 0.9;
      const edgeFade = Math.min(1, (1 - Math.sqrt(x * x + y * y)) * resolution);

      output[outputIndex] = Math.min(255, buffer.sourcePixels[sourceIndex] * shade);
      output[outputIndex + 1] = Math.min(255, buffer.sourcePixels[sourceIndex + 1] * shade);
      output[outputIndex + 2] = Math.min(255, buffer.sourcePixels[sourceIndex + 2] * shade);
      output[outputIndex + 3] = buffer.sourcePixels[sourceIndex + 3] * edgeFade;
    }
  }

  buffer.context.putImageData(buffer.image, 0, 0);
  ctx.drawImage(buffer.canvas, -radius, -radius, radius * 2, radius * 2);
}

export function renderPlanetScale(ctx: CanvasRenderingContext2D, w: number, h: number, state: ExplorerState): void {
  const gal = state.galaxy;
  const sys = gal ? getSystemCatalog(gal).resolveSystem(state.selectedSystemId) : null;
  const p = sys?.planets[state.selectedPlanetId];
  if (!p || p.isBelt) return;
  state.hoverTargets = [];

  const tex = getPlanetRenderedCanvas(p, state.planetMapDetailScale);

  ctx.save();
  ctx.translate(w / 2 + state.camera.x, h / 2 + state.camera.y);
  ctx.scale(state.camera.zoom, state.camera.zoom);

  if (state.planetRenderMode === "globe") {
    const r = Math.min(w, h) * 0.34;
    const yaw = ((state.planetRotation?.x ?? 0) * Math.PI) / 180;
    const pitch = ((state.planetRotation?.y ?? 0) * Math.PI) / 180;
    renderGlobe(ctx, tex, r, yaw, pitch);

    ctx.strokeStyle = p.hasBiosphere ? "rgba(52, 211, 153, 0.55)" : "rgba(148, 163, 184, 0.35)";
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(0, 0, r, 0, Math.PI * 2);
    ctx.stroke();

    ctx.restore();
    return;
  }

  const mapW = Math.min(w * 0.86, 720);
  const mapH = mapW * 0.5;
  const left = -mapW / 2;
  const top = -mapH / 2;

  ctx.save();
  ctx.beginPath();
  ctx.roundRect(left, top, mapW, mapH, 12);
  ctx.clip();

  ctx.imageSmoothingEnabled = true;
  ctx.drawImage(tex, left, top, mapW, mapH);

  ctx.strokeStyle = "rgba(255, 255, 255, 0.11)";
  ctx.lineWidth = 1 / Math.max(0.2, state.camera.zoom);
  for (let lon = -120; lon <= 120; lon += 60) {
    const gx = left + ((lon + 180) / 360) * mapW;
    ctx.beginPath();
    ctx.moveTo(gx, top);
    ctx.lineTo(gx, top + mapH);
    ctx.stroke();
  }
  for (let lat = -60; lat <= 60; lat += 30) {
    const gy = top + ((90 - lat) / 180) * mapH;
    ctx.beginPath();
    ctx.moveTo(left, gy);
    ctx.lineTo(left + mapW, gy);
    ctx.stroke();
  }

  p.cartography.biomes.forEach((b) => {
    const bx = left + ((b.lon + 180) / 360) * mapW;
    const by = top + ((90 - b.lat) / 180) * mapH;
    const isSel = b.id === state.selectedBiomeId;

    ctx.fillStyle = b.color;
    ctx.globalAlpha = isSel ? 0.36 : 0.18;
    ctx.beginPath();
    ctx.arc(bx, by, 34, 0, Math.PI * 2);
    ctx.fill();
    ctx.globalAlpha = 1.0;

    ctx.strokeStyle = isSel ? "#ffffff" : b.color;
    ctx.lineWidth = (isSel ? 2.2 : 1.4) / Math.max(0.2, state.camera.zoom);
    ctx.beginPath();
    ctx.arc(bx, by, 8, 0, Math.PI * 2);
    ctx.stroke();

    ctx.fillStyle = "#f8fafc";
    ctx.font = `600 ${Math.max(8.5, 10 / Math.sqrt(Math.max(0.3, state.camera.zoom)))}px Inter, sans-serif`;
    ctx.textAlign = "center";
    ctx.fillText(b.name, bx, by - 13);

    const screenX = w / 2 + state.camera.x + bx * state.camera.zoom;
    const screenY = h / 2 + state.camera.y + by * state.camera.zoom;
    state.hoverTargets.push({
      type: "biome",
      id: b.id,
      x: screenX,
      y: screenY,
      radius: 24 * Math.sqrt(Math.max(0.3, state.camera.zoom)),
      title: `Biome: ${b.name}`,
      sub: `${b.kind} • ${formatTemperature(b.tempK)} • Click to explore this biome`,
    });
  });

  p.cartography.mineralPins.forEach((pin) => {
    const mx = left + ((pin.lon + 180) / 360) * mapW;
    const my = top + ((90 - pin.lat) / 180) * mapH;
    const mineralId = p.geology.minerals.indexOf(pin.mineral);
    ctx.fillStyle = pin.mineral.color;
    ctx.beginPath();
    ctx.moveTo(mx, my - 5);
    ctx.lineTo(mx + 4.5, my);
    ctx.lineTo(mx, my + 5);
    ctx.lineTo(mx - 4.5, my);
    ctx.closePath();
    ctx.fill();

    const screenX = w / 2 + state.camera.x + mx * state.camera.zoom;
    const screenY = h / 2 + state.camera.y + my * state.camera.zoom;
    state.hoverTargets.push({
      type: "mineral",
      id: mineralId >= 0 ? mineralId : undefined,
      x: screenX,
      y: screenY,
      radius: 12 * Math.sqrt(Math.max(0.3, state.camera.zoom)),
      title: `Mineral Vein: ${pin.mineral.vernacularName} (${pin.mineral.formula})`,
      sub: `${pin.mineral.crystalSystem} • Mohs ${pin.mineral.mohsHardness} • ${pin.mineral.abundancePct}%`,
    });
  });

  p.cartography.settlements.forEach((st) => {
    const sx = left + ((st.lon + 180) / 360) * mapW;
    const sy = top + ((90 - st.lat) / 180) * mapH;
    const markerR = 5 / Math.sqrt(Math.max(0.3, state.camera.zoom));

    const pulse = 1 + Math.sin(state.simTime * 3 + st.id) * 0.25;
    ctx.strokeStyle = "rgba(244, 63, 94, 0.55)";
    ctx.lineWidth = 1.2 / Math.max(0.2, state.camera.zoom);
    ctx.beginPath();
    ctx.arc(sx, sy, markerR * 2.1 * pulse, 0, Math.PI * 2);
    ctx.stroke();

    ctx.fillStyle = "#f43f5e";
    ctx.strokeStyle = "#ffffff";
    ctx.lineWidth = 1.3 / Math.max(0.2, state.camera.zoom);
    ctx.beginPath();
    ctx.arc(sx, sy, markerR, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    if (state.camera.zoom > 0.85) {
      ctx.fillStyle = "#fda4af";
      ctx.font = `600 ${Math.max(8, 9.5 / Math.sqrt(state.camera.zoom))}px Inter, sans-serif`;
      ctx.textAlign = "left";
      ctx.fillText(`⌂ ${st.name}`, sx + markerR + 5, sy + 3);
    }

    const screenX = w / 2 + state.camera.x + sx * state.camera.zoom;
    const screenY = h / 2 + state.camera.y + sy * state.camera.zoom;
    state.hoverTargets.push({
      type: "settlement",
      id: st.id,
      x: screenX,
      y: screenY,
      radius: 18 * Math.sqrt(Math.max(0.3, state.camera.zoom)),
      title: `Settlement: ${st.name} (${st.role})`,
      sub: `Pop ~${st.population.toLocaleString()} • Click or Zoom in to view City Buildings`,
    });
  });

  ctx.restore();

  ctx.strokeStyle = "rgba(56, 189, 248, 0.45)";
  ctx.lineWidth = 1.5 / Math.max(0.2, state.camera.zoom);
  ctx.beginPath();
  ctx.roundRect(left, top, mapW, mapH, 12);
  ctx.stroke();

  ctx.restore();
}
