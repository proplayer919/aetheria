import type { AlienLanguage } from "./xenology/AlienLanguage";

export type Scale = "universe" | "galaxy" | "system" | "planet" | "biome" | "settlement";
export type PlanetRenderMode = "map" | "globe";
export type SpeciesKind = "producer" | "prey" | "predator";
export type InspectorTab = "overview" | "races" | "cultures" | "language" | "planet";

export interface Vec2 {
  x: number;
  y: number;
}

export interface Camera {
  x: number;
  y: number;
  zoom: number;
}

export interface RacePalette {
  primary: string;
  glow: string;
}

export interface Physiology {
  bodyPlan: string;
  symmetry: string;
  respiration: string;
  senses: string;
  vocalTract: string;
  hasLips: boolean;
  vocalWave: OscillatorType;
  basePitchHz: number;
  lifespanYears: number;
  idealGravityG: number;
}

export interface GalaxyMeta {
  uid: string;
  sectorX: number;
  sectorY: number;
  indexInSector: number;
  seed: number;
  name: string;
  morphology: string;
  x: number;
  y: number;
  radiusKpc: number;
  ageGyr: number;
  armCount: number;
  tilt: number;
  rotationAngle: number;
  colorHue: number;
  starCountBillions: number;
  metallicity: number;
}

export interface UniverseSector {
  sx: number;
  sy: number;
  seed: number;
  galaxies: GalaxyMeta[];
}

export interface Race {
  id: number;
  seed: number;
  name: string;
  palette: RacePalette;
  physiology: Physiology;
  protoLanguage: AlienLanguage;
  cradleX: number;
  cradleY: number;
  influenceRadius: number;
  cultureIds: number[];
  systemCount: number;
  homeSystemId: number | null;
  homePlanetId: number | null;
  extinct: boolean;
}

export interface Ethos {
  name: string;
  desc: string;
  degradationMult: number;
  badge: string;
}

export interface GovernmentStructure {
  executive: string;
  elections: string;
  legislature: string;
  legislativeProcess: string;
  relatedCultureIds: number[];
}

export interface ArchitecturalTradition {
  name: string;
  materials: string[];
  forms: string;
  motifs: string[];
  environmentalAdaptation: string;
  constructionMethod: string;
}

export interface CurrencyExchangeRate {
  currencyId: number;
  unitsPerUnit: number;
}

export interface Currency {
  id: number;
  name: string;
  symbol: string;
  cultureIds: number[];
  exchangeRates: CurrencyExchangeRate[];
}

export interface Reckoning {
  id: number;
  name: string;
  cultureIds: number[];
  measuredBy: string;
  daysPerYear: number;
  epochOffsetDays: number;
}

export interface Culture {
  id: number;
  seed: number;
  raceId: number;
  raceName: string;
  palette: RacePalette;
  name: string;
  isAncestral: boolean;
  government: string;
  governmentStructure: GovernmentStructure;
  architecture: ArchitecturalTradition;
  currencyId: number;
  reckoningId: number;
  ethos: Ethos;
  industrialLevel: number;
  language: AlienLanguage;
  centerX: number;
  centerY: number;
  systemCount: number;
  sampleSystemIds: number[];
}

export interface SpectralClass {
  code: string;
  temp: number;
  color: string;
  massMin: number;
  massMax: number;
  weight: number;
}

export type CompactClass =
  | "white-dwarf"
  | "neutron-star"
  | "pulsar"
  | "magnetar"
  | "stellar-black-hole"
  | "intermediate-black-hole"
  | "supermassive-black-hole";

export type StellarObjectClass =
  | "main-sequence"
  | "white-dwarf"
  | "neutron-star"
  | "pulsar"
  | "magnetar"
  | "stellar-black-hole";

export interface CompactObject {
  id: number;
  objectClass: CompactClass;
  massSolar: number;
  radiusKm: number;
  spinHz?: number;
  magneticFieldG?: number;
  accretionRateSolarPerYear: number;
  eddingtonRatio: number;
  agnClass: "quiet" | "liner" | "seyfert" | "quasar" | "blazar" | "radio-galaxy";
  jetPowerW: number;
}

export interface Nebula {
  id: number;
  name: string;
  type: "H II" | "reflection" | "dark" | "planetary" | "supernova-remnant";
  x: number;
  y: number;
  radiusPc: number;
  ageMyr: number;
  composition: Array<{ gas: string; pct: number }>;
  ionizingSystemId: number | null;
}

export interface PlanetRing {
  innerRadiusKm: number;
  outerRadiusKm: number;
  opticalDepth: number;
  composition: string[];
}

export interface SmallBody {
  id: number;
  name: string;
  bodyClass: "comet" | "centaur" | "belt-object";
  orbitAu: number;
  eccentricity: number;
  inclinationDeg: number;
  radiusKm: number;
  volatiles?: Array<{ species: string; pct: number }>;
  tail?: string;
}

export interface SpeciesPin {
  speciesKind: SpeciesKind;
  speciesId: number;
  lon: number;
  lat: number;
  abundance: number;
  behavior: string;
}

export interface Star {
  index: number;
  spectral?: string;
  tempK?: number;
  color: string;
  massSolar: number;
  lumSolar: number;
  radiusSolar: number;
  orbitRadiusPx: number;
  orbitSpeed: number;
  phase: number;
  objectClass: StellarObjectClass;
  initialMassSolar: number;
  metallicity: number;
  luminosityClass: string;
  surfaceGravity: number;
  evolutionStage: string;
  remnantAgeMyr?: number;
  radiusKm?: number;
  spinHz?: number;
  magneticFieldG?: number;
}

export interface Moon {
  id: number;
  name: string;
  radiusKm: number;
  speed: number;
  phase: number;
  color: string;
  orbitalPeriodDays: number;
  tidallyLocked: boolean;
  geology: Geology;
}

export interface Rock {
  name: string;
  class: string;
  description: string;
  porosity: string;
}

export interface Mineral {
  vernacularName: string;
  speciesName: string;
  formula: string;
  crystalSystem: string;
  luster: string;
  color: string;
  mohsHardness: number;
  abundancePct: number;
  economicValue: number;
}

export interface Geology {
  crustRegime: string;
  tectonics: string;
  rocks: Rock[];
  minerals: Mineral[];
}

export interface Producer {
  name: string;
  role: string;
  adaptation: string;
}

export interface Prey {
  name: string;
  bodyPlan: string;
  defense: string;
  diet: string;
}

export interface Predator {
  name: string;
  style: string;
  adaptation: string;
  preysOn: string;
}

export interface Ecology {
  hasBiosphere: boolean;
  primaryBiome: string;
  floraColor: string;
  producers: Producer[];
  prey: Prey[];
  predators: Predator[];
  status: string;
  statusBadge: string;
  producerPop: number;
  prey1Pop: number;
  prey2Pop: number;
  pred1Pop: number;
  pred2Pop: number;
  events: string[];
}

export interface CartographyBiome {
  id: number;
  name: string;
  kind: string;
  color: string;
  lat: number;
  lon: number;
  tempK: number;
  elevation: string;
  desc: string;
}

export interface MineralPin {
  mineral: Mineral;
  lon: number;
  lat: number;
}

export interface Building {
  id: number;
  seed: number;
  cultureId: number;
  name: string;
  role: string;
  shape: string;
  color: string;
  desc: string;
  x: number;
  y: number;
  radius: number;
}

export interface Settlement {
  id: number;
  seed: number;
  cultureId: number;
  name: string;
  role: string;
  urbanPlan: string;
  population: number;
  biomeId: number;
  lon: number;
  lat: number;
  buildings: Building[];
}

export interface Cartography {
  biomes: CartographyBiome[];
  mineralPins: MineralPin[];
  speciesPins?: SpeciesPin[];
  settlements: Settlement[];
}

export interface PlanetBase {
  id: number;
  seed: number;
  name: string;
  type: string;
  orbitAu: number;
  orbitalPeriodYears: number;
  phase: number;
  color: string;
  hasBiosphere: boolean;
  isCradleHomeworld?: boolean;
}

export interface BeltPlanet extends PlanetBase {
  isBelt: true;
}

export interface SolidPlanet extends PlanetBase {
  isBelt: false;
  isCradleHomeworld: boolean;
  secondaryColor: string;
  massEarth: number;
  radiusEarth: number;
  radiusKm: number;
  gravityG: number;
  surfaceTempK: number;
  ageGyr: number;
  hasLiquid: boolean;
  hasRings: boolean;
  rings?: PlanetRing[];
  moons: Moon[];
  makeup: Array<{ label: string; pct: number; color: string }>;
  atmoPressureAtm: number;
  atmosphere: Array<{ gas: string; pct: number }>;
  geology: Geology;
  ecology: Ecology;
  degradation: number;
  cartography: Cartography;
  primaryStar: Star;
}

export type Planet = BeltPlanet | SolidPlanet;

export interface StarSystem {
  id: number;
  seed: number;
  name: string;
  x: number;
  y: number;
  region: string;
  ageGyr: number;
  metallicity: number;
  cultureId: number | null;
  raceId: number | null;
  stars: Star[];
  totalMass: number;
  totalLum: number;
  habitableLum: number;
  frostLineAu: number;
  habZoneAu: [number, number];
  planets: Planet[];
  smallBodies?: SmallBody[];
}

export interface StarCluster {
  type: string;
  x: number;
  y: number;
  radius: number;
  seed: number;
  memberCount?: number;
  sampleSystemIds?: number[];
}

export interface GalaxyDetail {
  meta: GalaxyMeta;
  worldRadius: number;
  races: Race[];
  cultures: Culture[];
  currencies: Currency[];
  reckonings: Reckoning[];
  clusters: StarCluster[];
  catalogTotal: number;
  centralBlackHole?: CompactObject;
  nebulae?: Nebula[];
}

export interface HoverTarget {
  type: "galaxy" | "galacticCluster" | "filament" | "system" | "star" | "planet" | "moon" | "biome" | "mineral" | "strataMineral" | "fauna" | "settlement" | "building" | "compactObject" | "nebula" | "smallBody";
  x: number;
  y: number;
  radius: number;
  title: string;
  sub: string;
  id?: number;
  planetId?: number;
  speciesKind?: SpeciesKind;
  galaxyMeta?: GalaxyMeta;
  sectorX?: number;
  sectorY?: number;
  filamentAxis?: "east" | "north";
}

export interface TooltipState {
  visible: boolean;
  title: string;
  sub: string;
  left: number;
  top: number;
}

export interface ExplorerState {
  masterSeed: number;
  scale: Scale;
  planetRenderMode: PlanetRenderMode;
  planetMapDetailScale?: 1 | 2 | 4;
  activeTab: InspectorTab;
  activeGalaxyMeta: GalaxyMeta | null;
  galaxy: GalaxyDetail | null;
  selectedRaceId: number;
  selectedCultureId: number;
  selectedSystemId: number;
  selectedPlanetId: number;
  selectedBiomeId: number;
  selectedSettlementId: number;
  selectedBuildingId: number;
  translatorInput: string;
  planetRotation?: { x: number; y: number };
  animating: boolean;
  simTime: number;
  camera: Camera;
  targetCamera: Camera;
  zoomAnchorScreen: Vec2 | null;
  isDragging: boolean;
  dragStart: Vec2;
  dragMoved: boolean;
  hoverTargets: HoverTarget[];
  mousePos: Vec2;
}

export interface GlossItem {
  en: string;
  alien: string;
  role: string;
}

export interface TranslationResult {
  translated: string;
  gloss: GlossItem[];
  notes: string;
}
