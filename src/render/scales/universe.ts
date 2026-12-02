import type { ExplorerState, UniverseSector } from "../../types";
import { UNIVERSE_SECTOR_SIZE, getUniverseSector } from "../../universe/sectors";

export function renderUniverseScale(ctx: CanvasRenderingContext2D, w: number, h: number, state: ExplorerState): void {
  state.hoverTargets = [];
  ctx.save();
  ctx.translate(w / 2 + state.camera.x, h / 2 + state.camera.y);
  ctx.scale(state.camera.zoom, state.camera.zoom);

  const halfW = w / 2 / Math.max(0.1, state.camera.zoom);
  const halfH = h / 2 / Math.max(0.1, state.camera.zoom);
  const worldCenterX = -state.camera.x / Math.max(0.1, state.camera.zoom);
  const worldCenterY = -state.camera.y / Math.max(0.1, state.camera.zoom);

  const minSx = Math.floor((worldCenterX - halfW) / UNIVERSE_SECTOR_SIZE) - 1;
  const maxSx = Math.floor((worldCenterX + halfW) / UNIVERSE_SECTOR_SIZE) + 1;
  const minSy = Math.floor((worldCenterY - halfH) / UNIVERSE_SECTOR_SIZE) - 1;
  const maxSy = Math.floor((worldCenterY + halfH) / UNIVERSE_SECTOR_SIZE) + 1;
  const sectors: UniverseSector[] = [];

  for (let sy = minSy; sy <= maxSy; sy++) {
    for (let sx = minSx; sx <= maxSx; sx++) {
      sectors.push(getUniverseSector(sx, sy, state.masterSeed));
    }
  }

  const populatedSectors = sectors.filter((sector) => sector.galaxies.length > 0);
  const populatedKeys = new Set(populatedSectors.map((sector) => `${sector.sx},${sector.sy}`));
  for (const sector of populatedSectors) {
    const centerX = (sector.sx + 0.5) * UNIVERSE_SECTOR_SIZE;
    const centerY = (sector.sy + 0.5) * UNIVERSE_SECTOR_SIZE;
    const clusterRadius = 42;
    ctx.strokeStyle = "rgba(129, 140, 248, 0.28)";
    ctx.lineWidth = 1.5 / state.camera.zoom;
    ctx.setLineDash([5 / state.camera.zoom, 4 / state.camera.zoom]);
    ctx.beginPath();
    ctx.arc(centerX, centerY, clusterRadius, 0, Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([]);

    state.hoverTargets.push({
      type: "galacticCluster",
      x: w / 2 + state.camera.x + centerX * state.camera.zoom,
      y: h / 2 + state.camera.y + centerY * state.camera.zoom,
      radius: clusterRadius * state.camera.zoom,
      title: `Galactic Cluster ${sector.sx}, ${sector.sy}`,
      sub: `${sector.galaxies.length} mapped galaxies in this sector group`,
      sectorX: sector.sx,
      sectorY: sector.sy,
    });

    for (const axis of ["east", "north"] as const) {
      const nextSx = sector.sx + Number(axis === "east");
      const nextSy = sector.sy + Number(axis === "north");
      if (!populatedKeys.has(`${nextSx},${nextSy}`)) continue;

      const endX = (nextSx + 0.5) * UNIVERSE_SECTOR_SIZE;
      const endY = (nextSy + 0.5) * UNIVERSE_SECTOR_SIZE;
      ctx.strokeStyle = "rgba(129, 140, 248, 0.2)";
      ctx.lineWidth = 1.5 / state.camera.zoom;
      ctx.beginPath();
      ctx.moveTo(centerX, centerY);
      ctx.lineTo(endX, endY);
      ctx.stroke();

      state.hoverTargets.push({
        type: "filament",
        x: w / 2 + state.camera.x + ((centerX + endX) / 2) * state.camera.zoom,
        y: h / 2 + state.camera.y + ((centerY + endY) / 2) * state.camera.zoom,
        radius: 14 * state.camera.zoom,
        title: `Filament ${sector.sx}, ${sector.sy} to ${nextSx}, ${nextSy}`,
        sub: "Connects neighboring populated galactic sectors",
        sectorX: sector.sx,
        sectorY: sector.sy,
        filamentAxis: axis,
      });
    }
  }

  for (const sector of sectors) {
    const { sx, sy } = sector;
    ctx.strokeStyle = "rgba(51, 65, 85, 0.14)";
    ctx.lineWidth = 1 / Math.max(0.1, state.camera.zoom);
    ctx.strokeRect(sx * UNIVERSE_SECTOR_SIZE, sy * UNIVERSE_SECTOR_SIZE, UNIVERSE_SECTOR_SIZE, UNIVERSE_SECTOR_SIZE);

    sector.galaxies.forEach((g) => {
      const isSelected = state.activeGalaxyMeta && g.uid === state.activeGalaxyMeta.uid;
      const r = Math.max(36, g.radiusKpc * 1.35);

        const halo = ctx.createRadialGradient(g.x, g.y, 2, g.x, g.y, r * 1.75);
        halo.addColorStop(0, `hsla(${g.colorHue}, 90%, 76%, 0.72)`);
        halo.addColorStop(0.45, `hsla(${g.colorHue}, 80%, 55%, 0.22)`);
        halo.addColorStop(1, "rgba(0,0,0,0)");
        ctx.fillStyle = halo;
        ctx.beginPath();
        ctx.arc(g.x, g.y, r * 1.75, 0, Math.PI * 2);
        ctx.fill();

        ctx.save();
        ctx.translate(g.x, g.y);
        ctx.rotate(g.rotationAngle + state.simTime * 0.03);
        ctx.scale(1, g.tilt);

        if (g.morphology.includes("Spiral") && g.armCount > 0) {
          for (let a = 0; a < g.armCount; a++) {
            ctx.strokeStyle = `hsla(${g.colorHue}, 92%, 82%, 0.65)`;
            ctx.lineWidth = 3.2;
            ctx.beginPath();
            for (let t = 0.05; t <= 1; t += 0.06) {
              const ang = t * 3.8 + (a * Math.PI * 2) / g.armCount;
              const rad = t * r;
              const px = Math.cos(ang) * rad;
              const py = Math.sin(ang) * rad;
              if (t === 0.05) ctx.moveTo(px, py);
              else ctx.lineTo(px, py);
            }
            ctx.stroke();
          }
        } else {
          const ellGrad = ctx.createRadialGradient(0, 0, 2, 0, 0, r * 0.9);
          ellGrad.addColorStop(0, `hsla(${g.colorHue}, 85%, 88%, 0.85)`);
          ellGrad.addColorStop(0.6, `hsla(${g.colorHue}, 75%, 60%, 0.35)`);
          ellGrad.addColorStop(1, "rgba(0,0,0,0)");
          ctx.fillStyle = ellGrad;
          ctx.beginPath();
          ctx.arc(0, 0, r * 0.9, 0, Math.PI * 2);
          ctx.fill();
        }

        ctx.fillStyle = "#ffffff";
        ctx.beginPath();
        ctx.arc(0, 0, 5.5, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();

        if (isSelected) {
          ctx.strokeStyle = "#22d3ee";
          ctx.lineWidth = 2;
          ctx.setLineDash([6, 4]);
          ctx.beginPath();
          ctx.arc(g.x, g.y, r + 10, 0, Math.PI * 2);
          ctx.stroke();
          ctx.setLineDash([]);
        }

        ctx.fillStyle = isSelected ? "#67e8f9" : "#e2e8f0";
        ctx.font = "600 12px Inter, sans-serif";
        ctx.textAlign = "center";
        ctx.fillText(g.name, g.x, g.y + r + 18);

        ctx.fillStyle = "#94a3b8";
        ctx.font = "10px JetBrains Mono, monospace";
        ctx.fillText(`${g.morphology} • ${g.starCountBillions}B Stars`, g.x, g.y + r + 31);

        const screenX = w / 2 + state.camera.x + g.x * state.camera.zoom;
        const screenY = h / 2 + state.camera.y + g.y * state.camera.zoom;
        state.hoverTargets.push({
          type: "galaxy",
          galaxyMeta: g,
          x: screenX,
          y: screenY,
          radius: (r + 12) * state.camera.zoom,
          title: `${g.name} (${g.morphology})`,
          sub: `Diameter ${(g.radiusKpc * 2).toFixed(1)} kpc • ~${g.starCountBillions}B Stars • Click or Zoom in to enter`,
        });
    });
  }

  ctx.restore();
}
