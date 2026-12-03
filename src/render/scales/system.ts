import type { ExplorerState } from "../../types";
import { getSystemCatalog } from "../../galaxy/systemCatalog";
import { formatTemperature } from "../../lib/temperature";
import { stellarObjectLabel } from "../../physics/stars";
import { estimatePlanetPopulation } from "../../planet/population";

export function renderSystemScale(ctx: CanvasRenderingContext2D, w: number, h: number, state: ExplorerState): void {
  const gal = state.galaxy;
  const sys = gal ? getSystemCatalog(gal).resolveSystem(state.selectedSystemId) : null;
  if (!sys) return;
  state.hoverTargets = [];

  ctx.save();
  ctx.translate(w / 2 + state.camera.x, h / 2 + state.camera.y);
  ctx.scale(state.camera.zoom, state.camera.zoom);

  const auToPx = (au: number) => 42 + Math.pow(Math.max(0.01, au), 0.58) * 56;

  const habInnerPx = auToPx(sys.habZoneAu[0]);
  const habOuterPx = auToPx(sys.habZoneAu[1]);
  ctx.strokeStyle = "rgba(16, 185, 129, 0.14)";
  ctx.lineWidth = Math.max(5, habOuterPx - habInnerPx);
  ctx.beginPath();
  ctx.arc(0, 0, (habInnerPx + habOuterPx) / 2, 0, Math.PI * 2);
  ctx.stroke();

  const frostPx = auToPx(sys.frostLineAu);
  ctx.strokeStyle = "rgba(56, 189, 248, 0.30)";
  ctx.lineWidth = 1;
  ctx.setLineDash([4, 6]);
  ctx.beginPath();
  ctx.arc(0, 0, frostPx, 0, Math.PI * 2);
  ctx.stroke();
  ctx.setLineDash([]);
  ctx.fillStyle = "rgba(125, 211, 252, 0.75)";
  ctx.font = "10px JetBrains Mono, monospace";
  ctx.textAlign = "left";
  ctx.fillText(`Frost Line (${sys.frostLineAu} AU)`, frostPx + 6, -4);

  sys.stars.forEach((st) => {
    const ang = st.phase + state.simTime * st.orbitSpeed;
    const sx = Math.cos(ang) * st.orbitRadiusPx;
    const sy = Math.sin(ang) * st.orbitRadiusPx;
    const sRad = st.objectClass === "main-sequence"
      ? Math.min(22, Math.max(8, 9 + Math.log2(st.massSolar + 1) * 5))
      : st.objectClass === "stellar-black-hole" ? 8 : 5;

    if (st.objectClass === "main-sequence") {
      ctx.fillStyle = st.color;
      ctx.beginPath();
      ctx.arc(sx, sy, sRad, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = "#ffffff";
      ctx.beginPath();
      ctx.arc(sx, sy, Math.max(1.2, sRad * 0.2), 0, Math.PI * 2);
      ctx.fill();
    } else if (st.objectClass === "stellar-black-hole") {
      ctx.strokeStyle = "#fbbf24";
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(sx, sy, sRad, 0, Math.PI * 2);
      ctx.stroke();
      ctx.fillStyle = "#020617";
      ctx.beginPath();
      ctx.arc(sx, sy, sRad - 2, 0, Math.PI * 2);
      ctx.fill();
    } else {
      const activeColor = st.objectClass === "magnetar" ? "#fb7185" : "#7dd3fc";
      ctx.save();
      ctx.shadowColor = activeColor;
      ctx.shadowBlur = st.objectClass === "magnetar" ? 18 : 10;
      ctx.fillStyle = st.objectClass === "white-dwarf" ? "#f8fafc" : activeColor;
      ctx.beginPath();
      ctx.arc(sx, sy, sRad, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();

      if (st.objectClass === "pulsar") {
        ctx.strokeStyle = "rgba(125, 211, 252, 0.7)";
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.moveTo(sx - 16, sy);
        ctx.lineTo(sx + 16, sy);
        ctx.stroke();
      }
    }

    const details = [`${st.massSolar.toFixed(2)} solar masses`];
    if (st.tempK !== undefined) details.push(formatTemperature(st.tempK));
    if (st.remnantAgeMyr !== undefined) details.push(`${st.remnantAgeMyr.toFixed(3)} Myr remnant age`);
    if (st.magneticFieldG !== undefined) details.push(`B ${st.magneticFieldG.toExponential(1)} G`);

    state.hoverTargets.push({
      type: "star",
      id: st.index,
      x: w / 2 + state.camera.x + sx * state.camera.zoom,
      y: h / 2 + state.camera.y + sy * state.camera.zoom,
      radius: Math.max(12, (sRad + 6) * state.camera.zoom),
      title: `${stellarObjectLabel(st.objectClass, st.spectral)} ${st.index + 1}`,
      sub: details.join(" • "),
    });
  });

  sys.planets.forEach((p) => {
    const rPx = auToPx(p.orbitAu);

    ctx.strokeStyle = p.isBelt ? "rgba(148, 163, 184, 0.16)" : "rgba(148, 163, 184, 0.24)";
    ctx.lineWidth = p.isBelt ? 5 : 1;
    if (p.isBelt) ctx.setLineDash([2, 8]);
    ctx.beginPath();
    ctx.arc(0, 0, rPx, 0, Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([]);

    if (p.isBelt) {
      for (let a = 0; a < 28; a++) {
        const ang = (a / 28) * Math.PI * 2 + state.simTime * 0.08;
        const radJitter = rPx + Math.sin(a * 7.3) * 4;
        ctx.fillStyle = "#94a3b8";
        ctx.fillRect(Math.cos(ang) * radJitter, Math.sin(ang) * radJitter, 2, 2);
      }
      return;
    }

    const ang = p.phase + state.simTime * (0.45 / Math.sqrt(Math.max(0.2, p.orbitAu)));
    const px = Math.cos(ang) * rPx;
    const py = Math.sin(ang) * rPx;
    const pRad = Math.min(16, Math.max(4.5, 4 + Math.pow(p.radiusEarth, 0.45) * 3.4));

    if (p.hasRings) {
      ctx.strokeStyle = "rgba(253, 230, 138, 0.55)";
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.ellipse(px, py, pRad * 2.1, pRad * 0.65, -0.35, 0, Math.PI * 2);
      ctx.stroke();
    }

    ctx.fillStyle = p.color;
    ctx.beginPath();
    ctx.arc(px, py, pRad, 0, Math.PI * 2);
    ctx.fill();

    if (p.hasBiosphere) {
      ctx.strokeStyle = "#34d399";
      ctx.lineWidth = 1.3;
      ctx.beginPath();
      ctx.arc(px, py, pRad + 3, 0, Math.PI * 2);
      ctx.stroke();
    }

    p.moons.forEach((m) => {
      const mAng = m.phase + state.simTime * m.speed;
      const mDist = pRad + 7 + m.id * 4.5;
      const mx = px + Math.cos(mAng) * mDist;
      const my = py + Math.sin(mAng) * mDist;
      ctx.fillStyle = m.color;
      ctx.beginPath();
      ctx.arc(mx, my, 1.8, 0, Math.PI * 2);
      ctx.fill();
      state.hoverTargets.push({
        type: "moon",
        id: m.id,
        planetId: p.id,
        x: w / 2 + state.camera.x + mx * state.camera.zoom,
        y: h / 2 + state.camera.y + my * state.camera.zoom,
        radius: Math.max(8, 7 * state.camera.zoom),
        title: `${m.name} · moon of ${p.name}`,
        sub: `${m.orbitalPeriodDays.toFixed(2)} day orbit • ${m.tidallyLocked ? "tidally locked" : "not tidally locked"}`,
      });
    });

    ctx.fillStyle = "#e2e8f0";
    ctx.font = "500 10px Inter, sans-serif";
    ctx.textAlign = "center";
    ctx.fillText(p.name, px, py + pRad + 13);

    const screenX = w / 2 + state.camera.x + px * state.camera.zoom;
    const screenY = h / 2 + state.camera.y + py * state.camera.zoom;
    state.hoverTargets.push({
      type: "planet",
      id: p.id,
      x: screenX,
      y: screenY,
      radius: Math.max(12, (pRad + 6) * state.camera.zoom),
      title: `${p.name} (${p.type})`,
      sub: `${p.orbitAu} AU • Age ${p.ageGyr} Gyr • ${p.gravityG}g • ~${estimatePlanetPopulation(p).toLocaleString()} residents • Click or Zoom in for Map`,
    });
  });

  ctx.restore();
}
