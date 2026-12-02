import type { RefObject } from "react";
import type { ExplorerSnapshot, TooltipView } from "../engine/ExplorerEngine";
import type { Scale } from "../types";
import type { UiActions } from "./types";

interface ZoomInfo {
  zoom: number;
  scale: Scale;
  cameraX: number;
  cameraY: number;
}

interface CanvasStageProps {
  canvasRef: RefObject<HTMLCanvasElement | null>;
  snapshot: ExplorerSnapshot | null;
  zoomInfo: ZoomInfo;
  tooltip: TooltipView | null;
  toast: string | null;
  actions: UiActions;
}

const LADDER: Array<{ scale: Scale; label: string }> = [
  { scale: "universe", label: "1. Infinite Universe (Mpc)" },
  { scale: "galaxy", label: "2. Galaxy & Stars (kpc)" },
  { scale: "system", label: "3. Star System (AU)" },
  { scale: "planet", label: "4. Planet Map (km)" },
  { scale: "biome", label: "5. Biome Terrain (m)" },
  { scale: "settlement", label: "6. Settlement City (10m)" },
];

function hudCopy(snapshot: ExplorerSnapshot): { badge: string; title: string; subtitle: string } {
  const gal = snapshot.galaxy;
  const sys = gal?.systems[snapshot.selectedSystemId];
  const planet = sys?.planets[snapshot.selectedPlanetId];
  const solid = planet && !planet.isBelt ? planet : null;
  const biome = solid?.cartography.biomes[snapshot.selectedBiomeId];
  const settlement = solid?.cartography.settlements[snapshot.selectedSettlementId];

  if (!gal) return { badge: "AETHERIA", title: "Loading universe", subtitle: "" };

  if (snapshot.scale === "universe") {
    return {
      badge: "SCALE 1 // INFINITE COSMIC WEB",
      title: `Infinite Universe #${snapshot.masterSeed}`,
      subtitle:
        "Pan endlessly in any direction across Mpc supercluster filaments. Scroll smoothly closer to any galaxy to enter star scale.",
    };
  }
  if (snapshot.scale === "galaxy") {
    return {
      badge: "SCALE 2 // GALAXY STAR-SCALE",
      title: `${gal.meta.name} (${gal.meta.morphology})`,
      subtitle: `~${gal.meta.starCountBillions}B stars • ${(gal.meta.radiusKpc * 2).toFixed(
        1,
      )} kpc • ${gal.races.length} sapient races. Zoom close into star systems to explore.`,
    };
  }
  if (snapshot.scale === "system" && sys) {
    const raceName = sys.raceId !== null ? gal.races[sys.raceId].name : "Unclaimed Frontier";
    return {
      badge: "SCALE 3 // STAR SYSTEM",
      title: `${sys.name} (${sys.stars.map((s) => s.spectral).join("+")}-Type)`,
      subtitle: `Sphere: ${raceName} • Age ${sys.ageGyr} Gyr • Zoom close into any planet to survey its surface map.`,
    };
  }
  if (snapshot.scale === "planet" && solid) {
    return {
      badge: "SCALE 4 // PLANETARY CARTOGRAPHY",
      title: `${solid.name} (${solid.type})`,
      subtitle: `Radius ${solid.radiusKm.toLocaleString()} km • ${solid.gravityG}g • Zoom into any biome region or red settlement marker.`,
    };
  }
  if (snapshot.scale === "biome" && solid && biome) {
    return {
      badge: "SCALE 5 // TOP-DOWN BIOME SURVEY",
      title: `${biome.name} — ${solid.name}`,
      subtitle: `Top-down terrain survey (${biome.elevation}, ${biome.tempK}K). Zoom into any settlement compound to view city buildings.`,
    };
  }
  if (snapshot.scale === "settlement" && solid) {
    return {
      badge: "SCALE 6 // ALIEN SETTLEMENT PLAN",
      title: `${settlement ? settlement.name : "Outpost"} — ${solid.name}`,
      subtitle: `${settlement ? settlement.urbanPlan : "City Grid"} • Click or hover any building, starport, or refinery to inspect.`,
    };
  }
  return {
    badge: "SCALE 2 // GALAXY STAR-SCALE",
    title: `${gal.meta.name} (${gal.meta.morphology})`,
    subtitle: `~${gal.meta.starCountBillions}B stars • ${(gal.meta.radiusKpc * 2).toFixed(
      1,
    )} kpc • ${gal.races.length} sapient races. Zoom close into star systems to explore.`,
  };
}

export function CanvasStage({
  canvasRef,
  snapshot,
  zoomInfo,
  tooltip,
  toast,
  actions,
}: CanvasStageProps) {
  const gal = snapshot?.galaxy ?? null;
  const hud = snapshot ? hudCopy(snapshot) : null;
  const liveZoom = snapshot ? (zoomInfo.scale === snapshot.scale ? zoomInfo.zoom : snapshot.zoom) : zoomInfo.zoom;
  const readout = snapshot
    ? snapshot.scale === "universe"
      ? `${(-zoomInfo.cameraX / Math.max(0.1, liveZoom) / 8).toFixed(1)}, ${(
          -zoomInfo.cameraY /
          Math.max(0.1, liveZoom) /
          8
        ).toFixed(1)} Mpc • ${liveZoom.toFixed(2)}×`
      : `Zoom ${liveZoom.toFixed(2)}×`
    : "";

  if (!snapshot || !hud) {
    return (
      <section className="relative flex-1 min-h-[45vh] lg:min-h-0 bg-[#020409] overflow-hidden">
        <canvas ref={canvasRef} className="block w-full h-full cursor-grab active:cursor-grabbing" />
        <div className="absolute inset-0 flex items-center justify-center pointer-events-none text-cyan-300 font-mono-tech text-xs">
          INITIALIZING AETHERIA…
        </div>
      </section>
    );
  }

  return (
    <section className="relative flex-1 min-h-[45vh] lg:min-h-0 bg-[#020409] overflow-hidden">
      <canvas
        ref={canvasRef}
        className="block w-full h-full cursor-grab active:cursor-grabbing"
      />

      <div className="absolute top-3 left-3 pointer-events-none flex flex-col gap-2 max-w-[280px] sm:max-w-xs z-10">
        <div className="bg-slate-950/85 backdrop-blur-md border border-slate-800/90 rounded-xl p-2.5 shadow-2xl pointer-events-auto">
          <div className="flex items-center justify-between gap-2">
            <span className="text-[10px] font-mono-tech uppercase tracking-wider px-2 py-0.5 rounded bg-cyan-500/15 text-cyan-300 border border-cyan-500/30">
              {hud.badge}
            </span>
            <span className="text-[10px] font-mono-tech text-slate-400">{readout}</span>
          </div>
          <h2 className="text-sm font-bold text-white mt-1 truncate">{hud.title}</h2>
          <p className="text-[11px] text-slate-400 leading-snug mt-0.5">{hud.subtitle}</p>

          <div
            className={`mt-2 pt-2 border-t border-slate-800/80 flex items-center gap-1.5 ${
              snapshot.scale === "planet" ? "" : "hidden"
            }`}
          >
            <button
              type="button"
              onClick={() => actions.setPlanetRenderMode("map")}
              className={`flex-1 py-1 px-2 rounded-lg text-[11px] font-semibold border ${
                snapshot.planetRenderMode === "map"
                  ? "bg-cyan-500/20 text-cyan-300 border-cyan-500/40"
                  : "bg-slate-900 text-slate-400 hover:text-slate-200 border-slate-800"
              }`}
            >
              🗺️ Biome &amp; Geo Map
            </button>
            <button
              type="button"
              onClick={() => actions.setPlanetRenderMode("globe")}
              className={`flex-1 py-1 px-2 rounded-lg text-[11px] font-semibold border ${
                snapshot.planetRenderMode === "globe"
                  ? "bg-cyan-500/20 text-cyan-300 border-cyan-500/40"
                  : "bg-slate-900 text-slate-400 hover:text-slate-200 border-slate-800"
              }`}
            >
              🌐 Orbital Globe
            </button>
          </div>
        </div>

        {gal && snapshot.scale === "galaxy" && (
          <div className="bg-slate-950/85 backdrop-blur-md border border-slate-800/90 rounded-xl p-2.5 shadow-2xl pointer-events-auto">
            <div className="text-[10px] font-mono-tech uppercase tracking-wider text-slate-400 mb-1.5 flex items-center justify-between">
              <span>Sapient Races in Galaxy</span>
              <span className="text-slate-500">Click to inspect</span>
            </div>
            <div className="space-y-1 max-h-40 overflow-y-auto pr-1">
              {gal.races.map((race) => (
                <button
                  type="button"
                  key={race.id}
                  onClick={() => actions.selectRace(race.id)}
                  className={`w-full flex items-center justify-between text-left px-2 py-1 rounded-lg text-xs transition-colors ${
                    race.id === snapshot.selectedRaceId
                      ? "bg-slate-800/90 text-white"
                      : "hover:bg-slate-900/80 text-slate-300"
                  }`}
                >
                  <span className="flex items-center gap-2 truncate">
                    <span
                      className="w-2.5 h-2.5 rounded-full shrink-0"
                      style={{ background: race.palette.primary, boxShadow: `0 0 6px ${race.palette.primary}` }}
                    />
                    <span className="truncate font-medium">{race.name}</span>
                  </span>
                  <span className="text-[10px] font-mono-tech text-slate-400 shrink-0">{race.systemCount} sys</span>
                </button>
              ))}
            </div>
          </div>
        )}
      </div>

      <div className="hidden sm:flex flex-col gap-1 absolute top-3 right-3 bg-slate-950/85 backdrop-blur-md border border-slate-800/90 rounded-xl p-2 shadow-xl z-10 text-[10px] font-mono-tech">
        <div className="text-slate-500 uppercase px-1.5 pb-0.5 border-b border-slate-800/80">Cosmic Zoom Ladder</div>
        {LADDER.map((step) => (
          <button
            type="button"
            key={step.scale}
            onClick={() => actions.jumpScale(step.scale)}
            className={`text-left px-2 py-1 rounded transition-colors ${
              snapshot.scale === step.scale
                ? "bg-cyan-500/20 text-cyan-300 font-bold"
                : "text-slate-400 hover:text-slate-200 hover:bg-slate-900"
            }`}
          >
            {step.label}
          </button>
        ))}
      </div>

      <div className="absolute bottom-3 left-3 flex items-center gap-1.5 bg-slate-950/90 backdrop-blur-md border border-slate-800/90 rounded-xl p-1.5 shadow-2xl z-10">
        <button
          type="button"
          onClick={actions.stepOut}
          className="px-2.5 py-1.5 rounded-lg bg-slate-900 hover:bg-slate-800 text-xs font-medium text-slate-200 border border-slate-700/60 flex items-center gap-1 transition-colors"
          title="Ascend One Cosmic Scale"
        >
          <span>↑</span> <span className="hidden sm:inline">Zoom Out Scale</span>
        </button>
        <div className="h-4 w-[1px] bg-slate-800 mx-0.5" />
        <button
          type="button"
          onClick={actions.zoomIn}
          className="w-8 h-8 rounded-lg bg-slate-900 hover:bg-slate-800 text-slate-200 font-bold text-sm transition-colors"
          title="Zoom In (Dives deeper smoothly)"
        >
          +
        </button>
        <button
          type="button"
          onClick={actions.zoomOut}
          className="w-8 h-8 rounded-lg bg-slate-900 hover:bg-slate-800 text-slate-200 font-bold text-sm transition-colors"
          title="Zoom Out"
        >
          −
        </button>
        <button
          type="button"
          onClick={actions.resetView}
          className="px-2.5 py-1.5 rounded-lg bg-slate-900 hover:bg-slate-800 text-xs text-slate-300 transition-colors"
          title="Center View"
        >
          Center
        </button>
        <button
          type="button"
          onClick={actions.toggleAnim}
          className="px-2.5 py-1.5 rounded-lg bg-indigo-950/80 hover:bg-indigo-900/80 border border-indigo-700/40 text-xs text-indigo-200 transition-colors"
          title="Pause/Resume Motion"
        >
          {snapshot.animating ? "⏸ Motion" : "▶ Motion"}
        </button>
      </div>

      {tooltip && (
        <div
          className="pointer-events-none fixed z-30 bg-slate-950/95 border border-cyan-500/45 rounded-lg px-2.5 py-1.5 text-xs shadow-2xl backdrop-blur-md max-w-xs"
          style={{ left: tooltip.left, top: tooltip.top }}
        >
          <div className="font-semibold text-white">{tooltip.title}</div>
          <div className="text-[11px] text-slate-300 font-mono-tech mt-0.5">{tooltip.sub}</div>
        </div>
      )}

      <div
        className={`pointer-events-none fixed bottom-16 left-1/2 -translate-x-1/2 z-40 transition-opacity duration-300 bg-cyan-950/95 border border-cyan-400/50 text-cyan-100 text-xs font-medium px-4 py-2 rounded-full shadow-2xl ${
          toast ? "opacity-100" : "opacity-0"
        }`}
      >
        {toast ?? ""}
      </div>
    </section>
  );
}
