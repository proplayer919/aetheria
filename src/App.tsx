import { useCallback, useEffect, useRef, useState } from "react";
import { ExplorerEngine, type ExplorerSnapshot, type TooltipView } from "./engine/ExplorerEngine";
import { Header } from "./ui/Header";
import { CanvasStage } from "./ui/CanvasStage";
import { InspectorPanel } from "./ui/InspectorPanel";
import type { UiActions } from "./ui/types";
import type { InspectorTab, PlanetRenderMode, Scale } from "./types";

interface ZoomInfo {
  zoom: number;
  scale: Scale;
  cameraX: number;
  cameraY: number;
}

export default function App() {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const engineRef = useRef<ExplorerEngine | null>(null);
  const toastTimer = useRef<number | undefined>(undefined);

  const [snapshot, setSnapshot] = useState<ExplorerSnapshot | null>(null);
  const [tooltip, setTooltip] = useState<TooltipView | null>(null);
  const [toast, setToast] = useState<string | null>(null);
  const [seedInput, setSeedInput] = useState("42077");
  const [zoomInfo, setZoomInfo] = useState<ZoomInfo>({
    zoom: 1,
    scale: "galaxy",
    cameraX: 0,
    cameraY: 0,
  });

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    const engine = new ExplorerEngine(canvas, {
      onUiChange: (next) => setSnapshot(next),
    });
    engine.onTooltip = setTooltip;
    engine.onZoom = (zoom, scale, cameraX, cameraY) => setZoomInfo({ zoom, scale, cameraX, cameraY });
    engine.onToast = (message) => {
      setToast(message);
      window.clearTimeout(toastTimer.current);
      toastTimer.current = window.setTimeout(() => setToast(null), 2400);
    };

    engineRef.current = engine;
    engine.start();
    setSnapshot(engine.snapshot());

    return () => {
      window.clearTimeout(toastTimer.current);
      engine.destroy();
      engineRef.current = null;
    };
  }, []);

  useEffect(() => {
    if (snapshot) setSeedInput(String(snapshot.masterSeed));
  }, [snapshot?.masterSeed]);

  const showToast = useCallback((message: string) => {
    setToast(message);
    window.clearTimeout(toastTimer.current);
    toastTimer.current = window.setTimeout(() => setToast(null), 2400);
  }, []);

  const actions: UiActions = {
    setTab: (tab: InspectorTab) => engineRef.current?.setTab(tab),
    selectRace: (id: number) => engineRef.current?.selectRace(id),
    selectCulture: (id: number) => engineRef.current?.selectCulture(id),
    selectSystem: (id: number) => engineRef.current?.selectSystem(id),
    selectPlanet: (id: number, zoom = true) => engineRef.current?.selectPlanet(id, zoom),
    selectBiome: (id: number) => engineRef.current?.selectBiome(id),
    selectSettlement: (id: number) => engineRef.current?.selectSettlement(id),
    inspectBuilding: (id: number) => engineRef.current?.inspectBuilding(id),
    jumpScale: (scale: Scale) => engineRef.current?.jumpScale(scale),
    stepOut: () => engineRef.current?.stepOut(),
    zoomIn: () => engineRef.current?.zoomIn(),
    zoomOut: () => engineRef.current?.zoomOut(),
    resetView: () => engineRef.current?.resetView(),
    toggleAnim: () => engineRef.current?.toggleAnim(),
    setPlanetRenderMode: (mode: PlanetRenderMode) => engineRef.current?.setPlanetRenderMode(mode),
    applySeed: (seed: string) => engineRef.current?.applySeed(seed),
    randomSeed: () => engineRef.current?.randomSeed(),
    setTranslatorInput: (text: string) => engineRef.current?.setTranslatorInput(text),
    viewUniverse: () => engineRef.current?.viewUniverse(),
    focusPlanetMap: () => engineRef.current?.focusPlanetMap(),
    toast: showToast,
  };

  return (
    <div className="h-screen w-screen overflow-hidden flex flex-col bg-[#03050a] text-slate-200">
      {snapshot && (
        <Header
          snapshot={snapshot}
          seedInput={seedInput}
          onSeedInput={setSeedInput}
          onApplySeed={() => actions.applySeed(seedInput)}
          onRandomSeed={actions.randomSeed}
          onJumpScale={actions.jumpScale}
        />
      )}
      <main className="flex-1 flex flex-col lg:flex-row min-h-0 overflow-hidden relative">
        <CanvasStage
          canvasRef={canvasRef}
          snapshot={snapshot}
          zoomInfo={zoomInfo}
          tooltip={tooltip}
          toast={toast}
          actions={actions}
        />
        {snapshot && <InspectorPanel snapshot={snapshot} actions={actions} />}
      </main>
    </div>
  );
}
