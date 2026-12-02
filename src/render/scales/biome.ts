import { hashSeed, randFloat, randRange } from "../../lib/prng";
import type { ExplorerState } from "../../types";
import { getBiomeTopDownCanvas } from "../textures";

export function renderBiomeScale(ctx: CanvasRenderingContext2D, w: number, h: number, state: ExplorerState): void {
  const gal = state.galaxy;
  const sys = gal?.systems[state.selectedSystemId];
  const p = sys?.planets[state.selectedPlanetId];
  if (!p || p.isBelt) return;

  const biome = p.cartography.biomes[state.selectedBiomeId] || p.cartography.biomes[0];
  const eco = p.ecology;
  const deg = p.degradation;
  state.hoverTargets = [];

  ctx.save();
  ctx.translate(w / 2 + state.camera.x, h / 2 + state.camera.y);
  ctx.scale(state.camera.zoom, state.camera.zoom);

  const viewW = Math.min(w * 0.88, 760);
  const viewH = Math.min(h * 0.82, 470);
  const left = -viewW / 2;
  const top = -viewH / 2;

  ctx.save();
  ctx.beginPath();
  ctx.roundRect(left, top, viewW, viewH, 14);
  ctx.clip();

  const terrainImg = getBiomeTopDownCanvas(p, biome);
  ctx.imageSmoothingEnabled = true;
  ctx.drawImage(terrainImg, left, top, viewW, viewH);

  ctx.strokeStyle = "rgba(255, 255, 255, 0.08)";
  ctx.lineWidth = 1 / Math.max(0.2, state.camera.zoom);
  const gridStep = 64;
  for (let gx = left; gx <= left + viewW; gx += gridStep) {
    ctx.beginPath();
    ctx.moveTo(gx, top);
    ctx.lineTo(gx, top + viewH);
    ctx.stroke();
  }
  for (let gy = top; gy <= top + viewH; gy += gridStep) {
    ctx.beginPath();
    ctx.moveTo(left, gy);
    ctx.lineTo(left + viewW, gy);
    ctx.stroke();
  }

  p.geology.minerals.slice(0, 4).forEach((min, idx) => {
    const mSeed = hashSeed(p.seed, 5100 + biome.id * 10 + idx);
    const mx = left + viewW * (0.16 + idx * 0.21) + randRange(mSeed, 1, -25, 25);
    const my = top + viewH * (0.28 + (idx % 2) * 0.42) + randRange(mSeed, 2, -20, 20);

    ctx.fillStyle = "rgba(15, 23, 42, 0.55)";
    ctx.beginPath();
    ctx.ellipse(mx + 3, my + 4, 18, 12, 0.4, 0, Math.PI * 2);
    ctx.fill();

    for (let c = 0; c < 4; c++) {
      const ang = (c / 4) * Math.PI * 2 + 0.3;
      const cx = mx + Math.cos(ang) * 6;
      const cy = my + Math.sin(ang) * 5;
      ctx.save();
      ctx.translate(cx, cy);
      ctx.rotate(ang);
      ctx.fillStyle = min.color;
      ctx.strokeStyle = "#ffffff";
      ctx.lineWidth = 0.8 / Math.max(0.2, state.camera.zoom);
      ctx.beginPath();
      ctx.moveTo(0, -6);
      ctx.lineTo(4, 0);
      ctx.lineTo(0, 6);
      ctx.lineTo(-4, 0);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.restore();
    }

    ctx.fillStyle = "#f8fafc";
    ctx.font = `600 ${Math.max(8.5, 9.5 / Math.sqrt(Math.max(0.3, state.camera.zoom)))}px JetBrains Mono, monospace`;
    ctx.textAlign = "center";
    ctx.fillText(`◆ ${min.vernacularName} (${min.formula})`, mx, my + 20);

    const screenX = w / 2 + state.camera.x + mx * state.camera.zoom;
    const screenY = h / 2 + state.camera.y + my * state.camera.zoom;
    state.hoverTargets.push({
      type: "strataMineral",
      x: screenX,
      y: screenY,
      radius: 22 * Math.sqrt(Math.max(0.3, state.camera.zoom)),
      title: `Surface Outcrop: ${min.vernacularName} (${min.formula})`,
      sub: `${min.crystalSystem} • ${min.luster} • Mohs ${min.mohsHardness}`,
    });
  });

  if (eco.hasBiosphere && !p.type.includes("Giant")) {
    const groveCount = Math.max(4, Math.round((eco.producerPop / 100) * 18));
    for (let t = 0; t < groveCount; t++) {
      const tSeed = hashSeed(p.seed, 6200 + biome.id * 30 + t);
      const tx = left + 42 + randFloat(tSeed, 1) * (viewW - 84);
      const ty = top + 68 + randFloat(tSeed, 2) * (viewH - 110);
      const crownR = randRange(tSeed, 3, 12, 22);
      const swayX = Math.sin(state.simTime * 1.4 + t) * 2.2;

      ctx.fillStyle = "rgba(2, 6, 23, 0.36)";
      ctx.beginPath();
      ctx.arc(tx + 5, ty + 6, crownR, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = deg > 0.72 ? "#78350f" : eco.floraColor;
      ctx.beginPath();
      ctx.arc(tx + swayX, ty, crownR, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = "rgba(255, 255, 255, 0.14)";
      ctx.beginPath();
      ctx.arc(tx + swayX - crownR * 0.25, ty - crownR * 0.25, crownR * 0.55, 0, Math.PI * 2);
      ctx.fill();
    }

    const preyCount = Math.max(2, Math.min(7, Math.round((eco.prey1Pop / 100) * 4)));
    for (let hIdx = 0; hIdx < preyCount; hIdx++) {
      const orbitAng = state.simTime * 0.32 + hIdx * 0.55;
      const px = left + viewW * 0.34 + Math.cos(orbitAng) * (36 + hIdx * 9);
      const py = top + viewH * 0.56 + Math.sin(orbitAng * 0.8) * (24 + hIdx * 6);
      const heading = orbitAng + Math.PI / 2;

      ctx.save();
      ctx.translate(px, py);
      ctx.rotate(heading);
      ctx.fillStyle = "rgba(2, 6, 23, 0.45)";
      ctx.beginPath();
      ctx.ellipse(2, 3, 8, 4.5, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = "#fbbf24";
      ctx.beginPath();
      ctx.ellipse(0, 0, 8, 4.5, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = "#fef3c7";
      ctx.beginPath();
      ctx.arc(6, 0, 2.8, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();

      if (hIdx === 0) {
        ctx.fillStyle = "#fde68a";
        ctx.font = `600 ${Math.max(8.5, 9.5 / Math.sqrt(Math.max(0.3, state.camera.zoom)))}px Inter, sans-serif`;
        ctx.textAlign = "center";
        ctx.fillText(`Prey Herd: ${eco.prey[0].name} (${eco.prey1Pop}%)`, px, py - 12);

        const screenX = w / 2 + state.camera.x + px * state.camera.zoom;
        const screenY = h / 2 + state.camera.y + py * state.camera.zoom;
        state.hoverTargets.push({
          type: "fauna",
          x: screenX,
          y: screenY,
          radius: 24 * Math.sqrt(Math.max(0.3, state.camera.zoom)),
          title: `Primary Consumer: ${eco.prey[0].name}`,
          sub: `${eco.prey[0].bodyPlan} • ${eco.prey[0].defense}`,
        });
      }
    }

    if (eco.pred1Pop > 0) {
      const pAng = -state.simTime * 0.45;
      const prX = left + viewW * 0.52 + Math.cos(pAng) * 65;
      const prY = top + viewH * 0.48 + Math.sin(pAng) * 44;

      ctx.save();
      ctx.translate(prX, prY);
      ctx.rotate(pAng - Math.PI / 2);
      ctx.fillStyle = "rgba(2, 6, 23, 0.5)";
      ctx.beginPath();
      ctx.ellipse(2, 3, 11, 5, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = "#f43f5e";
      ctx.beginPath();
      ctx.ellipse(0, 0, 11, 5, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();

      ctx.fillStyle = "#fda4af";
      ctx.font = `700 ${Math.max(8.5, 9.5 / Math.sqrt(Math.max(0.3, state.camera.zoom)))}px Inter, sans-serif`;
      ctx.textAlign = "center";
      ctx.fillText(`Apex Predator: ${eco.predators[0].name} (${eco.pred1Pop}%)`, prX, prY - 13);

      const screenX = w / 2 + state.camera.x + prX * state.camera.zoom;
      const screenY = h / 2 + state.camera.y + prY * state.camera.zoom;
      state.hoverTargets.push({
        type: "fauna",
        x: screenX,
        y: screenY,
        radius: 26 * Math.sqrt(Math.max(0.3, state.camera.zoom)),
        title: `Apex Predator: ${eco.predators[0].name}`,
        sub: `${eco.predators[0].style} • ${eco.predators[0].adaptation}`,
      });
    }
  }

  const localSettlements = p.cartography.settlements.filter((st) => st.biomeId === biome.id);
  const displaySettlements = localSettlements.length > 0 ? localSettlements : p.cartography.settlements.slice(0, 1);

  displaySettlements.forEach((st, idx) => {
    const sx = left + viewW * (0.68 - idx * 0.34);
    const sy = top + viewH * (0.34 + idx * 0.28);

    ctx.fillStyle = "rgba(15, 23, 42, 0.80)";
    ctx.strokeStyle = "#38bdf8";
    ctx.lineWidth = 1.5 / Math.max(0.2, state.camera.zoom);
    ctx.beginPath();
    ctx.arc(sx, sy, 26, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    st.buildings.slice(0, 5).forEach((b, bi) => {
      const bx = sx + (b.x / 200) * 18;
      const by = sy + (b.y / 200) * 18;
      ctx.fillStyle = b.color;
      ctx.beginPath();
      ctx.arc(bx, by, bi === 0 ? 4.5 : 3, 0, Math.PI * 2);
      ctx.fill();
    });

    ctx.fillStyle = "rgba(2, 6, 23, 0.88)";
    ctx.fillRect(sx - 68, sy + 30, 136, 22);
    ctx.strokeStyle = "#f43f5e";
    ctx.lineWidth = 1 / Math.max(0.2, state.camera.zoom);
    ctx.strokeRect(sx - 68, sy + 30, 136, 22);

    ctx.fillStyle = "#fda4af";
    ctx.font = `700 ${Math.max(8.5, 10 / Math.sqrt(Math.max(0.3, state.camera.zoom)))}px Inter, sans-serif`;
    ctx.textAlign = "center";
    ctx.fillText(`⌂ ${st.name} (Zoom In)`, sx, sy + 44);

    const screenX = w / 2 + state.camera.x + sx * state.camera.zoom;
    const screenY = h / 2 + state.camera.y + sy * state.camera.zoom;
    state.hoverTargets.push({
      type: "settlement",
      id: st.id,
      x: screenX,
      y: screenY,
      radius: 34 * Math.sqrt(Math.max(0.3, state.camera.zoom)),
      title: `Settlement: ${st.name} (${st.role})`,
      sub: `${st.urbanPlan} • Pop ~${st.population.toLocaleString()} • Click or Zoom in to see Buildings`,
    });
  });

  ctx.fillStyle = "rgba(2, 6, 23, 0.82)";
  ctx.fillRect(left + 12, top + 12, 365, 46);
  ctx.strokeStyle = "rgba(34, 211, 238, 0.38)";
  ctx.lineWidth = 1;
  ctx.strokeRect(left + 12, top + 12, 365, 46);

  ctx.fillStyle = "#67e8f9";
  ctx.font = "700 12px Inter, sans-serif";
  ctx.textAlign = "left";
  ctx.fillText(`TOP-DOWN SURVEY // ${biome.name} (${biome.kind})`, left + 22, top + 30);

  ctx.fillStyle = "#cbd5e1";
  ctx.font = "10.5px JetBrains Mono, monospace";
  ctx.fillText(`Elev: ${biome.elevation} • Temp: ${biome.tempK}K • Bedrock: ${p.geology.rocks[0]?.name || "Basalt"}`, left + 22, top + 46);

  ctx.restore();

  ctx.strokeStyle = "rgba(34, 211, 238, 0.45)";
  ctx.lineWidth = 1.5 / Math.max(0.2, state.camera.zoom);
  ctx.beginPath();
  ctx.roundRect(left, top, viewW, viewH, 14);
  ctx.stroke();

  ctx.restore();
}
