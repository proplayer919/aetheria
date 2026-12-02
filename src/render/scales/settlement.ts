import type { ExplorerState } from "../../types";
import { getBiomeTopDownCanvas } from "../textures";
import { renderBiomeScale } from "./biome";

export function renderSettlementScale(ctx: CanvasRenderingContext2D, w: number, h: number, state: ExplorerState): void {
  const gal = state.galaxy;
  const sys = gal?.systems[state.selectedSystemId];
  const p = sys?.planets[state.selectedPlanetId];
  const culture = sys && sys.cultureId !== null && gal ? gal.cultures[sys.cultureId] : null;
  const race = sys && sys.raceId !== null && gal ? gal.races[sys.raceId] : null;

  if (!p || p.isBelt || !p.cartography || p.cartography.settlements.length === 0) {
    renderBiomeScale(ctx, w, h, state);
    return;
  }

  const st = p.cartography.settlements[state.selectedSettlementId] || p.cartography.settlements[0];
  const biome = p.cartography.biomes[st.biomeId] || p.cartography.biomes[0];
  state.hoverTargets = [];

  ctx.save();
  ctx.translate(w / 2 + state.camera.x, h / 2 + state.camera.y);
  ctx.scale(state.camera.zoom, state.camera.zoom);

  const viewW = Math.min(w * 0.9, 780);
  const viewH = Math.min(h * 0.84, 490);
  const left = -viewW / 2;
  const top = -viewH / 2;

  ctx.save();
  ctx.beginPath();
  ctx.roundRect(left, top, viewW, viewH, 14);
  ctx.clip();

  const terrainImg = getBiomeTopDownCanvas(p, biome);
  ctx.drawImage(terrainImg, left, top, viewW, viewH);
  ctx.fillStyle = "rgba(2, 6, 23, 0.35)";
  ctx.fillRect(left, top, viewW, viewH);

  const outerR = 212;
  const innerR = 96;

  ctx.strokeStyle = culture ? culture.palette.primary : "#38bdf8";
  ctx.globalAlpha = 0.35;
  ctx.lineWidth = 3;
  ctx.setLineDash([10, 6]);
  ctx.beginPath();
  ctx.arc(0, 0, outerR, 0, Math.PI * 2);
  ctx.stroke();
  ctx.setLineDash([]);
  ctx.globalAlpha = 1.0;

  [innerR, outerR * 0.84].forEach((ringR) => {
    ctx.strokeStyle = "#1e293b";
    ctx.lineWidth = 10;
    ctx.beginPath();
    ctx.arc(0, 0, ringR, 0, Math.PI * 2);
    ctx.stroke();

    ctx.strokeStyle = "rgba(56, 189, 248, 0.35)";
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.arc(0, 0, ringR, 0, Math.PI * 2);
    ctx.stroke();
  });

  st.buildings.forEach((b, idx) => {
    if (idx === 0) return;
    ctx.strokeStyle = "#1e293b";
    ctx.lineWidth = 8;
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(b.x, b.y);
    ctx.stroke();

    ctx.strokeStyle = "rgba(148, 163, 184, 0.28)";
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(b.x, b.y);
    ctx.stroke();
  });

  for (let v = 0; v < 10; v++) {
    const ang = state.simTime * (v % 2 === 0 ? 0.55 : -0.42) + v * 0.63;
    const r = v % 2 === 0 ? innerR : outerR * 0.84;
    const vx = Math.cos(ang) * r;
    const vy = Math.sin(ang) * r;
    ctx.fillStyle = v % 2 === 0 ? "#38bdf8" : "#fbbf24";
    ctx.beginPath();
    ctx.arc(vx, vy, 2.3, 0, Math.PI * 2);
    ctx.fill();
  }

  const symCount = race?.physiology?.symmetry === "Pentameral" ? 5 : race?.physiology?.symmetry === "Trilateral" ? 3 : 6;

  st.buildings.forEach((b) => {
    const isSelB = b.id === state.selectedBuildingId;
    const r = b.radius;

    ctx.fillStyle = "rgba(2, 6, 23, 0.65)";
    ctx.beginPath();
    ctx.arc(b.x + 5, b.y + 6, r + 2, 0, Math.PI * 2);
    ctx.fill();

    ctx.save();
    ctx.translate(b.x, b.y);

    if (b.shape === "spire") {
      ctx.fillStyle = "#0f172a";
      ctx.strokeStyle = b.color;
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      for (let i = 0; i < symCount; i++) {
        const a = (i / symCount) * Math.PI * 2 - Math.PI / 2;
        const px = Math.cos(a) * r;
        const py = Math.sin(a) * r;
        if (i === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = b.color;
      ctx.globalAlpha = 0.28;
      ctx.beginPath();
      ctx.arc(0, 0, r * 0.62, 0, Math.PI * 2);
      ctx.fill();
      ctx.globalAlpha = 1.0;

      ctx.fillStyle = "#ffffff";
      ctx.beginPath();
      ctx.arc(0, 0, 5, 0, Math.PI * 2);
      ctx.fill();
    } else if (b.shape === "pad") {
      ctx.fillStyle = "#1e293b";
      ctx.strokeStyle = "#f59e0b";
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(0, 0, r, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      ctx.strokeStyle = "rgba(251, 191, 36, 0.55)";
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.arc(0, 0, r * 0.65, 0, Math.PI * 2);
      ctx.stroke();

      ctx.fillStyle = "#e2e8f0";
      ctx.beginPath();
      ctx.moveTo(0, -11);
      ctx.lineTo(8, 8);
      ctx.lineTo(0, 4);
      ctx.lineTo(-8, 8);
      ctx.closePath();
      ctx.fill();
    } else if (b.shape === "foundry") {
      ctx.fillStyle = "#1c1917";
      ctx.strokeStyle = b.color;
      ctx.lineWidth = 2;
      ctx.fillRect(-r * 0.9, -r * 0.75, r * 1.8, r * 1.5);
      ctx.strokeRect(-r * 0.9, -r * 0.75, r * 1.8, r * 1.5);

      ctx.fillStyle = "#f97316";
      ctx.beginPath();
      ctx.arc(-r * 0.35, 0, r * 0.34, 0, Math.PI * 2);
      ctx.arc(r * 0.35, 0, r * 0.34, 0, Math.PI * 2);
      ctx.fill();
    } else if (b.shape === "bio") {
      ctx.fillStyle = "rgba(16, 185, 129, 0.28)";
      ctx.strokeStyle = "#34d399";
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(0, 0, r, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      for (let s = 0; s < 4; s++) {
        const a = (s / 4) * Math.PI;
        ctx.beginPath();
        ctx.moveTo(Math.cos(a) * -r, Math.sin(a) * -r);
        ctx.lineTo(Math.cos(a) * r, Math.sin(a) * r);
        ctx.stroke();
      }
    } else {
      ctx.fillStyle = "#0f172a";
      ctx.strokeStyle = b.color;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(0, 0, r, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = b.color;
      ctx.globalAlpha = 0.32;
      ctx.beginPath();
      ctx.arc(0, 0, r * 0.55, 0, Math.PI * 2);
      ctx.fill();
      ctx.globalAlpha = 1.0;
    }

    if (isSelB) {
      ctx.strokeStyle = "#ffffff";
      ctx.lineWidth = 2;
      ctx.setLineDash([4, 3]);
      ctx.beginPath();
      ctx.arc(0, 0, r + 6, 0, Math.PI * 2);
      ctx.stroke();
      ctx.setLineDash([]);
    }

    ctx.restore();

    ctx.font = `600 ${Math.max(8, 9.5 / Math.sqrt(Math.max(0.3, state.camera.zoom)))}px Inter, sans-serif`;
    const bText = b.name;
    const tw = ctx.measureText(bText).width + 10;
    ctx.fillStyle = isSelB ? "rgba(8, 51, 68, 0.94)" : "rgba(2, 6, 23, 0.85)";
    ctx.fillRect(b.x - tw / 2, b.y + r + 5, tw, 15);
    ctx.strokeStyle = isSelB ? "#22d3ee" : "rgba(148, 163, 184, 0.3)";
    ctx.lineWidth = 1;
    ctx.strokeRect(b.x - tw / 2, b.y + r + 5, tw, 15);

    ctx.fillStyle = isSelB ? "#67e8f9" : "#f8fafc";
    ctx.textAlign = "center";
    ctx.fillText(bText, b.x, b.y + r + 15.5);

    const screenX = w / 2 + state.camera.x + b.x * state.camera.zoom;
    const screenY = h / 2 + state.camera.y + b.y * state.camera.zoom;
    state.hoverTargets.push({
      type: "building",
      id: b.id,
      x: screenX,
      y: screenY,
      radius: (r + 10) * state.camera.zoom,
      title: `${b.name} — ${b.role}`,
      sub: b.desc,
    });
  });

  ctx.fillStyle = "rgba(2, 6, 23, 0.84)";
  ctx.fillRect(left + 12, top + 12, 385, 48);
  ctx.strokeStyle = "rgba(244, 63, 94, 0.45)";
  ctx.lineWidth = 1;
  ctx.strokeRect(left + 12, top + 12, 385, 48);

  ctx.fillStyle = "#fda4af";
  ctx.font = "700 12px Inter, sans-serif";
  ctx.textAlign = "left";
  ctx.fillText(`SETTLEMENT PLAN // ${st.name} (${st.role})`, left + 22, top + 30);

  ctx.fillStyle = "#cbd5e1";
  ctx.font = "10.5px JetBrains Mono, monospace";
  ctx.fillText(`Pop: ~${st.population.toLocaleString()} • Plan: ${st.urbanPlan} • Click any building`, left + 22, top + 47);

  ctx.restore();

  ctx.strokeStyle = "rgba(244, 63, 94, 0.45)";
  ctx.lineWidth = 1.5 / Math.max(0.2, state.camera.zoom);
  ctx.beginPath();
  ctx.roundRect(left, top, viewW, viewH, 14);
  ctx.stroke();

  ctx.restore();
}
