import type { ExplorerState } from "../../types";
import { getPlanetRenderedCanvas } from "../textures";

export function renderPlanetScale(ctx: CanvasRenderingContext2D, w: number, h: number, state: ExplorerState): void {
  const gal = state.galaxy;
  const sys = gal?.systems[state.selectedSystemId];
  const p = sys?.planets[state.selectedPlanetId];
  if (!p || p.isBelt) return;
  state.hoverTargets = [];

  const tex = getPlanetRenderedCanvas(p);

  ctx.save();
  ctx.translate(w / 2 + state.camera.x, h / 2 + state.camera.y);
  ctx.scale(state.camera.zoom, state.camera.zoom);

  if (state.planetRenderMode === "globe") {
    const r = Math.min(w, h) * 0.34;
    ctx.save();
    ctx.beginPath();
    ctx.arc(0, 0, r, 0, Math.PI * 2);
    ctx.clip();

    const scrollX = (state.simTime * 14) % (r * 2);
    ctx.drawImage(tex, -r - scrollX, -r, r * 2, r * 2);
    ctx.drawImage(tex, -r - scrollX + r * 2, -r, r * 2, r * 2);

    const shade = ctx.createRadialGradient(-r * 0.35, -r * 0.35, r * 0.1, 0, 0, r * 1.05);
    shade.addColorStop(0, "rgba(255,255,255,0.14)");
    shade.addColorStop(0.65, "rgba(2,6,23,0.15)");
    shade.addColorStop(1, "rgba(2,6,23,0.82)");
    ctx.fillStyle = shade;
    ctx.fillRect(-r, -r, r * 2, r * 2);
    ctx.restore();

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

  ctx.imageSmoothingEnabled = false;
  ctx.drawImage(tex, left, top, mapW, mapH);
  ctx.imageSmoothingEnabled = true;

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
      sub: `${b.kind} • ${b.tempK}K • Click or Zoom in for Top-Down Survey`,
    });
  });

  p.cartography.mineralPins.forEach((pin) => {
    const mx = left + ((pin.lon + 180) / 360) * mapW;
    const my = top + ((90 - pin.lat) / 180) * mapH;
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
