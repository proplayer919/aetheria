import type { ExplorerState } from "../../types";
import { estimateSystemPopulation } from "../../planet/population";

export function renderGalaxyScale(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  state: ExplorerState,
  clusterFocus = false,
): void {
  const gal = state.galaxy;
  if (!gal) return;
  state.hoverTargets = [];

  ctx.save();
  ctx.translate(w / 2 + state.camera.x, h / 2 + state.camera.y);
  ctx.scale(state.camera.zoom, state.camera.zoom);

  const R = gal.worldRadius;

  if (!clusterFocus) {
    const coreGrad = ctx.createRadialGradient(0, 0, 8, 0, 0, R * 1.15);
    coreGrad.addColorStop(0, "rgba(254, 243, 199, 0.34)");
    coreGrad.addColorStop(0.22, "rgba(129, 140, 248, 0.14)");
    coreGrad.addColorStop(0.65, "rgba(30, 58, 138, 0.06)");
    coreGrad.addColorStop(1, "rgba(0,0,0,0)");
    ctx.fillStyle = coreGrad;
    ctx.beginPath();
    ctx.arc(0, 0, R * 1.15, 0, Math.PI * 2);
    ctx.fill();
  }

  if (!clusterFocus && gal.meta.morphology.includes("Spiral") && gal.meta.armCount > 0) {
    ctx.save();
    ctx.scale(1, gal.meta.tilt);
    for (let a = 0; a < gal.meta.armCount; a++) {
      ctx.strokeStyle = "rgba(96, 165, 250, 0.10)";
      ctx.lineWidth = 48;
      ctx.lineCap = "round";
      ctx.beginPath();
      for (let t = 0.05; t <= 1; t += 0.04) {
        const rad = 45 + t * (R - 45);
        const ang = t * 4.1 + a * ((Math.PI * 2) / gal.meta.armCount);
        const px = Math.cos(ang) * rad;
        const py = Math.sin(ang) * rad;
        if (t === 0.05) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
      ctx.stroke();
    }
    ctx.restore();
  }

  const starScale = Math.max(0.75, Math.min(2.2, state.camera.zoom * 0.9));
  for (let i = 0; i < gal.starField.length; i++) {
    const st = gal.starField[i];
    ctx.fillStyle = st.color;
    ctx.globalAlpha = st.alpha;
    ctx.fillRect(st.x, st.y, st.size / starScale, st.size / starScale);
  }
  ctx.globalAlpha = 1.0;

  const sphereFade = Math.max(0.14, Math.min(1.0, 2.6 - state.camera.zoom * 0.3));
  if (!clusterFocus) {
    gal.races.forEach((race) => {
      const isSelectedRace = race.id === state.selectedRaceId;
      const rGrad = ctx.createRadialGradient(race.cradleX, race.cradleY, 12, race.cradleX, race.cradleY, race.influenceRadius);
      rGrad.addColorStop(0, race.palette.glow.replace("0.16", isSelectedRace ? "0.24" : "0.14"));
      rGrad.addColorStop(0.75, race.palette.glow.replace("0.16", "0.06"));
      rGrad.addColorStop(1, "rgba(0,0,0,0)");

      ctx.save();
      ctx.globalAlpha = sphereFade;
      ctx.fillStyle = rGrad;
      ctx.beginPath();
      ctx.arc(race.cradleX, race.cradleY, race.influenceRadius, 0, Math.PI * 2);
      ctx.fill();

      ctx.strokeStyle = race.palette.primary;
      ctx.globalAlpha = sphereFade * (isSelectedRace ? 0.65 : 0.25);
      ctx.lineWidth = (isSelectedRace ? 1.8 : 1) / state.camera.zoom;
      ctx.setLineDash([6, 6]);
      ctx.beginPath();
      ctx.arc(race.cradleX, race.cradleY, race.influenceRadius * 0.88, 0, Math.PI * 2);
      ctx.stroke();
      ctx.setLineDash([]);

      ctx.globalAlpha = sphereFade;
      ctx.fillStyle = race.palette.primary;
      ctx.font = `${isSelectedRace ? "700" : "600"} ${Math.max(10, 12 / Math.sqrt(state.camera.zoom))}px Inter, sans-serif`;
      ctx.textAlign = "center";
      ctx.fillText(`${race.name} Sphere`, race.cradleX, race.cradleY - race.influenceRadius * 0.88 - 8);
      ctx.restore();
    });

    gal.clusters.forEach((cl) => {
      const clGrad = ctx.createRadialGradient(cl.x, cl.y, 1, cl.x, cl.y, cl.radius);
      clGrad.addColorStop(0, cl.type === "Globular Cluster" ? "rgba(253, 230, 138, 0.35)" : "rgba(56, 189, 248, 0.24)");
      clGrad.addColorStop(1, "rgba(0,0,0,0)");
      ctx.fillStyle = clGrad;
      ctx.beginPath();
      ctx.arc(cl.x, cl.y, cl.radius, 0, Math.PI * 2);
      ctx.fill();
    });
  }

  gal.systems.forEach((sys) => {
    const race = sys.raceId !== null ? gal.races[sys.raceId] : null;
    const isSelectedSys = sys.id === state.selectedSystemId;
    const isCradle = sys.planets.some((p) => p.isCradleHomeworld);
    const primaryStar = sys.stars[0];

    const baseRadius = (isCradle ? 5.2 : sys.stars.length > 1 ? 3.8 : 2.9) / Math.pow(state.camera.zoom, 0.35);

    ctx.fillStyle = race ? race.palette.primary : primaryStar.color;
    ctx.globalAlpha = isCradle ? 0.45 : 0.28;
    ctx.beginPath();
    ctx.arc(sys.x, sys.y, baseRadius * 2.4, 0, Math.PI * 2);
    ctx.fill();
    ctx.globalAlpha = 1.0;

    ctx.fillStyle = primaryStar.color;
    ctx.beginPath();
    ctx.arc(sys.x, sys.y, baseRadius, 0, Math.PI * 2);
    ctx.fill();

    if (state.camera.zoom > 1.35 && sys.stars.length > 1) {
      const comp = sys.stars[1];
      ctx.fillStyle = comp.color;
      ctx.beginPath();
      ctx.arc(sys.x + baseRadius * 1.9, sys.y - baseRadius * 1.2, baseRadius * 0.65, 0, Math.PI * 2);
      ctx.fill();
    }

    if (isCradle && race) {
      ctx.strokeStyle = race.palette.primary;
      ctx.lineWidth = 1.5 / state.camera.zoom;
      ctx.beginPath();
      ctx.arc(sys.x, sys.y, baseRadius + 4.5 / state.camera.zoom, 0, Math.PI * 2);
      ctx.stroke();
    }

    if (isCradle || isSelectedSys || state.camera.zoom > 1.45) {
      ctx.fillStyle = isCradle ? "#f8fafc" : "#cbd5e1";
      const labelSize = clusterFocus ? 10 / state.camera.zoom : Math.max(8, 10 / Math.sqrt(state.camera.zoom));
      ctx.font = `${isCradle ? "600" : "500"} ${labelSize}px Inter, sans-serif`;
      ctx.textAlign = "left";
      ctx.fillText(`${isCradle ? "★ " : ""}${sys.name}`, sys.x + baseRadius + 5 / state.camera.zoom, sys.y + 3 / state.camera.zoom);
    }

    if (isSelectedSys) {
      ctx.strokeStyle = "#ffffff";
      ctx.lineWidth = 1.6 / state.camera.zoom;
      ctx.beginPath();
      ctx.arc(sys.x, sys.y, baseRadius + 8 / state.camera.zoom, 0, Math.PI * 2);
      ctx.stroke();
    }

    const screenX = w / 2 + state.camera.x + sys.x * state.camera.zoom;
    const screenY = h / 2 + state.camera.y + sys.y * state.camera.zoom;
    const bioCount = sys.planets.filter((p) => p.hasBiosphere).length;
    state.hoverTargets.push({
      type: "system",
      id: sys.id,
      x: screenX,
      y: screenY,
      radius: Math.max(9, (baseRadius + 6) * state.camera.zoom),
      title: `${sys.name}${isCradle ? " (Homeworld System)" : ""}`,
      sub: `${race ? race.name : "Unclaimed Frontier"} • ${sys.stars.map((s) => s.spectral).join("+")} Star(s) • ${bioCount} Biosphere(s) • ~${estimateSystemPopulation(sys).toLocaleString()} residents`,
    });
  });

  if (!clusterFocus) {
    const smbhGrad = ctx.createRadialGradient(0, 0, 1, 0, 0, 26);
    smbhGrad.addColorStop(0, "#ffffff");
    smbhGrad.addColorStop(0.4, "#fef08a");
    smbhGrad.addColorStop(1, "rgba(254, 240, 138, 0)");
    ctx.fillStyle = smbhGrad;
    ctx.beginPath();
    ctx.arc(0, 0, 26, 0, Math.PI * 2);
    ctx.fill();
  }

  ctx.restore();
}
