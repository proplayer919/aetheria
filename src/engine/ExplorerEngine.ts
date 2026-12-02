import type { ExplorerState, GalaxyDetail, HoverTarget, PlanetRenderMode, Scale, SolidPlanet } from "../types";
import { generateGalaxyDetail, clearGalaxyCache } from "../galaxy/generateGalaxy";
import { clearRenderCaches } from "../render/textures";
import { clearSectorCache, getUniverseSector } from "../universe/sectors";
import { drawBackgroundStars } from "../render/background";
import { renderUniverseScale } from "../render/scales/universe";
import { renderGalaxyScale } from "../render/scales/galaxy";
import { renderSystemScale } from "../render/scales/system";
import { renderPlanetScale } from "../render/scales/planet";
import { renderBiomeScale } from "../render/scales/biome";
import { renderSettlementScale } from "../render/scales/settlement";

export interface TooltipView {
  title: string;
  sub: string;
  left: number;
  top: number;
}

export interface ExplorerSnapshot {
  masterSeed: number;
  scale: Scale;
  planetRenderMode: PlanetRenderMode;
  activeTab: ExplorerState["activeTab"];
  galaxy: GalaxyDetail | null;
  selectedRaceId: number;
  selectedCultureId: number;
  selectedSystemId: number;
  selectedPlanetId: number;
  selectedBiomeId: number;
  selectedSettlementId: number;
  selectedBuildingId: number;
  translatorInput: string;
  animating: boolean;
  zoom: number;
  cameraX: number;
  cameraY: number;
}

export interface ExplorerActions {
  setTab: (tab: ExplorerState["activeTab"]) => void;
  selectRace: (id: number) => void;
  selectCulture: (id: number) => void;
  selectSystem: (id: number) => void;
  selectPlanet: (id: number) => void;
  selectBiome: (id: number) => void;
  selectSettlement: (id: number) => void;
  selectBuilding: (id: number) => void;
  jumpScale: (scale: Scale) => void;
  stepOut: () => void;
  zoomIn: () => void;
  zoomOut: () => void;
  resetView: () => void;
  toggleAnim: () => void;
  setPlanetRenderMode: (mode: PlanetRenderMode) => void;
  applySeed: (seed: number | string) => void;
  randomSeed: () => void;
  setTranslatorInput: (text: string) => void;
  viewUniverse: () => void;
  focusPlanetMap: () => void;
  toast: (message: string) => void;
}

interface EngineCallbacks {
  onUiChange: (snapshot: ExplorerSnapshot) => void;
}

const SCALE_ZOOM_LIMITS: Record<Scale, { min: number; max: number }> = {
  universe: { min: 0.32, max: 6.4 },
  galaxy: { min: 0.42, max: 7.8 },
  system: { min: 0.45, max: 7.0 },
  planet: { min: 0.48, max: 6.0 },
  biome: { min: 0.48, max: 5.8 },
  settlement: { min: 0.48, max: 3.4 },
};

export class ExplorerEngine {
  private canvas: HTMLCanvasElement;
  private ctx: CanvasRenderingContext2D;
  private callbacks: EngineCallbacks;
  private state: ExplorerState;
  private raf = 0;
  private lastTimestamp = 0;
  private lastZoomEmit = 0;

  onTooltip: ((tooltip: TooltipView | null) => void) | null = null;
  onToast: ((message: string) => void) | null = null;
  onZoom: ((zoom: number, scale: Scale, cameraX: number, cameraY: number) => void) | null = null;

  constructor(canvas: HTMLCanvasElement, callbacks: EngineCallbacks) {
    this.canvas = canvas;
    this.callbacks = callbacks;
    const ctx = canvas.getContext("2d");
    if (!ctx) throw new Error("2D canvas context unavailable");
    this.ctx = ctx;

    this.state = {
      masterSeed: 42077,
      scale: "galaxy",
      planetRenderMode: "map",
      activeTab: "races",
      activeGalaxyMeta: null,
      galaxy: null,
      selectedRaceId: 0,
      selectedCultureId: 0,
      selectedSystemId: 0,
      selectedPlanetId: 0,
      selectedBiomeId: 0,
      selectedSettlementId: 0,
      selectedBuildingId: 0,
      translatorInput: "We seek ancient crystals under bright stars",
      animating: true,
      simTime: 0,
      camera: { x: 0, y: 0, zoom: 1.0 },
      targetCamera: { x: 0, y: 0, zoom: 1.0 },
      zoomAnchorScreen: null,
      isDragging: false,
      dragStart: { x: 0, y: 0 },
      dragMoved: false,
      hoverTargets: [],
      mousePos: { x: 0, y: 0 },
    };
  }

  start(): void {
    this.resize();
    this.initUniverse(42077);
    this.lastTimestamp = performance.now();
    this.raf = requestAnimationFrame(this.loop);
    window.addEventListener("resize", this.handleResize);
    this.canvas.addEventListener("mousedown", this.handleMouseDown);
    window.addEventListener("mousemove", this.handleMouseMove);
    window.addEventListener("mouseup", this.handleMouseUp);
    this.canvas.addEventListener("touchstart", this.handleTouchStart, { passive: true });
    this.canvas.addEventListener("touchmove", this.handleTouchMove, { passive: true });
    this.canvas.addEventListener("touchend", this.handleTouchEnd);
    this.canvas.addEventListener("wheel", this.handleWheel, { passive: false });
  }

  destroy(): void {
    cancelAnimationFrame(this.raf);
    window.removeEventListener("resize", this.handleResize);
    this.canvas.removeEventListener("mousedown", this.handleMouseDown);
    window.removeEventListener("mousemove", this.handleMouseMove);
    window.removeEventListener("mouseup", this.handleMouseUp);
    this.canvas.removeEventListener("touchstart", this.handleTouchStart);
    this.canvas.removeEventListener("touchmove", this.handleTouchMove);
    this.canvas.removeEventListener("touchend", this.handleTouchEnd);
    this.canvas.removeEventListener("wheel", this.handleWheel);
  }

  snapshot(): ExplorerSnapshot {
    const s = this.state;
    return {
      masterSeed: s.masterSeed,
      scale: s.scale,
      planetRenderMode: s.planetRenderMode,
      activeTab: s.activeTab,
      galaxy: s.galaxy,
      selectedRaceId: s.selectedRaceId,
      selectedCultureId: s.selectedCultureId,
      selectedSystemId: s.selectedSystemId,
      selectedPlanetId: s.selectedPlanetId,
      selectedBiomeId: s.selectedBiomeId,
      selectedSettlementId: s.selectedSettlementId,
      selectedBuildingId: s.selectedBuildingId,
      translatorInput: s.translatorInput,
      animating: s.animating,
      zoom: s.camera.zoom,
      cameraX: s.camera.x,
      cameraY: s.camera.y,
    };
  }

  private notify(): void {
    this.callbacks.onUiChange(this.snapshot());
  }

  // ---------------------------------------------------------------------------
  // Camera and selection
  // ---------------------------------------------------------------------------
  private setCameraSmooth(x: number, y: number, zoom: number, targetX = x, targetY = y, targetZoom = zoom): void {
    this.state.camera = { x, y, zoom };
    this.state.targetCamera = { x: targetX, y: targetY, zoom: targetZoom };
  }

  private resetCamera(zoom = 1.0): void {
    this.state.camera = { x: 0, y: 0, zoom };
    this.state.targetCamera = { x: 0, y: 0, zoom };
  }

  private selectGalaxyInternal(galaxyMeta: NonNullable<ExplorerState["activeGalaxyMeta"]>, switchToGalaxyScale = true, startZoom = 0.72): void {
    const s = this.state;
    s.activeGalaxyMeta = galaxyMeta;
    s.galaxy = generateGalaxyDetail(galaxyMeta);
    s.selectedRaceId = 0;
    s.selectedCultureId = 0;
    s.selectedSystemId = 0;
    const firstSys = s.galaxy.systems[0];
    const homeP = firstSys.planets.find((p) => p.hasBiosphere && !p.isBelt) || firstSys.planets.find((p) => !p.isBelt) || firstSys.planets[0];
    s.selectedPlanetId = homeP ? homeP.id : 0;
    s.selectedBiomeId = 0;
    s.selectedSettlementId = 0;
    s.selectedBuildingId = 0;
    if (switchToGalaxyScale) {
      s.scale = "galaxy";
      this.setCameraSmooth(0, 0, startZoom, 0, 0, 1.0);
    }
  }

  selectRace(raceId: number, openTab = true): void {
    const s = this.state;
    s.selectedRaceId = raceId;
    const race = s.galaxy?.races[raceId];
    if (race && race.cultureIds.length > 0) {
      s.selectedCultureId = race.cultureIds[0];
    }
    if (openTab) s.activeTab = "races";
    this.notify();
  }

  selectCulture(cultureId: number, openTab = true): void {
    const s = this.state;
    s.selectedCultureId = cultureId;
    const cult = s.galaxy?.cultures[cultureId];
    if (cult) s.selectedRaceId = cult.raceId;
    if (openTab) s.activeTab = "cultures";
    this.notify();
  }

  selectSystem(systemId: number, zoomToSystem = true, startZoom = 0.72): void {
    const s = this.state;
    s.selectedSystemId = systemId;
    const sys = s.galaxy?.systems[systemId];
    if (sys) {
      if (sys.cultureId !== null) {
        s.selectedCultureId = sys.cultureId;
        s.selectedRaceId = sys.raceId ?? s.selectedRaceId;
      }
      const bestP = sys.planets.find((p) => p.hasBiosphere && !p.isBelt) || sys.planets.find((p) => !p.isBelt) || sys.planets[0];
      s.selectedPlanetId = bestP ? bestP.id : 0;
      s.selectedBiomeId = 0;
      s.selectedSettlementId = 0;
      s.selectedBuildingId = 0;
    }
    if (zoomToSystem) {
      s.scale = "system";
      this.setCameraSmooth(0, 0, startZoom, 0, 0, 1.0);
    }
    this.notify();
  }

  selectPlanet(planetId: number, zoomToPlanet = true, startZoom = 0.75): void {
    const s = this.state;
    s.selectedPlanetId = planetId;
    s.selectedBiomeId = 0;
    s.selectedSettlementId = 0;
    s.selectedBuildingId = 0;
    const sys = s.galaxy?.systems[s.selectedSystemId];
    const p = sys?.planets[planetId];
    if (p && !p.isBelt) {
      if (zoomToPlanet) {
        s.scale = "planet";
        s.planetRenderMode = "map";
        this.setCameraSmooth(0, 0, startZoom, 0, 0, 1.0);
      }
      s.activeTab = "planet";
    }
    this.notify();
  }

  selectBiome(biomeId: number, zoomToBiome = true, startZoom = 0.75): void {
    const s = this.state;
    s.selectedBiomeId = biomeId;
    const sys = s.galaxy?.systems[s.selectedSystemId];
    const p = sys?.planets[s.selectedPlanetId];
    if (p && !p.isBelt && p.cartography.settlements.length > 0) {
      const localSettlement = p.cartography.settlements.find((st) => st.biomeId === biomeId);
      if (localSettlement) s.selectedSettlementId = localSettlement.id;
    }
    if (zoomToBiome) {
      s.scale = "biome";
      this.setCameraSmooth(0, 0, startZoom, 0, 0, 1.0);
    }
    s.activeTab = "planet";
    this.notify();
  }

  selectSettlement(settlementId: number, zoomToSettlement = true, startZoom = 0.75): void {
    const s = this.state;
    s.selectedSettlementId = settlementId;
    s.selectedBuildingId = 0;
    const sys = s.galaxy?.systems[s.selectedSystemId];
    const p = sys?.planets[s.selectedPlanetId];
    const st = p && !p.isBelt ? p.cartography.settlements[settlementId] : undefined;
    if (st) s.selectedBiomeId = st.biomeId;
    if (zoomToSettlement) {
      s.scale = "settlement";
      this.setCameraSmooth(0, 0, startZoom, 0, 0, 1.0);
    }
    s.activeTab = "planet";
    this.notify();
  }

  selectBuilding(buildingId: number): void {
    this.state.selectedBuildingId = buildingId;
    this.state.activeTab = "planet";
    this.notify();
  }

  inspectBuilding(buildingId: number): void {
    this.state.selectedBuildingId = buildingId;
    this.state.scale = "settlement";
    this.state.activeTab = "planet";
    this.setCameraSmooth(0, 0, 0.78, 0, 0, 1.0);
    this.notify();
  }

  applySeed(seed: number | string): void {
    this.initUniverse(seed);
  }

  randomSeed(): void {
    this.initUniverse(Math.floor(10000 + Math.random() * 899999));
  }

  initUniverse(seedVal: number | string): void {
    const s = this.state;
    s.masterSeed = Number(seedVal) || 42077;
    clearSectorCache();
    clearGalaxyCache();
    clearRenderCaches();

    const homeSector = getUniverseSector(0, 0, s.masterSeed);
    this.selectGalaxyInternal(homeSector.galaxies[0], false);
    s.scale = "galaxy";
    s.activeTab = "races";
    this.resetCamera(1.0);
    this.notify();
  }

  setTab(tab: ExplorerState["activeTab"]): void {
    this.state.activeTab = tab;
    this.notify();
  }

  setTranslatorInput(text: string): void {
    this.state.translatorInput = text;
    this.notify();
  }

  setPlanetRenderMode(mode: PlanetRenderMode): void {
    this.state.planetRenderMode = mode;
    this.resetCamera(1.0);
    this.notify();
  }

  toggleAnim(): void {
    this.state.animating = !this.state.animating;
    this.notify();
  }

  jumpScale(target: Scale): void {
    const s = this.state;
    s.scale = target;
    if (target === "universe" && s.activeGalaxyMeta) {
      const g = s.activeGalaxyMeta;
      this.setCameraSmooth(-g.x * 1.2, -g.y * 1.2, 1.2);
    } else if (target === "universe") {
      this.resetCamera(1.0);
    } else {
      this.resetCamera(1.0);
    }
    this.notify();
  }

  stepOut(): void {
    const s = this.state;
    if (s.scale === "settlement") {
      s.scale = "biome";
      this.resetCamera(1.0);
    } else if (s.scale === "biome") {
      s.scale = "planet";
      this.resetCamera(1.0);
    } else if (s.scale === "planet") {
      s.scale = "system";
      this.resetCamera(1.0);
    } else if (s.scale === "system") {
      const sys = s.galaxy?.systems[s.selectedSystemId];
      s.scale = "galaxy";
      if (sys) this.setCameraSmooth(-sys.x * 1.1, -sys.y * 1.1, 1.1);
      else this.resetCamera(1.0);
    } else if (s.scale === "galaxy" && s.activeGalaxyMeta) {
      const g = s.activeGalaxyMeta;
      s.scale = "universe";
      this.setCameraSmooth(-g.x * 1.1, -g.y * 1.1, 1.1);
    }
    this.notify();
  }

  viewUniverse(): void {
    const s = this.state;
    s.scale = "universe";
    const g = s.activeGalaxyMeta;
    if (g) this.setCameraSmooth(-g.x * 1.1, -g.y * 1.1, 1.1);
    else this.resetCamera(1.0);
    this.notify();
  }

  focusPlanetMap(): void {
    const s = this.state;
    s.scale = "planet";
    s.planetRenderMode = "map";
    this.setCameraSmooth(0, 0, 0.78, 0, 0, 1.0);
    this.notify();
  }

  zoomIn(): void {
    const dims = this.getStageSize();
    this.applyContinuousZoom(1.42, dims.width / 2, dims.height / 2);
  }

  zoomOut(): void {
    const dims = this.getStageSize();
    this.applyContinuousZoom(0.7, dims.width / 2, dims.height / 2);
  }

  resetView(): void {
    this.resetCamera(1.0);
  }

  showToast(message: string): void {
    this.onToast?.(message);
  }

  // ---------------------------------------------------------------------------
  // Zoom engine
  // ---------------------------------------------------------------------------
  private getStageSize(): { width: number; height: number } {
    const rect = this.canvas.getBoundingClientRect();
    const w = Math.max(320, Math.floor(rect.width > 10 ? rect.width : window.innerWidth));
    const h = Math.max(240, Math.floor(rect.height > 10 ? rect.height : window.innerHeight * 0.65));
    return { width: w, height: h };
  }

  private resize(): void {
    const dims = this.getStageSize();
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    const width = Math.max(1, Math.floor(dims.width * dpr));
    const height = Math.max(1, Math.floor(dims.height * dpr));
    if (this.canvas.width !== width || this.canvas.height !== height) {
      this.canvas.width = width;
      this.canvas.height = height;
    }
    this.ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }

  private findNearestTarget(screenX: number, screenY: number, allowedTypes: HoverTarget["type"][] | null = null): HoverTarget | null {
    let best: HoverTarget | null = null;
    let bestDist = Infinity;
    for (const t of this.state.hoverTargets) {
      if (allowedTypes && !allowedTypes.includes(t.type)) continue;
      const d = Math.hypot(screenX - t.x, screenY - t.y);
      if (d < bestDist) {
        bestDist = d;
        best = t;
      }
    }
    return best;
  }

  private applyContinuousZoom(factor: number, screenX: number, screenY: number): void {
    const s = this.state;
    const dims = this.getStageSize();
    let anchorX = screenX;
    let anchorY = screenY;

    if (factor > 1.0) {
      const near = this.findNearestTarget(screenX, screenY);
      if (near && Math.hypot(screenX - near.x, screenY - near.y) < Math.max(85, near.radius * 2.2)) {
        anchorX += (near.x - anchorX) * 0.22;
        anchorY += (near.y - anchorY) * 0.22;
      }
    }

    const cx = anchorX - dims.width / 2;
    const cy = anchorY - dims.height / 2;

    const limits = SCALE_ZOOM_LIMITS[s.scale] || { min: 0.4, max: 6.0 };
    const prevZoom = s.targetCamera.zoom;
    const hardMax = s.scale === "settlement" ? limits.max : limits.max * 1.12;
    const hardMin = limits.min * 0.88;
    const nextZoom = Math.max(hardMin, Math.min(hardMax, prevZoom * factor));

    s.targetCamera.x = cx - ((cx - s.targetCamera.x) / prevZoom) * nextZoom;
    s.targetCamera.y = cy - ((cy - s.targetCamera.y) / prevZoom) * nextZoom;
    s.targetCamera.zoom = nextZoom;
    s.zoomAnchorScreen = { x: anchorX, y: anchorY };
  }

  private updateCameraAndTransitions(dt: number, w: number, h: number): void {
    const s = this.state;
    const ease = 1 - Math.exp(-11.0 * dt);
    s.camera.x += (s.targetCamera.x - s.camera.x) * ease;
    s.camera.y += (s.targetCamera.y - s.camera.y) * ease;
    s.camera.zoom += (s.targetCamera.zoom - s.camera.zoom) * ease;

    const limits = SCALE_ZOOM_LIMITS[s.scale] || { min: 0.4, max: 6.0 };
    const anchor = s.zoomAnchorScreen || { x: w / 2, y: h / 2 };

    if (s.camera.zoom >= limits.max && s.targetCamera.zoom >= limits.max) {
      if (s.scale === "universe") {
        const nearestGal = this.findNearestTarget(anchor.x, anchor.y, ["galaxy"]);
        if (nearestGal && nearestGal.galaxyMeta) {
          this.selectGalaxyInternal(nearestGal.galaxyMeta, true, 0.78);
          this.notify();
          return;
        }
        s.targetCamera.zoom = limits.max;
      } else if (s.scale === "galaxy") {
        const nearestSys = this.findNearestTarget(anchor.x, anchor.y, ["system"]);
        if (nearestSys && nearestSys.id !== undefined) {
          this.selectSystem(nearestSys.id, true, 0.78);
          return;
        }
        s.targetCamera.zoom = limits.max;
      } else if (s.scale === "system") {
        const nearestPlanet = this.findNearestTarget(anchor.x, anchor.y, ["planet"]);
        if (nearestPlanet && nearestPlanet.id !== undefined) {
          this.selectPlanet(nearestPlanet.id, true, 0.8);
          return;
        }
        s.targetCamera.zoom = limits.max;
      } else if (s.scale === "planet") {
        const nearestTarget = this.findNearestTarget(anchor.x, anchor.y, ["settlement", "biome"]);
        if (nearestTarget && nearestTarget.type === "settlement" && nearestTarget.id !== undefined) {
          this.selectSettlement(nearestTarget.id, true, 0.78);
          return;
        } else if (nearestTarget && nearestTarget.type === "biome" && nearestTarget.id !== undefined) {
          this.selectBiome(nearestTarget.id, true, 0.8);
          return;
        } else {
          this.selectBiome(s.selectedBiomeId, true, 0.8);
          return;
        }
      } else if (s.scale === "biome") {
        const nearestSettle = this.findNearestTarget(anchor.x, anchor.y, ["settlement"]);
        if (nearestSettle && nearestSettle.id !== undefined) {
          this.selectSettlement(nearestSettle.id, true, 0.8);
          return;
        }
        const sys = s.galaxy?.systems[s.selectedSystemId];
        const p = sys?.planets[s.selectedPlanetId];
        if (p && !p.isBelt && p.cartography.settlements.length > 0) {
          const localSt = p.cartography.settlements.find((st) => st.biomeId === s.selectedBiomeId) || p.cartography.settlements[0];
          this.selectSettlement(localSt.id, true, 0.8);
          return;
        }
        s.targetCamera.zoom = limits.max;
      }
    }

    if (s.camera.zoom <= limits.min && s.targetCamera.zoom <= limits.min) {
      if (s.scale === "settlement") {
        s.scale = "biome";
        this.setCameraSmooth(0, 0, 3.2, 0, 0, 1.0);
        this.notify();
        return;
      } else if (s.scale === "biome") {
        s.scale = "planet";
        this.setCameraSmooth(0, 0, 3.2, 0, 0, 1.0);
        this.notify();
        return;
      } else if (s.scale === "planet") {
        s.scale = "system";
        this.setCameraSmooth(0, 0, 3.5, 0, 0, 1.0);
        this.notify();
        return;
      } else if (s.scale === "system") {
        const sys = s.galaxy?.systems[s.selectedSystemId];
        s.scale = "galaxy";
        if (sys) {
          this.setCameraSmooth(-sys.x * 3.8, -sys.y * 3.8, 3.8, -sys.x * 1.1, -sys.y * 1.1, 1.1);
        } else {
          this.setCameraSmooth(0, 0, 3.5, 0, 0, 1.0);
        }
        this.notify();
        return;
      } else if (s.scale === "galaxy" && s.activeGalaxyMeta) {
        const g = s.activeGalaxyMeta;
        s.scale = "universe";
        this.setCameraSmooth(-g.x * 3.4, -g.y * 3.4, 3.4, -g.x * 1.2, -g.y * 1.2, 1.2);
        this.notify();
        return;
      }
    }
  }

  // ---------------------------------------------------------------------------
  // Animation loop
  // ---------------------------------------------------------------------------
  private loop = (ts: number): void => {
    const s = this.state;
    const dt = Math.min(0.05, (ts - this.lastTimestamp) / 1000 || 0.016);
    this.lastTimestamp = ts;
    if (s.animating) s.simTime += dt;

    const { width: w, height: h } = this.getStageSize();
    this.resize();
    this.updateCameraAndTransitions(dt, w, h);
    drawBackgroundStars(this.ctx, w, h, s.masterSeed);

    if (s.scale === "universe") renderUniverseScale(this.ctx, w, h, s);
    else if (s.scale === "galaxy") renderGalaxyScale(this.ctx, w, h, s);
    else if (s.scale === "system") renderSystemScale(this.ctx, w, h, s);
    else if (s.scale === "planet") renderPlanetScale(this.ctx, w, h, s);
    else if (s.scale === "biome") renderBiomeScale(this.ctx, w, h, s);
    else if (s.scale === "settlement") renderSettlementScale(this.ctx, w, h, s);

    if (ts - this.lastZoomEmit > 100) {
      this.lastZoomEmit = ts;
      this.onZoom?.(s.camera.zoom, s.scale, s.camera.x, s.camera.y);
    }

    this.raf = requestAnimationFrame(this.loop);
  };

  // ---------------------------------------------------------------------------
  // Pointer / wheel interactions
  // ---------------------------------------------------------------------------
  private getPointerPos(e: MouseEvent | TouchEvent): { x: number; y: number; clientX: number; clientY: number } {
    const rect = this.canvas.getBoundingClientRect();
    const touch = "touches" in e && e.touches.length ? e.touches[0] : null;
    const changed = "changedTouches" in e && e.changedTouches.length ? e.changedTouches[0] : null;
    const clientX = touch ? touch.clientX : changed ? changed.clientX : (e as MouseEvent).clientX;
    const clientY = touch ? touch.clientY : changed ? changed.clientY : (e as MouseEvent).clientY;
    return { x: clientX - rect.left, y: clientY - rect.top, clientX, clientY };
  }

  private handleResize = (): void => {
    this.resize();
  };

  private handleMouseDown = (e: MouseEvent): void => {
    const pos = this.getPointerPos(e);
    this.state.isDragging = true;
    this.state.dragMoved = false;
    this.state.dragStart = { x: pos.x - this.state.targetCamera.x, y: pos.y - this.state.targetCamera.y };
  };

  private handleMouseMove = (e: MouseEvent): void => {
    const s = this.state;
    const pos = this.getPointerPos(e);
    s.mousePos = { x: pos.x, y: pos.y };

    if (s.isDragging) {
      s.dragMoved = true;
      s.targetCamera.x = pos.x - s.dragStart.x;
      s.targetCamera.y = pos.y - s.dragStart.y;
      return;
    }

    const rect = this.canvas.getBoundingClientRect();
    if (e.clientX < rect.left || e.clientX > rect.right || e.clientY < rect.top || e.clientY > rect.bottom) {
      this.onTooltip?.(null);
      return;
    }

    let found: HoverTarget | null = null;
    for (let i = s.hoverTargets.length - 1; i >= 0; i--) {
      const t = s.hoverTargets[i];
      if (Math.hypot(pos.x - t.x, pos.y - t.y) <= t.radius) {
        found = t;
        break;
      }
    }

    this.canvas.style.cursor = found ? "pointer" : s.isDragging ? "grabbing" : "grab";
    if (found) {
      this.onTooltip?.({
        title: found.title,
        sub: found.sub,
        left: Math.min(window.innerWidth - 270, e.clientX + 14),
        top: Math.max(12, e.clientY - 40),
      });
    } else {
      this.onTooltip?.(null);
    }
  };

  private activateTarget(t: HoverTarget): void {
    if (t.type === "galaxy" && t.galaxyMeta) {
      this.selectGalaxyInternal(t.galaxyMeta, true, 0.72);
      this.state.activeTab = "races";
      this.notify();
    } else if (t.type === "system" && t.id !== undefined) {
      this.selectSystem(t.id, true, 0.72);
    } else if (t.type === "planet" && t.id !== undefined) {
      this.selectPlanet(t.id, true, 0.75);
    } else if (t.type === "biome" && t.id !== undefined) {
      this.selectBiome(t.id, true, 0.75);
    } else if (t.type === "settlement" && t.id !== undefined) {
      this.selectSettlement(t.id, true, 0.75);
    } else if (t.type === "building" && t.id !== undefined) {
      this.selectBuilding(t.id);
    }
  }

  private handleMouseUp = (e: MouseEvent): void => {
    const s = this.state;
    if (!s.isDragging) return;
    s.isDragging = false;
    if (s.dragMoved) return;

    const pos = this.getPointerPos(e);
    for (let i = s.hoverTargets.length - 1; i >= 0; i--) {
      const t = s.hoverTargets[i];
      if (Math.hypot(pos.x - t.x, pos.y - t.y) <= t.radius) {
        this.activateTarget(t);
        return;
      }
    }
  };

  private handleTouchStart = (e: TouchEvent): void => {
    if (e.touches.length === 1) {
      const pos = this.getPointerPos(e);
      this.state.isDragging = true;
      this.state.dragMoved = false;
      this.state.dragStart = { x: pos.x - this.state.targetCamera.x, y: pos.y - this.state.targetCamera.y };
    }
  };

  private handleTouchMove = (e: TouchEvent): void => {
    if (this.state.isDragging && e.touches.length === 1) {
      const pos = this.getPointerPos(e);
      this.state.dragMoved = true;
      this.state.targetCamera.x = pos.x - this.state.dragStart.x;
      this.state.targetCamera.y = pos.y - this.state.dragStart.y;
    }
  };

  private handleTouchEnd = (e: TouchEvent): void => {
    const s = this.state;
    s.isDragging = false;
    if (!s.dragMoved && e.changedTouches.length === 1) {
      const rect = this.canvas.getBoundingClientRect();
      const tx = e.changedTouches[0].clientX - rect.left;
      const ty = e.changedTouches[0].clientY - rect.top;
      for (let i = s.hoverTargets.length - 1; i >= 0; i--) {
        const t = s.hoverTargets[i];
        if (Math.hypot(tx - t.x, ty - t.y) <= t.radius + 10) {
          this.activateTarget(t);
          break;
        }
      }
    }
  };

  private handleWheel = (e: WheelEvent): void => {
    e.preventDefault();
    const rect = this.canvas.getBoundingClientRect();
    const sx = e.clientX - rect.left;
    const sy = e.clientY - rect.top;
    const clampedDelta = Math.max(-160, Math.min(160, e.deltaY));
    const factor = Math.pow(1.00145, -clampedDelta);
    this.applyContinuousZoom(factor, sx, sy);
  };
}
