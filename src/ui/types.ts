import type { InspectorTab, PlanetRenderMode, Scale } from "../types";

export interface UiActions {
  setTab: (tab: InspectorTab) => void;
  selectRace: (id: number) => void;
  selectCulture: (id: number) => void;
  selectSystem: (id: number) => void;
  selectPlanet: (id: number, zoom?: boolean) => void;
  selectBiome: (id: number) => void;
  selectSettlement: (id: number) => void;
  inspectBuilding: (id: number) => void;
  jumpScale: (scale: Scale) => void;
  stepOut: () => void;
  zoomIn: () => void;
  zoomOut: () => void;
  resetView: () => void;
  toggleAnim: () => void;
  setPlanetRenderMode: (mode: PlanetRenderMode) => void;
  applySeed: (seed: string) => void;
  randomSeed: () => void;
  setTranslatorInput: (text: string) => void;
  viewUniverse: () => void;
  focusPlanetMap: () => void;
  toast: (message: string) => void;
}
