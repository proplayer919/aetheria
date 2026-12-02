# Aetheria Wiki Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Replace the Aetheria explorer with a Wikipedia-style, infinite, cross-linked reference wiki generated from the existing procedural universe.

**Architecture:** A client-side React SPA resolves seed-scoped entity IDs into generated data, builds deterministic article prose and figures, and renders them through a dark, minimal wiki shell. Galaxy, system, and planet surface maps use bounded interactive canvases; static diagrams remain images. Global concept articles cover types and classes. A Web Worker builds a finite galaxy gazetteer for name search. Settings control the active universe seed; every article URL carries its own seed.

**Tech Stack:** React 19, TypeScript, Vite 7, React Router, Vitest, plain CSS. No Tailwind, no backend.

**Spec:** `docs/superpowers/specs/2026-12-02-aetheria-wiki-design.md`

## Global Constraints

- Existing generator output is frozen. Do not change generation logic, PRNG salts, or generated values.
- One generator defect is preserved: `src/planet/cartography.ts` stores a hex color in `Biome.kind` for the degraded/pristine cryo-steppe biome. The wiki layer normalizes known hex kinds to labels (see Task 3) instead of changing the generator.
- Default universe seed: `42077`. Valid seeds are integers from `1` to `999999999`.
- Every article URL carries its universe seed. The seed in the path is authoritative for that page.
- No full-screen interactive explorer or free-roaming canvas. Article maps may pan and zoom only within their own viewport, from fit to 12×.
- Every generated entity and every named type/class is an article.
- Every link emitted by an article builder must resolve through `parsePath`.
- No new runtime dependency beyond `react-router-dom`; dev dependencies are `vitest` only unless a task explicitly adds one.
- Galaxy, system, and planet surface maps render as canvases with mapped-target previews and article navigation. Planet globes render as textured spheres that rotate with pointer drag. Other diagrams remain static images.
- The wiki is branded Aetheria. Do not use Wikipedia's name, logo, or trademarks.
- Use plain CSS. Do not use the Tailwind CDN.
- TypeScript strict mode stays on.

## Review Focus

1. **Deep link to an entity inside an unvisited galaxy.** Opening `/wiki/42077/g/0/0/0/sys/0/pl/0` directly must generate the galaxy and render the planet article, not a 404. Task 5 tests this.
2. **Seed change with an old article URL still open.** After settings change the active seed, `/wiki/42077/...` must keep resolving universe `42077`, not switch to the new seed. Task 5 tests this.
3. **Generated value missing from the concept registry.** A generated planet type, government, role, or gas with no concept article becomes a dead link. Task 3 tests every concept string emitted by a sample galaxy.
4. **Region slug collisions and empty region names.** Two regions that slugify the same must not share one path; an empty name must not produce an empty slug. Task 4 tests both.
5. **Gazetteer worker failure or first search before the index is ready.** Search must fall back to a main-thread build instead of returning a blank page. Task 12 tests a throwing worker factory.

---

### Task 1: Test Runner and Seed Settings Store

**Files:**
- Modify: `package.json`
- Create: `vitest.config.ts`
- Create: `src/wiki/settings.ts`
- Test: `src/wiki/__tests__/settings.test.ts`

**Interfaces:**
- Consumes: nothing.
- Produces:
  - `export const DEFAULT_UNIVERSE_SEED = 42077`
  - `export interface SeedStorage { getItem(key: string): string | null; setItem(key: string, value: string): void }`
  - `export function isValidUniverseSeed(value: string | number): boolean`
  - `export function readUniverseSeed(storage?: SeedStorage): number`
  - `export function writeUniverseSeed(seed: number, storage?: SeedStorage): number`
  - `export function randomUniverseSeed(random?: () => number): number`
  - Storage key: `aetheria.universeSeed`

- [ ] **Step 1: Add the test runner**

Modify `package.json` scripts:

```json
"test": "vitest run",
"test:watch": "vitest"
```

Run: `npm install -D vitest`

Create `vitest.config.ts`:

```ts
import { defineConfig } from "vitest/config";

export default defineConfig({
  test: { environment: "node" },
});
```

- [ ] **Step 2: Write the failing tests**

Create `src/wiki/__tests__/settings.test.ts`:

```ts
import { describe, expect, it } from "vitest";
import {
  DEFAULT_UNIVERSE_SEED,
  isValidUniverseSeed,
  randomUniverseSeed,
  readUniverseSeed,
  writeUniverseSeed,
  type SeedStorage,
} from "../settings";

function memory(initial: Record<string, string> = {}): SeedStorage & { values: Map<string, string> } {
  const values = new Map(Object.entries(initial));
  return {
    values,
    getItem: (key) => values.get(key) ?? null,
    setItem: (key, value) => void values.set(key, value),
  };
}

describe("settings", () => {
  it("defaults to 42077", () => {
    expect(readUniverseSeed(memory())).toBe(DEFAULT_UNIVERSE_SEED);
  });

  it("rejects corrupt stored values", () => {
    expect(readUniverseSeed(memory({ "aetheria.universeSeed": "abc" }))).toBe(42077);
    expect(readUniverseSeed(memory({ "aetheria.universeSeed": "0" }))).toBe(42077);
    expect(readUniverseSeed(memory({ "aetheria.universeSeed": "12.5" }))).toBe(42077);
  });

  it("persists a valid seed", () => {
    const storage = memory();
    expect(writeUniverseSeed(9134, storage)).toBe(9134);
    expect(storage.getItem("aetheria.universeSeed")).toBe("9134");
    expect(readUniverseSeed(storage)).toBe(9134);
  });

  it("validates seed bounds", () => {
    expect(isValidUniverseSeed(0)).toBe(false);
    expect(isValidUniverseSeed(1)).toBe(true);
    expect(isValidUniverseSeed(42077)).toBe(true);
    expect(isValidUniverseSeed(12.5)).toBe(false);
    expect(isValidUniverseSeed(999999999)).toBe(true);
    expect(isValidUniverseSeed(1000000000)).toBe(false);
  });

  it("randomises within range", () => {
    expect(randomUniverseSeed(() => 0)).toBe(10000);
    expect(randomUniverseSeed(() => 0.999999)).toBe(899999);
  });
});
```

- [ ] **Step 3: Run the tests to verify they fail**

Run: `npm test -- src/wiki/__tests__/settings.test.ts`

Expected: FAIL because `src/wiki/settings.ts` does not exist.

- [ ] **Step 4: Implement the settings store**

Create `src/wiki/settings.ts` with the exported items above. Use `window.localStorage` when no storage is supplied, but fall back to an in-memory object when `window` is unavailable. `writeUniverseSeed` must throw on invalid input. `randomUniverseSeed` returns `10000 + Math.floor(random() * 890000)`.

- [ ] **Step 5: Run the tests to verify they pass**

Run: `npm test -- src/wiki/__tests__/settings.test.ts`

Expected: PASS, 5 tests.

- [ ] **Step 6: Commit**

```bash
git add package.json package-lock.json vitest.config.ts src/wiki/settings.ts src/wiki/__tests__/settings.test.ts
git commit -m "test: add vitest and universe seed settings store"
```

---

### Task 2: Entity IDs and Canonical Paths

**Files:**
- Create: `src/wiki/ids.ts`
- Test: `src/wiki/__tests__/ids.test.ts`

**Interfaces:**
- Consumes: nothing.
- Produces:
  - `export interface GalaxyId { universeSeed: number; sx: number; sy: number; index: number }`
  - `export type SpeciesKind = "producer" | "prey" | "predator"`
  - `export type WikiEntityId` — discriminated union with `kind` for `sector`, `galaxy`, `cluster`, `region`, `system`, `star`, `planet`, `moon`, `biome`, `settlement`, `building`, `geology`, `rock`, `mineral`, `species`, `race`, `culture`, `language`, `industry`.
  - `export type ConceptKind` — union of `morphology`, `spectral-class`, `planet-type`, `atmosphere-gas`, `biome-kind`, `rock-class`, `crystal-system`, `luster`, `cluster-type`, `crust-regime`, `tectonic-state`, `ecology-status`, `government`, `ethos`, `body-plan`, `symmetry`, `respiration`, `sense`, `vocal-tract`, `word-order`, `plural-strategy`, `settlement-role`, `urban-plan`, `building-role`, `building-shape`, `industry-type`.
  - `export interface ConceptId { kind: ConceptKind; slug: string }`
  - `export function encodePath(id: WikiEntityId | ConceptId): string`
  - `export function parsePath(path: string): WikiEntityId | ConceptId | null`
  - `export function slugify(value: string): string`

**Path grammar:** Paths never start with `/`. Entity paths start with the universe seed. Examples:

```text
42077/sector/0/0
42077/g/0/0/0
42077/g/0/0/0/cluster/3
42077/g/0/0/0/region/orion-spur
42077/g/0/0/0/sys/12
42077/g/0/0/0/sys/12/star/0
42077/g/0/0/0/sys/12/pl/3
42077/g/0/0/0/sys/12/pl/3/moon/1
42077/g/0/0/0/sys/12/pl/3/biome/2
42077/g/0/0/0/sys/12/pl/3/set/1
42077/g/0/0/0/sys/12/pl/3/set/1/bld/4
42077/g/0/0/0/sys/12/pl/3/geo
42077/g/0/0/0/sys/12/pl/3/geo/rock/0
42077/g/0/0/0/sys/12/pl/3/geo/min/1
42077/g/0/0/0/sys/12/pl/3/sp/predator/0
42077/g/0/0/0/race/2
42077/g/0/0/0/culture/1
42077/g/0/0/0/lang/1
42077/g/0/0/0/industry/deep-core-mining
concept/planet-type/gas-giant
```

- [ ] **Step 1: Write the failing tests**

Create `src/wiki/__tests__/ids.test.ts` with a table of example IDs. Assert `encodePath(id)` equals the exact string and `parsePath(path)` deep-equals the ID. Include all 20 path forms above. Add cases:

```ts
expect(parsePath("42077/g/0/0/0/sys/12/pl/3/moon/1")).toMatchObject({ kind: "moon", moonId: 1 });
expect(parsePath("concept/planet-type/gas-giant")).toEqual({
  kind: "planet-type",
  slug: "gas-giant",
});
expect(parsePath("not/a/path")).toBeNull();
expect(parsePath("42077/g/0/0")).toBeNull();
expect(slugify("  Deep-Core   Strip Mine! ")).toBe("deep-core-strip-mine");
```

- [ ] **Step 2: Run the tests to verify they fail**

Run: `npm test -- src/wiki/__tests__/ids.test.ts`

Expected: FAIL because `src/wiki/ids.ts` does not exist.

- [ ] **Step 3: Implement `src/wiki/ids.ts`**

Define the unions exactly as in Interfaces. Implement `encodePath` with a `switch` on `kind`. Implement `parsePath` by splitting on `/`, validating exact segment counts, and parsing integer segments with `Number`. Return `null` on any invalid segment. `slugify` lowercases, replaces non-alphanumeric runs with `-`, and trims leading/trailing `-`.

- [ ] **Step 4: Run the tests to verify they pass**

Run: `npm test -- src/wiki/__tests__/ids.test.ts`

Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add src/wiki/ids.ts src/wiki/__tests__/ids.test.ts
git commit -m "feat: add wiki entity IDs and canonical paths"
```

---

### Task 3: Concept Registry and Coverage

**Files:**
- Create: `src/wiki/concepts.ts`
- Test: `src/wiki/__tests__/concepts.test.ts`

**Interfaces:**
- Consumes: `ConceptId`, `ConceptKind`, `slugify` from `src/wiki/ids.ts`.
- Produces:
  - `export interface ConceptDefinition { id: ConceptId; title: string; description: string; related: ConceptId[] }`
  - `export const CONCEPTS: ConceptDefinition[]`
  - `export function getConcept(id: ConceptId): ConceptDefinition | null`
  - `export function conceptForValue(kind: ConceptKind, value: string): ConceptId`
  - `export function conceptLinksForValue(kind: ConceptKind, value: string): { title: string; path: string } | null`
  - `export function biomeKindLabel(kind: string): string` — maps `#b45309` to `Smelting Scar` and `#cbd5e1` to `Boreal Cryo-Steppe`; returns other values unchanged.

`conceptForValue` must always return an ID for a non-empty value. Apply `biomeKindLabel` first when `kind === "biome-kind"`. If a value is not pre-registered, register a fallback definition on first use with title equal to the normalized value, description `A classified ${kind.replaceAll("-", " ")} in the Aetheria universe.`, and no related concepts.

**Registry coverage:** Include every constant emitted by the generators. At minimum:

- Morphologies: `Spiral`, `Barred Spiral`, `Elliptical`, `Irregular`
- Spectral classes: `O`, `B`, `A`, `F`, `G`, `K`, `M`
- Planet types: `Asteroid Belt`, `Terrestrial`, `Continental Cradle`, `Gas Giant`, `Ice Giant`, `Cryo-Dwarf`, `Temperate Terran`, `Pelagic Ocean World`, `Arid Steppe World`, `Volcanic Scoria`, `Super-Earth Silicate`, `Barren Iron-Rock`
- Biome kinds: `Atmospheric Band`, `Vortex Zone`, `Polar Vortex`, `Primary Biosphere`, `Deep Ocean`, `Alpine Ridge`, `Coastal Wetland`, `Basaltic Basin`, `Tectonic Rift`, `Polar Frost`, `Smelting Scar`, `Boreal Cryo-Steppe`
- Rock classes: `Igneous`, `Metamorphic`, `Sedimentary`
- Crystal systems: `Cubic`, `Orthorhombic`, `Monoclinic`, `Tetragonal`, `Hexagonal`, `Trigonal`
- Lusters: `Metallic`, `Sub-Metallic`, `Vitreous`, `Adamantine`, `Pearly`
- Cluster types: `Globular Cluster`, `Open H-II Nebula Cluster`
- Crust regimes: `Supercritical Metallic Hydrogen Core`, `Silicate-Basaltic Crust`, `Carbonaceous-Carbide Lithosphere`, `Ferro-Sulfurous Mantle`, `Cryo-Silicate Shell`
- Tectonic states: `Deep Convective Dynamo`, `Active Subduction & Plate Tectonics`, `Stagnant-Lid Plume Volcanism`, `Tidally Flexed Faulting`, `Geologically Quiescent`
- Ecology statuses: `Abiotic`, `Pristine Equilibrium`, `Trophic Cascade (Herbivore Release)`, `Ecosystem Collapse`
- Governments: `Clan Confederation`, `Bureaucratic Star-Hegemony`, `Mercantile Void-Guild`, `Eusocial Consensus Hive`, `Monastic Archive Technocracy`, `Matriarchal Archonate`
- Ethos names: `Extractive`, `Symbiotic`, `Agrarian-Transformative`, `Techno-Ascetic`
- Body plans: `Hexapodal Carapace`, `Bilateral Avian-Saurian`, `Radial Cephalopoid`, `Quadrupedal Centauroid`, `Bipedal Litho-Derm`, `Serpentine Finned`
- Symmetries: `Bilateral`, `Trilateral`, `Pentameral`, `Biradial`
- Respirations: `Oxygen-Hemocyanin`, `Oxygen-Hemoglobin`, `Methane-Sulfur`, `Chlorine-Silane`
- Senses: `Tetrachromatic Vision & Electroreception`, `Echolocation & Infrared Pits`, `Chemoreceptive Antennae & Magnetoreception`, `Polarized UV Vision & Seismic Lateral Line`
- Vocal tracts: `Syrinx & Resonant Air Sacs`, `Dual Glottal Folds & Labial Velum`, `Chitinous Stridulator & Spiracles`, `Tympanic Mantle Membrane`
- Word orders: `SOV`, `SVO`, `VSO`, `OSV`
- Plural strategies: `Suffix (-ak)`, `Suffix (-ith)`, `Prefix (za-)`, `Prefix (mor-)`, `Reduplication`
- Settlement roles: `Provincial Capital`, `Deep-Core Strip Mine`, `Bio-Dome Arcology`
- Urban plans: `Concentric Garden Rings`, `Hexagonal Subterranean Arcology`, `Industrial Foundry Grid`, `Radial Spire Citadel`
- Building roles: `Governance Citadel`, `Orbital Starport`, `Primary Habitat Arcology`, `Xenobiology & Flora Station`, `Linguistic & Cultural Archive`, `Geothermal & Core Tap`. Mineral refinery roles are dynamic (`<mineral> Refinery`); fallback registration covers them.
- Building shapes: `spire`, `pad`, `foundry`, `dome`, `bio`, `forum`, `reactor`
- Atmosphere gases, displayed with readable titles: `H₂` → `Molecular Hydrogen`, `He` → `Helium`, `CH₄` → `Methane`, `N₂` → `Diatomic Nitrogen`, `O₂` → `Diatomic Oxygen`, `CO₂` → `Carbon Dioxide`, `Ar` → `Argon`, `SO₂` → `Sulfur Dioxide`, `Trace Exosphere` → `Trace Exosphere`
- Industry types: `Extraction`, `Refining`, `Agriculture`, `Manufacturing`, `Research`, `Trade`, `Mining`, `Terraforming`

- [ ] **Step 1: Write the failing tests**

Create `src/wiki/__tests__/concepts.test.ts`:

```ts
import { describe, expect, it } from "vitest";
import { generateGalaxyDetail } from "../../galaxy/generateGalaxy";
import { getUniverseSector } from "../../universe/sectors";
import { CONCEPTS, biomeKindLabel, conceptForValue, getConcept } from "../concepts";

describe("concepts", () => {
  it("resolves registered concepts", () => {
    expect(getConcept({ kind: "planet-type", slug: "gas-giant" })?.title).toBe("Gas Giant");
    expect(getConcept({ kind: "morphology", slug: "barred-spiral" })?.title).toBe("Barred Spiral");
    expect(getConcept({ kind: "atmosphere-gas", slug: conceptForValue("atmosphere-gas", "H₂").slug })?.title).toBe(
      "Molecular Hydrogen",
    );
  });

  it("normalizes the known hex biome kinds without touching the generator", () => {
    expect(biomeKindLabel("#b45309")).toBe("Smelting Scar");
    expect(biomeKindLabel("#cbd5e1")).toBe("Boreal Cryo-Steppe");
    expect(biomeKindLabel("Polar Frost")).toBe("Polar Frost");
  });

  it("registers unknown values instead of returning null", () => {
    const id = conceptForValue("government", "Test Assembly");
    expect(getConcept(id)?.title).toBe("Test Assembly");
  });

  it("has unique IDs", () => {
    const ids = CONCEPTS.map((c) => `${c.id.kind}:${c.id.slug}`);
    expect(new Set(ids).size).toBe(ids.length);
  });

  it("covers every concept string emitted by a sample galaxy", () => {
    const meta = getUniverseSector(0, 0, 42077).galaxies[0];
    const galaxy = generateGalaxyDetail(meta);
    const values: Array<[string, string]> = [];
    values.push(["morphology", meta.morphology]);
    for (const cluster of galaxy.clusters) values.push(["cluster-type", cluster.type]);
    for (const race of galaxy.races) {
      values.push(["body-plan", race.physiology.bodyPlan]);
      values.push(["symmetry", race.physiology.symmetry]);
      values.push(["respiration", race.physiology.respiration]);
      values.push(["sense", race.physiology.senses]);
      values.push(["vocal-tract", race.physiology.vocalTract]);
    }
    for (const culture of galaxy.cultures) {
      values.push(["government", culture.government]);
      values.push(["ethos", culture.ethos.name]);
      values.push(["word-order", culture.language.wordOrder]);
      values.push(["plural-strategy", culture.language.pluralRule]);
    }
    for (const system of galaxy.systems) {
      for (const star of system.stars) values.push(["spectral-class", star.spectral]);
      for (const planet of system.planets) {
        if (planet.isBelt) continue;
        values.push(["planet-type", planet.type]);
        values.push(["crust-regime", planet.geology.crustRegime]);
        values.push(["tectonic-state", planet.geology.tectonics]);
        values.push(["ecology-status", planet.ecology.status]);
        for (const gas of planet.atmosphere) values.push(["atmosphere-gas", gas.gas]);
        for (const biome of planet.cartography.biomes) values.push(["biome-kind", biome.kind]);
        for (const rock of planet.geology.rocks) values.push(["rock-class", rock.class]);
        for (const mineral of planet.geology.minerals) {
          values.push(["crystal-system", mineral.crystalSystem]);
          values.push(["luster", mineral.luster]);
        }
        for (const settlement of planet.cartography.settlements) {
          values.push(["settlement-role", settlement.role]);
          values.push(["urban-plan", settlement.urbanPlan]);
          for (const building of settlement.buildings) {
            values.push(["building-role", building.role]);
            values.push(["building-shape", building.shape]);
          }
        }
      }
    }
    for (const [kind, value] of values) {
      expect(getConcept(conceptForValue(kind as never, value)), `${kind}: ${value}`).not.toBeNull();
    }
  });
});
```

- [ ] **Step 2: Run the tests to verify they fail**

Run: `npm test -- src/wiki/__tests__/concepts.test.ts`

Expected: FAIL because `src/wiki/concepts.ts` does not exist.

- [ ] **Step 3: Implement `src/wiki/concepts.ts`**

Build the registry as explicit arrays per kind. Keep a `Map<string, ConceptDefinition>` keyed by `${kind}:${slug}`. Implement fallback registration inside `conceptForValue`. `conceptLinksForValue` returns `{ title, path: encodePath(id) }`. Atmosphere gas entries set `title` to the readable gas name while the slug derives from the symbol, e.g. `H₂` → slug `molecular-hydrogen` and title `Molecular Hydrogen`; keep a `GAS_TITLES` map for this.

- [ ] **Step 4: Run the tests to verify they pass**

Run: `npm test -- src/wiki/__tests__/concepts.test.ts`

Expected: PASS. If the coverage test fails, add the missing value to the registry; do not weaken the assertion.

- [ ] **Step 5: Commit**

```bash
git add src/wiki/concepts.ts src/wiki/__tests__/concepts.test.ts
git commit -m "feat: add global concept article registry"
```

---

### Task 4: Derived Clusters, Regions, and Industries

**Files:**
- Create: `src/wiki/derive.ts`
- Test: `src/wiki/__tests__/derive.test.ts`

**Interfaces:**
- Consumes: `GalaxyDetail`, `StarSystem`, `Planet`, `SolidPlanet`, `Mineral`, `Settlement` from `src/types.ts`; `slugify` from `src/wiki/ids.ts`.
- Produces:
  - `export interface DerivedRegion { slug: string; name: string; systemIds: number[]; cultureIds: number[] }`
  - `export type IndustryType = "Extraction" | "Refining" | "Agriculture" | "Manufacturing" | "Research" | "Trade" | "Mining" | "Terraforming"`
  - `export interface SettlementRef { systemId: number; planetId: number; settlementId: number; title: string }`
  - `export interface DerivedIndustry { slug: string; name: string; type: IndustryType; cultureIds: number[]; settlements: SettlementRef[]; mineralNames: string[]; speciesNames: string[]; systemIds: number[] }`
  - `export function deriveRegions(galaxy: GalaxyDetail): DerivedRegion[]`
  - `export function deriveIndustries(galaxy: GalaxyDetail): DerivedIndustry[]`

**Region rules:** Group systems by `system.region`. Slug each name. If two raw names produce the same slug, append `-2`, `-3`, and so on in system order. Empty names use `region-${index}`. `cultureIds` is the deduped list of non-null `system.cultureId` values in the region.

**Industry rules:** Iterate cultures in `galaxy.cultures`. For each controlled system and each solid planet with at least one mineral:
- Top mineral is the mineral with the highest `economicValue`.
- If `culture.ethos.name === "Extractive"`, type is `Extraction`, name is `${mineral.vernacularName} extraction`.
- Otherwise type is `Refining`, name is `${mineral.vernacularName} refining`.
- If the planet has a settlement whose role contains `Mine`, add a separate `Mining` industry named `Deep-core mining`.
- If the planet has a settlement whose role contains `Arcology`, add a separate `Agriculture` industry named `Bio-dome agriculture`.
Record every contributing settlement as `{ systemId, planetId, settlementId, title: settlement.name }`. Add the planet's ecology species names when a biosphere exists. Deduplicate by slug across the galaxy, unioning culture IDs, settlement refs, mineral names, species names, and system IDs. Do not use bare settlement IDs in paths: settlement IDs are only unique within one planet.

- [ ] **Step 1: Write the failing tests**

Create `src/wiki/__tests__/derive.test.ts`:

```ts
import { describe, expect, it } from "vitest";
import { generateGalaxyDetail } from "../../galaxy/generateGalaxy";
import { getUniverseSector } from "../../universe/sectors";
import { deriveIndustries, deriveRegions } from "../derive";

const galaxy = generateGalaxyDetail(getUniverseSector(0, 0, 42077).galaxies[0]);

describe("derived entities", () => {
  it("groups systems into regions with unique slugs", () => {
    const regions = deriveRegions(galaxy);
    expect(regions.length).toBeGreaterThan(0);
    expect(new Set(regions.map((r) => r.slug)).size).toBe(regions.length);
    expect(regions.every((r) => r.systemIds.length > 0)).toBe(true);
    expect(regions.flatMap((r) => r.systemIds).length).toBe(galaxy.systems.length);
  });

  it("suffixes colliding region slugs", () => {
    const fake = {
      ...galaxy,
      systems: [
        { ...galaxy.systems[0], region: "Orion Spur" },
        { ...galaxy.systems[1], region: "orion   spur" },
        { ...galaxy.systems[2], region: "" },
      ],
    };
    const regions = deriveRegions(fake);
    expect(regions.map((r) => r.slug)).toEqual(["orion-spur", "orion-spur-2", "region-2"]);
  });

  it("derives stable industries with unique slugs", () => {
    const first = deriveIndustries(galaxy);
    const second = deriveIndustries(galaxy);
    expect(first.length).toBeGreaterThan(0);
    expect(first).toEqual(second);
    expect(new Set(first.map((i) => i.slug)).size).toBe(first.length);
    expect(first.every((i) => i.cultureIds.length > 0)).toBe(true);
    expect(first.some((i) => i.mineralNames.length > 0)).toBe(true);
    expect(first.every((i) => i.settlements.every((s) => s.systemId >= 0 && s.planetId >= 0))).toBe(true);
  });
});
```

- [ ] **Step 2: Run the tests to verify they fail**

Run: `npm test -- src/wiki/__tests__/derive.test.ts`

Expected: FAIL because `src/wiki/derive.ts` does not exist.

- [ ] **Step 3: Implement `src/wiki/derive.ts`**

Use `Map` for slug dedupe and accumulation. Do not mutate galaxy data. Keep ordering deterministic: cultures in array order, systems in array order, planets in array order, settlements in array order.

- [ ] **Step 4: Run the tests to verify they pass**

Run: `npm test -- src/wiki/__tests__/derive.test.ts`

Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add src/wiki/derive.ts src/wiki/__tests__/derive.test.ts
git commit -m "feat: derive region and industry wiki entities"
```

---

### Task 5: Entity Resolver and Cache Boundaries

**Files:**
- Create: `src/wiki/resolve.ts`
- Test: `src/wiki/__tests__/resolve.test.ts`

**Interfaces:**
- Consumes: `WikiEntityId`, `GalaxyId` from `src/wiki/ids.ts`; `getUniverseSector`; `generateGalaxyDetail`; `deriveRegions`, `deriveIndustries`; types from `src/types.ts`.
- Produces:
  - `import type { UniverseSector, GalaxyMeta, GalaxyDetail, StarCluster, StarSystem, Star, Planet, Moon, CartographyBiome, Settlement, Building, Geology, Rock, Mineral, Producer, Prey, Predator, Race, Culture } from "../types";`
  - `import type { AlienLanguage } from "../xenology/AlienLanguage";`
  - `import type { DerivedRegion, DerivedIndustry } from "./derive";`
  - `export type EntityPayload = UniverseSector | GalaxyMeta | GalaxyDetail | StarCluster | StarSystem | Star | Planet | Moon | CartographyBiome | Settlement | Building | Geology | Rock | Mineral | Producer | Prey | Predator | Race | Culture | AlienLanguage | DerivedRegion | DerivedIndustry;`
  - `export interface ResolvedEntity { id: WikiEntityId; title: string; galaxy: GalaxyDetail | null; payload: EntityPayload; parent: WikiEntityId | null }`
  - `export function resolveEntity(id: WikiEntityId): ResolvedEntity | null`
  - `export function clearWikiCaches(): void`

**Resolution rules:**
- Galaxy ID: `getUniverseSector(sx, sy, universeSeed).galaxies[index]`, then `generateGalaxyDetail(meta)`.
- Sector ID: `getUniverseSector(sx, sy, universeSeed)`.
- Inner entity: resolve the galaxy first, then find by ID. For planets, moons, biomes, settlements, and buildings use `find(x => x.id === id)`, not array position.
- Rocks and minerals use array index.
- Species use `id.speciesKind` then array index.
- Region and industry use `deriveRegions`/`deriveIndustries` and find by slug.
- Galaxy payload is `GalaxyMeta`, not `GalaxyDetail`; the generated detail is exposed through `ResolvedEntity.galaxy`.
- Parent IDs: galaxy parent is sector; system parent is galaxy; planet parent is system; moon/biome/settlement/geology parent is planet; building parent is settlement; rock/mineral parent is geology; species parent is planet; race/culture/language/industry/cluster/region parent is galaxy; language payload is `culture.language`.
- Titles: entity names; cluster `Cluster ${index + 1}`; geology `Geology of ${planet.name}`; species entry `name`; language `language.name`; industry `industry.name`; region `region.name`.
- Belt planets resolve as `planet` entities. They have no moons, atmosphere, geology, or cartography; inner resolutions return `null` rather than throwing.
- Invalid IDs return `null`.
- `clearWikiCaches` calls `clearSectorCache`, `clearGalaxyCache`, and `clearRenderCaches`.

- [ ] **Step 1: Write the failing tests**

Create `src/wiki/__tests__/resolve.test.ts`:

```ts
import { describe, expect, it } from "vitest";
import { parsePath } from "../ids";
import { clearWikiCaches, resolveEntity } from "../resolve";

function resolve(path: string) {
  const id = parsePath(path);
  if (!id || "slug" in id) throw new Error("not an entity path");
  return resolveEntity(id);
}

describe("resolveEntity", () => {
  it("resolves a deep planet link in an unvisited galaxy", () => {
    clearWikiCaches();
    const planet = resolve("42077/g/0/0/0/sys/0/pl/0");
    expect(planet?.id.kind).toBe("planet");
    expect(planet?.title.length).toBeGreaterThan(0);
    expect(planet?.galaxy?.systems.length).toBe(220);
    expect(planet?.parent?.kind).toBe("system");
  });

  it("keeps the path universe seed authoritative", () => {
    const oldUniverse = resolve("42077/g/0/0/0");
    const otherUniverse = resolve("9134/g/0/0/0");
    expect(oldUniverse?.title).not.toBe(otherUniverse?.title);
    expect(oldUniverse?.galaxy?.meta.seed).not.toBe(otherUniverse?.galaxy?.meta.seed);
  });

  it("resolves every entity family", () => {
    const paths = [
      "42077/sector/0/0",
      "42077/g/0/0/0",
      "42077/g/0/0/0/cluster/0",
      "42077/g/0/0/0/region/cradle-sector",
      "42077/g/0/0/0/sys/0",
      "42077/g/0/0/0/sys/0/star/0",
      "42077/g/0/0/0/sys/0/pl/0",
      "42077/g/0/0/0/sys/0/pl/0/moon/0",
      "42077/g/0/0/0/sys/0/pl/0/biome/0",
      "42077/g/0/0/0/sys/0/pl/0/set/0",
      "42077/g/0/0/0/sys/0/pl/0/set/0/bld/0",
      "42077/g/0/0/0/sys/0/pl/0/geo",
      "42077/g/0/0/0/sys/0/pl/0/geo/rock/0",
      "42077/g/0/0/0/sys/0/pl/0/geo/min/0",
      "42077/g/0/0/0/sys/0/pl/0/sp/producer/0",
      "42077/g/0/0/0/race/0",
      "42077/g/0/0/0/culture/0",
      "42077/g/0/0/0/lang/0",
    ];
    for (const path of paths) expect(resolve(path), path).not.toBeNull();
  });

  it("returns null for missing IDs", () => {
    expect(resolve("42077/g/0/0/99")).toBeNull();
    expect(resolve("42077/g/0/0/0/sys/99999")).toBeNull();
  });

  it("is deterministic", () => {
    expect(resolve("42077/g/0/0/0/sys/0/pl/0")).toEqual(resolve("42077/g/0/0/0/sys/0/pl/0"));
  });

  it("rejects inner entities of a belt planet", () => {
    expect(resolve("42077/g/0/0/0/sys/12/pl/3")).not.toBeNull();
    expect(resolve("42077/g/0/0/0/sys/12/pl/3/geo/min/0")).toBeNull();
  });
});
```

The fixed seed produces `system 0` = `Zhaashaeshoush`, `planet 0` = `Xaezve`, and region slug `cradle-sector`. If the generator is ever changed, derive the slug with `deriveRegions` in the test setup instead of hard-coding it.

- [ ] **Step 2: Run the tests to verify they fail**

Run: `npm test -- src/wiki/__tests__/resolve.test.ts`

Expected: FAIL because `src/wiki/resolve.ts` does not exist.

- [ ] **Step 3: Implement `src/wiki/resolve.ts`**

Use helper functions `resolveGalaxy(id: GalaxyId)` and `findById`. Avoid changing generator files. For region/industry, derive once per galaxy and pass the arrays through a small `Map<number, DerivedRegion[]>` / `Map<number, DerivedIndustry[]>` cache keyed by galaxy meta seed.

- [ ] **Step 4: Run the tests to verify they pass**

Run: `npm test -- src/wiki/__tests__/resolve.test.ts`

Expected: PASS. Deep-link and seed-authority tests must both pass.

- [ ] **Step 5: Commit**

```bash
git add src/wiki/resolve.ts src/wiki/__tests__/resolve.test.ts
git commit -m "feat: resolve wiki entities from canonical IDs"
```

---

### Task 6: Article Types and Prose Engine

**Files:**
- Create: `src/wiki/content/types.ts`
- Create: `src/wiki/content/prose.ts`
- Create: `src/wiki/category-links.ts`
- Test: `src/wiki/__tests__/prose.test.ts`

**Interfaces:**
- Consumes: `FigureSpec` from `src/wiki/figures/specs.ts` created in Task 7. For this task, define `FigureSpec` in `src/wiki/content/types.ts` as a re-export placeholder; Task 7 moves the implementation to `figures/specs.ts` and updates imports. To avoid the circular dependency, define `FigureSpec` in `content/types.ts` and have Task 7 import it from there.
- Produces:
  - `export interface FigureSpec { entityPath: string; kind: "galaxy" | "cluster" | "system" | "planet-map" | "planet-globe" | "biome" | "settlement" | "geology" | "mineral" | "species" | "language"; width: number; height: number; alt: string; caption: string }`
  - `export interface ArticleLink { title: string; path: string }`
  - `export interface InfoboxRow { label: string; value: string; link?: ArticleLink }`
  - `export interface ArticleSection { id: string; heading: string; paragraphs: string[]; links: ArticleLink[]; figures: FigureSpec[] }`
  - `export interface Article { title: string; subtitle: string; lead: string[]; infobox: InfoboxRow[]; sections: ArticleSection[]; figures: FigureSpec[]; seeAlso: ArticleLink[]; categories: ArticleLink[]; references: string[] }`
  - `export interface Prose { pick<T>(values: readonly T[], salt: number): T; fill(template: string, facts: Record<string, string | number>, salt: number): string }`
  - `export function createProse(seed: number): Prose`
  - `export function sentenceBank(prose: Prose, templates: readonly string[], facts: Record<string, string | number>, salt: number, count?: number): string[]`
  - `export function categoriesForEntity(entity: ResolvedEntity): ArticleLink[]` — returns at most 4 category links. Galaxy-scope path shape: `{universeSeed}/category/g/{sx}/{sy}/{index}/{categoryId}`. Gazetteer shape: `{universeSeed}/category/gazetteer/{categoryId}`. Use the category ids defined in Task 14; return `[]` for entities without a mapped category.

`createProse(seed)` uses `pick(values, seed, salt)` from `src/lib/prng.ts`. `fill` replaces `{key}` tokens and throws `Error("Missing fact: key")` when a token has no fact. `sentenceBank` selects distinct templates without replacement, up to `count` (default 3), and returns filled strings.

- [ ] **Step 1: Write the failing tests**

Create `src/wiki/__tests__/prose.test.ts`:

```ts
import { describe, expect, it } from "vitest";
import { createProse, sentenceBank } from "../content/prose";

describe("prose", () => {
  it("is deterministic for a seed", () => {
    const a = createProse(42077);
    const b = createProse(42077);
    expect(a.pick(["a", "b", "c"], 1)).toBe(b.pick(["a", "b", "c"], 1));
  });

  it("fills facts", () => {
    const prose = createProse(42077);
    expect(prose.fill("{name} orbits {star}.", { name: "Vela", star: "Zel" }, 2)).toBe("Vela orbits Zel.");
  });

  it("throws on missing facts", () => {
    const prose = createProse(42077);
    expect(() => prose.fill("{missing}", {}, 3)).toThrow("Missing fact: missing");
  });

  it("returns distinct filled sentences", () => {
    const prose = createProse(42077);
    const out = sentenceBank(prose, ["A {name}", "B {name}", "C {name}", "D {name}"], { name: "X" }, 4, 3);
    expect(out).toHaveLength(3);
    expect(new Set(out).size).toBe(3);
    expect(out.every((s) => !s.includes("{"))).toBe(true);
  });

  it("varies across seeds", () => {
    const templates = ["A", "B", "C", "D", "E", "F", "G", "H"];
    const first = createProse(1).pick(templates, 9);
    const second = createProse(2).pick(templates, 9);
    expect(first).not.toBe(second);
  });
});
```

- [ ] **Step 2: Run the tests to verify they fail**

Run: `npm test -- src/wiki/__tests__/prose.test.ts`

Expected: FAIL because `src/wiki/content/prose.ts` does not exist.

- [ ] **Step 3: Implement the article types and prose engine**

Create `src/wiki/content/types.ts`, `src/wiki/content/prose.ts`, and `src/wiki/category-links.ts` exactly as above. The category-link helper switches on `entity.id.kind` and returns titles such as `Planets by type` and `Races by body plan`. Use `pickMany` from `src/lib/prng.ts` for distinct selection where available, or a local shuffle by score. Do not use `Math.random()`.

- [ ] **Step 4: Run the tests to verify they pass**

Run: `npm test -- src/wiki/__tests__/prose.test.ts`

Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add src/wiki/content/types.ts src/wiki/content/prose.ts src/wiki/category-links.ts src/wiki/__tests__/prose.test.ts
git commit -m "feat: add article types, deterministic prose, and category links"
```

---

### Task 7: Static Figure Specs and Renderer

**Files:**
- Create: `src/wiki/figures/specs.ts`
- Create: `src/wiki/figures/render.ts`
- Test: `src/wiki/__tests__/figure-specs.test.ts`

**Interfaces:**
- Consumes: `ResolvedEntity` from `src/wiki/resolve.ts`; `FigureSpec` from `src/wiki/content/types.ts`; `ExplorerState` from `src/types.ts`; renderers from `src/render/scales/*`.
- Produces:
  - `export function figureSpecsForEntity(entity: ResolvedEntity): FigureSpec[]`
  - `export function renderFigure(spec: FigureSpec): string | null`
  - `export function figureDataUrlForSvg(svg: string): string`
  - `export function buildFigureState(entity: ResolvedEntity): ExplorerState | null`

Figure sizes: lead figures `720×405`; secondary figures `640×360`; SVG figures `640×360`. Every spec has a non-empty `alt` and `caption`.

Spec rules:
- Galaxy: one `galaxy` figure.
- Cluster: one `cluster` figure, rendered through the galaxy renderer zoomed to the cluster.
- System: one `system` figure.
- Planet (solid): one `planet-map` and one `planet-globe` figure.
- Planet (belt): no figure. Return `[]`; belts have no map or globe texture.
- Biome: one `biome` figure.
- Moon: no figure in this pass. Return `[]`.
- Settlement: one `settlement` figure.
- Geology: one `geology` SVG figure.
- Mineral: one `mineral` SVG figure.
- Species: one `species` SVG figure.
- Language: one `language` SVG figure.
- Sector/star/race/culture/region/industry: no figure in this pass; return `[]`. Concept articles own their visuals separately.

`buildFigureState` sets:
- `masterSeed` from `entity.id.universeSeed` or galaxy meta seed fallback.
- `scale` to the matching renderer scale.
- `galaxy` to `entity.galaxy`.
- selected IDs from the entity ID.
- `camera` and `targetCamera` to `{ x: 0, y: 0, zoom: fitZoom }`.
- `planetRenderMode` to `"map"` or `"globe"` based on spec kind.
- `animating: false`, `simTime: 0`, empty hover targets, zero mouse position.
- `activeTab: "overview"`.

`renderFigure` creates a canvas at `width * 2` by `height * 2`, scales the context by `2`, and calls the matching renderer. Return `canvas.toDataURL("image/png")`. For SVG kinds, return `figureDataUrlForSvg(...)` with a generated diagram. Return `null` when no canvas context or no state. **Cluster kind uses `renderGalaxyScale`** with a camera centered on the cluster and a zoom that fits its radius; there is no separate cluster renderer.

- [ ] **Step 1: Write the failing tests**

Create `src/wiki/__tests__/figure-specs.test.ts`:

```ts
import { describe, expect, it } from "vitest";
import { parsePath } from "../ids";
import { resolveEntity } from "../resolve";
import { figureDataUrlForSvg, figureSpecsForEntity } from "../figures/specs";

function entity(path: string) {
  const id = parsePath(path);
  if (!id || "slug" in id) throw new Error("not entity");
  const resolved = resolveEntity(id);
  if (!resolved) throw new Error("not resolved");
  return resolved;
}

describe("figure specs", () => {
  it("gives a galaxy a figure", () => {
    const specs = figureSpecsForEntity(entity("42077/g/0/0/0"));
    expect(specs).toHaveLength(1);
    expect(specs[0].kind).toBe("galaxy");
    expect(specs[0].alt.length).toBeGreaterThan(0);
    expect(specs[0].caption.length).toBeGreaterThan(0);
  });

  it("gives a planet map and globe", () => {
    const specs = figureSpecsForEntity(entity("42077/g/0/0/0/sys/0/pl/0"));
    expect(specs.map((s) => s.kind)).toEqual(["planet-map", "planet-globe"]);
  });

  it("gives a belt no planetary figure", () => {
    expect(figureSpecsForEntity(entity("42077/g/0/0/0/sys/12/pl/3"))).toEqual([]);
  });

  it("is deterministic", () => {
    expect(figureSpecsForEntity(entity("42077/g/0/0/0"))).toEqual(figureSpecsForEntity(entity("42077/g/0/0/0")));
  });

  it("wraps SVG in a data URL", () => {
    expect(figureDataUrlForSvg("<svg />")).toBe("data:image/svg+xml;charset=utf-8,%3Csvg%20%2F%3E");
  });
});
```

- [ ] **Step 2: Run the tests to verify they fail**

Run: `npm test -- src/wiki/__tests__/figure-specs.test.ts`

Expected: FAIL because `src/wiki/figures/specs.ts` does not exist.

- [ ] **Step 3: Implement `src/wiki/figures/specs.ts` and `src/wiki/figures/render.ts`**

For SVG figures, draw simple deterministic diagrams:
- Geology: horizontal strata bands with labels from `planet.geology.rocks`.
- Mineral: hexagon/crystal outline with formula and Mohs value.
- Species: three stacked trophic boxes with names.
- Language: consonant/vowel inventory and word-order box.

Use `entity` data only. No random values. Escape `<`, `>`, `&`, and quotes in SVG text.

- [ ] **Step 4: Run the tests to verify they pass**

Run: `npm test -- src/wiki/__tests__/figure-specs.test.ts`

Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add src/wiki/figures/specs.ts src/wiki/figures/render.ts src/wiki/__tests__/figure-specs.test.ts
git commit -m "feat: add static figure specs and offscreen renderer"
```

---

### Task 8: Cosmic Article Builders

**Files:**
- Create: `src/wiki/content/cosmic.ts`
- Test: `src/wiki/__tests__/cosmic-articles.test.ts`

**Interfaces:**
- Consumes: `ResolvedEntity`; `Article` from `content/types.ts`; `createProse`, `sentenceBank`; `categoriesForEntity`; `figureSpecsForEntity`; `conceptLinksForValue`; `encodePath`.
- Produces:
  - `export function buildSectorArticle(entity: ResolvedEntity): Article`
  - `export function buildGalaxyArticle(entity: ResolvedEntity): Article`
  - `export function buildClusterArticle(entity: ResolvedEntity): Article`
  - `export function buildRegionArticle(entity: ResolvedEntity): Article`
  - `export function buildSystemArticle(entity: ResolvedEntity): Article`
  - `export function buildStarArticle(entity: ResolvedEntity): Article`

Each builder throws `Error("Expected <kind> entity")` if given the wrong kind. Each returns a populated `Article`.

Required sections:
- Sector: `Overview`, `Galaxies`, `Location`.
- Galaxy: `Overview`, `Structure`, `Star Systems`, `Inhabitants`, `Clusters`, `Regions`.
- Cluster: `Overview`, `Members`, `Location`.
- Region: `Overview`, `Systems`, `Inhabitants`, `Industries`.
- System: `Overview`, `Stars`, `Planets`, `Habitability`, `Inhabitants`.
- Star: `Overview`, `System`, `Planets`.

Infobox rows must include type-specific facts and a concept link where applicable. Galaxy infobox includes morphology linked to `concept/morphology/{slug}`. Star infobox includes spectral class linked to `concept/spectral-class/{slug}`. Cluster infobox links its type to `concept/cluster-type/{slug}`.

- [ ] **Step 1: Write the failing tests**

Create `src/wiki/__tests__/cosmic-articles.test.ts`:

```ts
import { describe, expect, it } from "vitest";
import { deriveRegions } from "../derive";
import { parsePath } from "../ids";
import { resolveEntity } from "../resolve";
import {
  buildClusterArticle,
  buildGalaxyArticle,
  buildRegionArticle,
  buildSectorArticle,
  buildStarArticle,
  buildSystemArticle,
} from "../content/cosmic";

function entity(path: string) {
  const id = parsePath(path);
  if (!id || "slug" in id) throw new Error("not entity");
  const resolved = resolveEntity(id);
  if (!resolved) throw new Error("not resolved");
  return resolved;
}

const cases = [
  ["42077/sector/0/0", buildSectorArticle],
  ["42077/g/0/0/0", buildGalaxyArticle],
  ["42077/g/0/0/0/cluster/0", buildClusterArticle],
  ["42077/g/0/0/0/sys/12", buildSystemArticle],
  ["42077/g/0/0/0/sys/12/star/0", buildStarArticle],
] as const;

describe("cosmic articles", () => {
  it.each(cases)("builds %s", (path, builder) => {
    const article = builder(entity(path));
    expect(article.title.length).toBeGreaterThan(0);
    expect(article.lead.length).toBeGreaterThan(0);
    expect(article.sections.length).toBeGreaterThan(0);
    expect(article.infobox.length).toBeGreaterThan(0);
    expect(article.references.length).toBeGreaterThan(0);
  });

  it("links galaxy morphology to a concept", () => {
    const article = buildGalaxyArticle(entity("42077/g/0/0/0"));
    const row = article.infobox.find((r) => r.label === "Morphology");
    expect(row?.link?.path.startsWith("concept/morphology/")).toBe(true);
  });

  it("builds a region article from a real region slug", () => {
    const galaxy = entity("42077/g/0/0/0");
    const regions = deriveRegions(galaxy.payload as import("../../types").GalaxyDetail);
    const article = buildRegionArticle(entity(`42077/g/0/0/0/region/${regions[0].slug}`));
    expect(article.sections.some((s) => s.heading === "Systems")).toBe(true);
    expect(article.categories.length).toBeGreaterThan(0);
  });
});
```

- [ ] **Step 2: Run the tests to verify they fail**

Run: `npm test -- src/wiki/__tests__/cosmic-articles.test.ts`

Expected: FAIL because `src/wiki/content/cosmic.ts` does not exist.

- [ ] **Step 3: Implement `src/wiki/content/cosmic.ts`**

Use `createProse` seeded from `hashSeed(entity.id.universeSeed, ...)` plus the entity index. Build link lists with `encodePath`. Set `article.categories = categoriesForEntity(entity)`. Include 2–4 references from a fixed bank per entity type. Include `figureSpecsForEntity(entity)` in `article.figures` and in relevant sections.

- [ ] **Step 4: Run the tests to verify they pass**

Run: `npm test -- src/wiki/__tests__/cosmic-articles.test.ts`

Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add src/wiki/content/cosmic.ts src/wiki/__tests__/cosmic-articles.test.ts
git commit -m "feat: build cosmic entity articles"
```

---

### Task 9: World Article Builders

**Files:**
- Create: `src/wiki/content/worlds.ts`
- Test: `src/wiki/__tests__/world-articles.test.ts`

**Interfaces:**
- Consumes: same as Task 8.
- Produces:
  - `export function buildPlanetArticle(entity: ResolvedEntity): Article`
  - `export function buildMoonArticle(entity: ResolvedEntity): Article`
  - `export function buildBiomeArticle(entity: ResolvedEntity): Article`
  - `export function buildGeologyArticle(entity: ResolvedEntity): Article`
  - `export function buildRockArticle(entity: ResolvedEntity): Article`
  - `export function buildMineralArticle(entity: ResolvedEntity): Article`

Required sections:
- Planet (solid): `Overview`, `Physical Characteristics`, `Atmosphere`, `Orbit and Moons`, `Geology`, `Biosphere` or `Abiotic Conditions`, `Settlements`.
- Planet (belt): `Overview`, `Orbit`, `System`. No atmosphere, geology, biosphere, or settlements sections.
- Moon: `Overview`, `Orbit`, `Parent Planet`.
- Biome: `Overview`, `Geography`, `Ecology`, `Settlements and Resources`.
- Geology: `Overview`, `Crust and Tectonics`, `Rock Formations`, `Minerals`.
- Rock: `Overview`, `Composition`, `Occurrence`.
- Mineral: `Overview`, `Properties`, `Occurrence`, `Economic Use`.

Planet builder must use `Abiotic Conditions` instead of `Biosphere` when `hasBiosphere` is false. It must link planet type, atmosphere gases, biome kinds (through `biomeKindLabel`), rock classes, crystal systems, and lusters to concept articles. A belt planet skips all solid-planet sections and figures.

- [ ] **Step 1: Write the failing tests**

Create `src/wiki/__tests__/world-articles.test.ts`:

```ts
import { describe, expect, it } from "vitest";
import { parsePath } from "../ids";
import { resolveEntity } from "../resolve";
import {
  buildBiomeArticle,
  buildGeologyArticle,
  buildMineralArticle,
  buildMoonArticle,
  buildPlanetArticle,
  buildRockArticle,
} from "../content/worlds";

function entity(path: string) {
  const id = parsePath(path);
  if (!id || "slug" in id) throw new Error("not entity");
  const resolved = resolveEntity(id);
  if (!resolved) throw new Error("not resolved");
  return resolved;
}

describe("world articles", () => {
  it.each([
    ["42077/g/0/0/0/sys/0/pl/0", buildPlanetArticle],
    ["42077/g/0/0/0/sys/0/pl/0/moon/0", buildMoonArticle],
    ["42077/g/0/0/0/sys/0/pl/0/biome/0", buildBiomeArticle],
    ["42077/g/0/0/0/sys/0/pl/0/geo", buildGeologyArticle],
    ["42077/g/0/0/0/sys/0/pl/0/geo/rock/0", buildRockArticle],
    ["42077/g/0/0/0/sys/0/pl/0/geo/min/0", buildMineralArticle],
  ] as const)("builds %s", (path, builder) => {
    const article = builder(entity(path));
    expect(article.title.length).toBeGreaterThan(0);
    expect(article.lead.length).toBeGreaterThan(0);
    expect(article.sections.length).toBeGreaterThan(0);
    expect(article.categories.length).toBeGreaterThan(0);
  });

  it("links planet type and gases to concepts", () => {
    const article = buildPlanetArticle(entity("42077/g/0/0/0/sys/0/pl/0"));
    const paths = article.infobox.flatMap((r) => (r.link ? [r.link.path] : []));
    expect(paths.some((p) => p.startsWith("concept/planet-type/"))).toBe(true);
    expect(paths.some((p) => p.startsWith("concept/atmosphere-gas/"))).toBe(true);
  });

  it("handles an abiotic planet", () => {
    const article = buildPlanetArticle(entity("42077/g/0/0/0/sys/0/pl/0"));
    expect(article.sections.some((s) => s.heading === "Abiotic Conditions")).toBe(true);
  });

  it("builds a belt planet without solid-world sections", () => {
    const article = buildPlanetArticle(entity("42077/g/0/0/0/sys/12/pl/3"));
    expect(article.sections.some((s) => s.heading === "Geology")).toBe(false);
    expect(article.figures).toEqual([]);
  });
});
```

- [ ] **Step 2: Run the tests to verify they fail**

Run: `npm test -- src/wiki/__tests__/world-articles.test.ts`

Expected: FAIL because `src/wiki/content/worlds.ts` does not exist.

- [ ] **Step 3: Implement `src/wiki/content/worlds.ts`**

Guard each builder by `entity.id.kind`. Use data from `entity.payload`; narrow with `as` only after the guard. Include figures from `figureSpecsForEntity`. Build references from a fixed bank. Link to parent planet/system and related geology.

- [ ] **Step 4: Run the tests to verify they pass**

Run: `npm test -- src/wiki/__tests__/world-articles.test.ts`

Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add src/wiki/content/worlds.ts src/wiki/__tests__/world-articles.test.ts
git commit -m "feat: build world and geology articles"
```

---

### Task 10: Life, Civilization, and Industry Article Builders

**Files:**
- Create: `src/wiki/content/civilizations.ts`
- Test: `src/wiki/__tests__/civilization-articles.test.ts`

**Interfaces:**
- Consumes: same as Task 8.
- Produces:
  - `export function buildRaceArticle(entity: ResolvedEntity): Article`
  - `export function buildCultureArticle(entity: ResolvedEntity): Article`
  - `export function buildLanguageArticle(entity: ResolvedEntity): Article`
  - `export function buildSpeciesArticle(entity: ResolvedEntity): Article`
  - `export function buildSettlementArticle(entity: ResolvedEntity): Article`
  - `export function buildBuildingArticle(entity: ResolvedEntity): Article`
  - `export function buildIndustryArticle(entity: ResolvedEntity): Article`

Required sections:
- Race: `Overview`, `Physiology`, `Homeworld`, `Cultures`, `Language`.
- Culture: `Overview`, `Government and Ethos`, `Territory`, `Language`, `Industry`.
- Language: `Overview`, `Phonology`, `Grammar`, `Lexicon`, `Dialects`.
- Species: `Overview`, `Ecology`, `Trophic Role`, `Interaction with Civilization`.
- Settlement: `Overview`, `Geography`, `Districts and Buildings`, `Economy`.
- Building: `Overview`, `Function`, `District`.
- Industry: `Overview`, `Operation`, `Resources`, `Worlds and Settlements`.

Link physiology traits, government, ethos, language features, roles, urban plans, building shapes, and industry types to concept articles.

- [ ] **Step 1: Write the failing tests**

Create `src/wiki/__tests__/civilization-articles.test.ts`:

```ts
import { describe, expect, it } from "vitest";
import { deriveIndustries } from "../derive";
import { parsePath } from "../ids";
import { resolveEntity } from "../resolve";
import {
  buildBuildingArticle,
  buildCultureArticle,
  buildIndustryArticle,
  buildLanguageArticle,
  buildRaceArticle,
  buildSettlementArticle,
  buildSpeciesArticle,
} from "../content/civilizations";

function entity(path: string) {
  const id = parsePath(path);
  if (!id || "slug" in id) throw new Error("not entity");
  const resolved = resolveEntity(id);
  if (!resolved) throw new Error("not resolved");
  return resolved;
}

describe("civilization articles", () => {
  it.each([
    ["42077/g/0/0/0/race/0", buildRaceArticle],
    ["42077/g/0/0/0/culture/0", buildCultureArticle],
    ["42077/g/0/0/0/lang/0", buildLanguageArticle],
    ["42077/g/0/0/0/sys/0/pl/2/sp/predator/0", buildSpeciesArticle],
    ["42077/g/0/0/0/sys/0/pl/0/set/0", buildSettlementArticle],
    ["42077/g/0/0/0/sys/0/pl/0/set/0/bld/0", buildBuildingArticle],
  ] as const)("builds %s", (path, builder) => {
    const article = builder(entity(path));
    expect(article.title.length).toBeGreaterThan(0);
    expect(article.lead.length).toBeGreaterThan(0);
    expect(article.sections.length).toBeGreaterThan(0);
  });

  it("links race physiology to concepts", () => {
    const article = buildRaceArticle(entity("42077/g/0/0/0/race/0"));
    const paths = article.infobox.flatMap((r) => (r.link ? [r.link.path] : []));
    expect(paths.some((p) => p.startsWith("concept/body-plan/"))).toBe(true);
    expect(paths.some((p) => p.startsWith("concept/respiration/"))).toBe(true);
  });

  it("builds at least one industry article", () => {
    const galaxy = entity("42077/g/0/0/0");
    const industries = deriveIndustries(galaxy.payload as import("../../types").GalaxyDetail);
    expect(industries.length).toBeGreaterThan(0);
    const article = buildIndustryArticle(entity(`42077/g/0/0/0/industry/${industries[0].slug}`));
    expect(article.sections.some((s) => s.heading === "Resources")).toBe(true);
    expect(article.categories.length).toBeGreaterThan(0);
  });
});
```

Use `deriveIndustries(galaxy.payload as GalaxyDetail)` in the test to get the first slug. The galaxy payload has no industry field.

- [ ] **Step 2: Run the tests to verify they fail**

Run: `npm test -- src/wiki/__tests__/civilization-articles.test.ts`

Expected: FAIL because `src/wiki/content/civilizations.ts` does not exist.

- [ ] **Step 3: Implement `src/wiki/content/civilizations.ts`**

Guard each builder by `entity.id.kind`. Use data from `entity.payload`. For species, the payload is one of `Producer`, `Prey`, or `Predator`; narrow with `"style" in payload`, `"defense" in payload`, or `"role" in payload`. For language, payload is the `AlienLanguage` instance. For industry, payload is `DerivedIndustry`; build settlement links from `industry.settlements` with `encodePath({ kind: "settlement", universeSeed, sx, sy, galaxyIndex, systemId, planetId, settlementId })`, never from a bare settlement id.

- [ ] **Step 4: Run the tests to verify they pass**

Run: `npm test -- src/wiki/__tests__/civilization-articles.test.ts`

Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add src/wiki/content/civilizations.ts src/wiki/__tests__/civilization-articles.test.ts
git commit -m "feat: build civilization, language, and industry articles"
```

---

### Task 11: Concept Articles and Article Dispatch

**Files:**
- Create: `src/wiki/content/concepts.ts`
- Create: `src/wiki/content/index.ts`
- Test: `src/wiki/__tests__/concept-articles.test.ts`

**Interfaces:**
- Consumes: `ConceptDefinition`, `CONCEPTS`, `getConcept`; `ResolvedEntity`; `createProse`; `Article`.
- Produces:
  - `export function buildConceptArticle(concept: ConceptDefinition, universeSeed: number): Article`
  - `export function buildArticle(entity: ResolvedEntity): Article`

`buildArticle` dispatches on `entity.id.kind` to the cosmic, world, or civilization builder. It throws `Error("No article builder for <kind>")` for unknown kinds.

`buildConceptArticle` sections: `Overview`, `Occurrence`, `Related Concepts`, `See also`. Occurrences are sampled across a bounded 5×5 sector neighborhood and capped at 20 links. Morphology concepts scan galaxy metadata directly; other concept kinds sample up to 12 galaxies, taking at most four matches per galaxy. Include sector coordinates in morphology link titles and use a scope-accurate paragraph.

- [ ] **Step 1: Write the failing tests**

Create `src/wiki/__tests__/concept-articles.test.ts`:

```ts
import { describe, expect, it } from "vitest";
import { generateGalaxyDetail } from "../../galaxy/generateGalaxy";
import { getUniverseSector } from "../../universe/sectors";
import { conceptForValue, getConcept } from "../concepts";
import { buildArticle, buildConceptArticle } from "../content";
import { parsePath } from "../ids";
import { resolveEntity } from "../resolve";

describe("buildArticle", () => {
  it("dispatches planet articles", () => {
    const id = parsePath("42077/g/0/0/0/sys/0/pl/0");
    if (!id || "slug" in id) throw new Error("not entity");
    const resolved = resolveEntity(id);
    if (!resolved) throw new Error("not resolved");
    expect(buildArticle(resolved).sections.some((s) => s.heading === "Atmosphere")).toBe(true);
  });

  it("builds concept articles with occurrences", () => {
    const galaxy = generateGalaxyDetail(getUniverseSector(0, 0, 42077).galaxies[0]);
    const planet = galaxy.systems.flatMap((s) => s.planets).find((p) => !p.isBelt);
    if (!planet || planet.isBelt) throw new Error("no planet");
    const concept = getConcept(conceptForValue("planet-type", planet.type));
    if (!concept) throw new Error("no concept");
    const article = buildConceptArticle(concept, 42077);
    expect(article.sections.some((s) => s.heading === "Occurrence")).toBe(true);
    expect(article.sections.find((s) => s.heading === "Occurrence")!.links.length).toBeGreaterThan(0);
  });
});
```

- [ ] **Step 2: Run the tests to verify they fail**

Run: `npm test -- src/wiki/__tests__/concept-articles.test.ts`

Expected: FAIL because `src/wiki/content/concepts.ts` and `index.ts` do not exist.

- [ ] **Step 3: Implement concept articles and dispatch**

Create `src/wiki/content/concepts.ts` and `src/wiki/content/index.ts`. Use `encodePath` for all links. Keep concept links global (`concept/...`); occurrence links are seed-scoped.

- [ ] **Step 4: Run the tests to verify they pass**

Run: `npm test -- src/wiki/__tests__/concept-articles.test.ts`

Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add src/wiki/content/concepts.ts src/wiki/content/index.ts src/wiki/__tests__/concept-articles.test.ts
git commit -m "feat: build concept articles and dispatch all article types"
```

---

### Task 12: Gazetteer, Search, Visited Pages, and Worker Fallback

**Files:**
- Create: `src/wiki/gazetteer.ts`
- Create: `src/wiki/gazetteer.worker.ts`
- Create: `src/wiki/search.ts`
- Create: `src/wiki/visited.ts`
- Test: `src/wiki/__tests__/gazetteer.test.ts`
- Test: `src/wiki/__tests__/search.test.ts`
- Test: `src/wiki/__tests__/visited.test.ts`

**Interfaces:**
- Consumes: `getUniverseSector`; `encodePath`; `SeedStorage`.
- Produces:
  - `export interface GazetteerEntry { name: string; seed: number; sx: number; sy: number; index: number; morphology: string; path: string }`
  - `export function buildGazetteer(universeSeed: number, radius?: number): GazetteerEntry[]` — default radius `50`.
  - `export function loadGazetteer(universeSeed: number, workerFactory?: () => Worker): Promise<GazetteerEntry[]>`
  - `export interface VisitedEntry { title: string; path: string; universeSeed: number; visitedAt: number }`
  - `export function readVisited(storage?: SeedStorage): VisitedEntry[]`
  - `export function recordVisited(entry: VisitedEntry, storage?: SeedStorage): void`
  - `export function clearVisited(storage?: SeedStorage): void`
  - `export interface SearchResult { title: string; path: string; kind: string; description: string }`
  - `export function parseCoordinateQuery(query: string): { sx: number; sy: number } | null`
  - `export function search(query: string, universeSeed: number, gazetteer: GazetteerEntry[], visited: VisitedEntry[]): SearchResult[]`

**Behavior:**
- `buildGazetteer` loops `sx` and `sy` from `-radius` to `radius`, calls `getUniverseSector(sx, sy, universeSeed)`, and maps every galaxy to an entry. It must not change generator caches beyond their existing eviction.
- `loadGazetteer` uses `new Worker(new URL("./gazetteer.worker.ts", import.meta.url), { type: "module" })` by default, posts `{ universeSeed, radius }`, and caches results in a module `Map<string, GazetteerEntry[]>` keyed by `` `${universeSeed}:${radius}` ``. On worker construction or runtime error, resolve with `buildGazetteer(universeSeed, radius)`. Always terminate the worker. Tests pass a throwing factory; production uses radius `50`.
- `gazetteer.worker.ts` listens for `{ universeSeed, radius }` and posts `{ entries }`.
- `search` returns, in order: canonical path match, coordinate match, exact seed match, name substring matches (case-insensitive), visited title matches. Cap 40 results. Include a synthetic result for coordinates with path `` `${universeSeed}/sector/${sx}/${sy}` `` if the coordinate query is valid. Never hard-code `42077`; the active universe seed is a parameter.
- `readVisited` reads `aetheria.visited`, parses JSON, validates array shape, returns newest first, cap 50.
- `recordVisited` dedupes by `path`, newest first, cap 50.
- `clearVisited` removes the key.

- [ ] **Step 1: Write the failing tests**

Create three tests:

```ts
// gazetteer.test.ts
import { describe, expect, it, vi } from "vitest";
import { buildGazetteer, loadGazetteer } from "../gazetteer";
import { parsePath } from "../ids";

describe("gazetteer", () => {
  it("builds deterministic entries", () => {
    const entries = buildGazetteer(42077, 1);
    expect(entries.length).toBeGreaterThan(0);
    expect(entries[0].path.startsWith("42077/g/")).toBe(true);
    expect(parsePath(entries[0].path)).not.toBeNull();
    expect(buildGazetteer(42077, 1)[0]).toEqual(entries[0]);
  });

  it("falls back to the main thread when the worker fails", async () => {
    const factory = vi.fn(() => {
      throw new Error("worker blocked");
    }) as unknown as () => Worker;
    const entries = await loadGazetteer(42077, factory);
    expect(entries.length).toBeGreaterThan(0);
    expect(entries[0].path.startsWith("42077/g/")).toBe(true);
  });
});
```

```ts
// search.test.ts
import { describe, expect, it } from "vitest";
import { buildGazetteer } from "../gazetteer";
import { parseCoordinateQuery, search } from "../search";

const gazetteer = buildGazetteer(42077, 1);

describe("search", () => {
  it("parses coordinates", () => {
    expect(parseCoordinateQuery("sector 12,-3")).toEqual({ sx: 12, sy: -3 });
    expect(parseCoordinateQuery("12,-3")).toEqual({ sx: 12, sy: -3 });
    expect(parseCoordinateQuery("nope")).toBeNull();
  });

  it("finds a galaxy by name", () => {
    const results = search(gazetteer[0].name.slice(0, 4), 42077, gazetteer, []);
    expect(results.some((r) => r.path === gazetteer[0].path)).toBe(true);
  });

  it("finds a galaxy by seed", () => {
    const results = search(String(gazetteer[0].seed), 42077, gazetteer, []);
    expect(results.some((r) => r.path === gazetteer[0].path)).toBe(true);
  });

  it("returns a sector result for coordinates", () => {
    const results = search("sector 0,0", 42077, gazetteer, []);
    expect(results.some((r) => r.path === "42077/sector/0/0")).toBe(true);
  });
});
```

```ts
// visited.test.ts
import { describe, expect, it } from "vitest";
import { readVisited, recordVisited, type VisitedEntry } from "../visited";
import type { SeedStorage } from "../settings";

function memory(): SeedStorage {
  const values = new Map<string, string>();
  return { getItem: (k) => values.get(k) ?? null, setItem: (k, v) => void values.set(k, v) };
}

describe("visited", () => {
  it("dedupes and caps at 50", () => {
    const storage = memory();
    for (let i = 0; i < 60; i++) {
      const entry: VisitedEntry = { title: `T${i}`, path: `42077/g/0/0/${i}`, universeSeed: 42077, visitedAt: i };
      recordVisited(entry, storage);
    }
    const entries = readVisited(storage);
    expect(entries).toHaveLength(50);
    expect(entries[0].title).toBe("T59");
    recordVisited({ title: "T59", path: "42077/g/0/0/59", universeSeed: 42077, visitedAt: 99 }, storage);
    expect(readVisited(storage)).toHaveLength(50);
  });
});
```

- [ ] **Step 2: Run the tests to verify they fail**

Run: `npm test -- src/wiki/__tests__/gazetteer.test.ts src/wiki/__tests__/search.test.ts src/wiki/__tests__/visited.test.ts`

Expected: FAIL because the modules do not exist.

- [ ] **Step 3: Implement the gazetteer, worker, search, and visited modules**

Use `JSON.parse` inside `try/catch` for visited. Do not trust stored values. Keep `loadGazetteer` cache keyed by universe seed and radius. The fallback test must pass without a real Worker. In the coordinate result, interpolate the function's `universeSeed` argument.

- [ ] **Step 4: Run the tests to verify they pass**

Run: `npm test -- src/wiki/__tests__/gazetteer.test.ts src/wiki/__tests__/search.test.ts src/wiki/__tests__/visited.test.ts`

Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add src/wiki/gazetteer.ts src/wiki/gazetteer.worker.ts src/wiki/search.ts src/wiki/visited.ts src/wiki/__tests__/gazetteer.test.ts src/wiki/__tests__/search.test.ts src/wiki/__tests__/visited.test.ts
git commit -m "feat: add galaxy gazetteer, search, and visited pages"
```

---

### Task 13: Wikipedia Shell, Main Page, Settings, and Router

**Files:**
- Modify: `package.json` (add `react-router-dom`)
- Modify: `index.html`
- Modify: `src/main.tsx`
- Replace: `src/App.tsx`
- Replace: `src/index.css`
- Create: `src/wiki/ui/SiteShell.tsx`
- Create: `src/wiki/ui/SearchBar.tsx`
- Create: `src/wiki/ui/MainPage.tsx`
- Create: `src/wiki/ui/SettingsPage.tsx`
- Create: `src/wiki/ui/AboutPage.tsx`
- Test: `src/wiki/__tests__/shell.test.tsx`

**Interfaces:**
- Consumes: `readUniverseSeed`, `writeUniverseSeed`, `randomUniverseSeed`; `clearWikiCaches`; `resolveEntity`; `buildArticle`; `figureSpecsForEntity`; `loadGazetteer`; `search`.
- Produces:
  - `export function SiteShell({ children, universeSeed, searchQuery }: { children: React.ReactNode; universeSeed: number; searchQuery?: string })`
  - `export function SearchBar({ initialQuery }: { initialQuery?: string })`
  - `export interface FeaturedSummary { title: string; path: string; lead: string; figure: FigureSpec | null }`
  - `export function MainPage({ universeSeed, loadFeatured, initialFeatured }: { universeSeed: number; loadFeatured?: (seed: number) => Promise<FeaturedSummary>; initialFeatured?: FeaturedSummary })`
  - `export function SettingsPage({ currentSeed, onApply }: { currentSeed: number; onApply: (seed: number) => void })`
  - `export function AboutPage()`

**Shell:** `index.html` removes Tailwind, sets `<html lang="en">`, title `Aetheria — The Free Universe Encyclopedia`, and imports no external fonts. `src/index.css` defines the Vector 2022 tokens:

```css
:root {
  --wiki-page: #f8f9fa;
  --wiki-content: #ffffff;
  --wiki-border: #a2a9b1;
  --wiki-text: #202122;
  --wiki-muted: #54595d;
  --wiki-link: #3366cc;
  --wiki-visited: #795cb2;
  --wiki-serif: Georgia, "Times New Roman", serif;
  --wiki-sans: Arial, Helvetica, sans-serif;
}
```

Layout: top masthead 50px, left sidebar 160px, content max-width 960px, body font `--wiki-sans` at `0.875rem/1.6`, headings `--wiki-serif`, article h1 `1.8rem`, h2 `1.5rem` with `border-bottom: 1px solid var(--wiki-border)`. Infobox floats right, width `22em`, background `--wiki-page`, border `1px solid var(--wiki-border)`. Links are `--wiki-link`; visited links use `--wiki-visited`. Thumbnail captions `0.8rem`, color `--wiki-muted`.

**Main Page:** renders the current seed, a Settings link, featured article title/lead/figure, Did you know list, topic portal links, and search. `loadFeatured` default resolves `getUniverseSector(0, 0, seed).galaxies[0]`, builds its galaxy article, and returns the first lead paragraph plus first figure. It runs after first paint via `useEffect`, never blocks initial render. Render the static shell first, then the featured content; the test above expects the injected featured title after the effect runs, so `MainPage` must also render synchronously when a resolved featured value is supplied through a `featured` prop used by tests. Simpler: accept `initialFeatured?: { title; path; lead; figure }` and render it immediately when present.

**Settings:** form with labeled seed input, Apply, Randomise, Reset. Apply validates with `isValidUniverseSeed`, calls `onApply`, writes storage, clears caches, and navigates to `/`.

**Router:** `BrowserRouter` in `main.tsx`; `App.tsx` routes `/`, `/settings`, `/search`, `/random`, `/special/recent`, `/special/all-pages`, `/special/categories`, `/wiki/concept/:kind/:slug`, `/wiki/:universeSeed/category/*`, `/wiki/:universeSeed/*`, and `*`. React Router ranks the static `concept` and `category` segments above `:universeSeed`, so those routes win. Keep article page routes as lazy imports in Task 14.

- [ ] **Step 1: Install React Router**

Run: `npm install react-router-dom`

- [ ] **Step 2: Write the failing tests**

Create `src/wiki/__tests__/shell.test.tsx`:

```tsx
import { describe, expect, it } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
import { MemoryRouter } from "react-router-dom";
import { MainPage } from "../ui/MainPage";
import { SettingsPage } from "../ui/SettingsPage";
import { SiteShell } from "../ui/SiteShell";

describe("wiki shell", () => {
  it("renders the main page seed and settings link", () => {
    const html = renderToStaticMarkup(
      <MemoryRouter>
        <MainPage
          universeSeed={42077}
          initialFeatured={{ title: "Featured", path: "42077/g/0/0/0", lead: "Lead.", figure: null }}
        />
      </MemoryRouter>,
    );
    expect(html).toContain("42077");
    expect(html).toContain("/settings");
    expect(html).toContain("Featured");
  });

  it("renders settings controls", () => {
    const html = renderToStaticMarkup(
      <SettingsPage currentSeed={42077} onApply={() => undefined} />,
    );
    expect(html).toContain("Universe seed");
    expect(html).toContain("Apply seed");
    expect(html).toContain("Randomise");
    expect(html).toContain("Reset to default");
  });

  it("renders the navigation shell", () => {
    const html = renderToStaticMarkup(
      <MemoryRouter>
        <SiteShell universeSeed={42077}>
          <p>Child</p>
        </SiteShell>
      </MemoryRouter>,
    );
    expect(html).toContain("Main page");
    expect(html).toContain("Random article");
    expect(html).toContain("Settings");
    expect(html).toContain("Child");
  });
});
```

- [ ] **Step 3: Run the tests to verify they fail**

Run: `npm test -- src/wiki/__tests__/shell.test.tsx`

Expected: FAIL because the UI modules do not exist.

- [ ] **Step 4: Implement the shell, pages, CSS, and router**

Use semantic elements: `<header>`, `<nav>`, `<main>`, `<article>`, `<aside>`. Keep components presentational where tests inject data. Do not import the old explorer UI.

- [ ] **Step 5: Run the tests and typecheck**

Run: `npm test -- src/wiki/__tests__/shell.test.tsx`

Expected: PASS.

Run: `npm run typecheck`

Expected: PASS.

- [ ] **Step 6: Commit**

```bash
git add package.json package-lock.json index.html src/main.tsx src/App.tsx src/index.css src/wiki/ui/SiteShell.tsx src/wiki/ui/SearchBar.tsx src/wiki/ui/MainPage.tsx src/wiki/ui/SettingsPage.tsx src/wiki/ui/AboutPage.tsx src/wiki/__tests__/shell.test.tsx
git commit -m "feat: add Wikipedia-style shell, main page, and seed settings"
```

---

### Task 14: Article Pages, Categories, Search, Recent, All Pages, and Random

**Files:**
- Create: `src/wiki/ui/ArticlePage.tsx`
- Create: `src/wiki/ui/ArticleView.tsx`
- Create: `src/wiki/ui/Figure.tsx`
- Create: `src/wiki/ui/Infobox.tsx`
- Create: `src/wiki/ui/CategoryLinks.tsx`
- Create: `src/wiki/ui/SearchPage.tsx`
- Create: `src/wiki/ui/RecentPage.tsx`
- Create: `src/wiki/ui/AllPagesPage.tsx`
- Create: `src/wiki/ui/CategoryPage.tsx`
- Create: `src/wiki/ui/NotFoundPage.tsx`
- Create: `src/wiki/categories.ts`
- Modify: `src/App.tsx`
- Test: `src/wiki/__tests__/article-view.test.tsx`
- Test: `src/wiki/__tests__/categories.test.ts`

**Interfaces:**
- Consumes: `Article`; `FigureSpec`; `renderFigure`; `resolveEntity`; `buildArticle`; `findConcept`; `readVisited`; `recordVisited`; `loadGazetteer`; `search`; `parsePath`.
- Produces:
  - `export function ArticleView({ article, onFigure }: { article: Article; onFigure?: (spec: FigureSpec) => string | null })`
  - `export function ArticlePage({ entityPath, universeSeed }: { entityPath: string; universeSeed: number })`
  - `export function Figure({ spec, render }: { spec: FigureSpec; render?: (spec: FigureSpec) => string | null })`
  - `export function Infobox({ rows }: { rows: InfoboxRow[] })`
  - `export function CategoryLinks({ categories }: { categories: ArticleLink[] })`
  - `export interface CategoryResult { title: string; description: string; entries: ArticleLink[] }`
  - `export function listCategory(universeSeed: number, scope: "gazetteer" | import("../wiki/ids").GalaxyId, categoryId: string): CategoryResult | null`

**ArticleView:** renders title, subtitle, "From Aetheria, the free encyclopedia", lead paragraphs, infobox, figures, table of contents when sections length is at least 3, sections with headings and links, See also, categories, and references.

**ArticlePage:** parses `entityPath`, resolves it, builds the article, records the visit, and renders `ArticleView`. On failure renders `NotFoundPage`.

**Figure:** renders galaxy, system, and planet surface maps as interactive canvases. Apply pan and zoom within the canvas render so the scene is redrawn at 2× pixel density, constrain movement to the viewport, and limit zoom to 12×. Map targets show previews and navigate to their canonical articles. Planet globes use a textured 3D sphere projection with pointer rotation. Other figures retain image rendering and captions. Deduplicate figures by entity path and kind across the article and its sections.

**Categories:** implement:
- `gazetteer` scope: `galaxies-by-morphology`, `galaxies-by-age`, `galaxies-by-star-count`.
- Galaxy scope: `clusters-by-type`, `regions-by-system-count`, `systems-by-region`, `planets-by-type`, `planets-with-biospheres`, `races-by-body-plan`, `cultures-by-government`, `languages-by-word-order`, `minerals-by-crystal-system`, `species-by-trophic-level`, `settlements-by-role`, `industries-by-type`.
Return `null` for unknown category IDs. Keep entries sorted by title.

- [ ] **Step 1: Write the failing tests**

Create `src/wiki/__tests__/categories.test.ts`:

```ts
import { describe, expect, it } from "vitest";
import { listCategory } from "../categories";
import { parsePath } from "../ids";

describe("categories", () => {
  it("lists gazetteer galaxies by morphology", () => {
    const category = listCategory(42077, "gazetteer", "galaxies-by-morphology");
    expect(category).not.toBeNull();
    expect(category!.entries.length).toBeGreaterThan(0);
    expect(category!.entries.every((e) => parsePath(e.path) !== null)).toBe(true);
  });

  it("lists planets by type inside a galaxy", () => {
    const category = listCategory(
      42077,
      { universeSeed: 42077, sx: 0, sy: 0, index: 0 },
      "planets-by-type",
    );
    expect(category).not.toBeNull();
    expect(category!.entries.length).toBeGreaterThan(0);
  });

  it("returns null for unknown categories", () => {
    expect(listCategory(42077, "gazetteer", "nope")).toBeNull();
  });
});
```

Create `src/wiki/__tests__/article-view.test.tsx`:

```tsx
import { describe, expect, it } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
import { MemoryRouter } from "react-router-dom";
import { ArticleView } from "../ui/ArticleView";
import type { Article } from "../content/types";

const article: Article = {
  title: "Test World",
  subtitle: "From Aetheria, the free encyclopedia",
  lead: ["Test World is a terrestrial planet."],
  infobox: [{ label: "Type", value: "Terrestrial" }],
  sections: [
    { id: "overview", heading: "Overview", paragraphs: ["Overview text."], links: [], figures: [] },
    { id: "atmosphere", heading: "Atmosphere", paragraphs: ["Atmosphere text."], links: [], figures: [] },
    { id: "geology", heading: "Geology", paragraphs: ["Geology text."], links: [], figures: [] },
  ],
  figures: [],
  seeAlso: [{ title: "Parent", path: "42077/g/0/0/0/sys/12" }],
  categories: [{ title: "Planets by type", path: "42077/category/g/0/0/0/planets-by-type" }],
  references: ["Aetheria Deep Field Survey (2381)."],
};

describe("ArticleView", () => {
  it("renders article content and navigation", () => {
    const html = renderToStaticMarkup(
      <MemoryRouter>
        <ArticleView article={article} />
      </MemoryRouter>,
    );
    expect(html).toContain("Test World");
    expect(html).toContain("Test World is a terrestrial planet.");
    expect(html).toContain("Atmosphere");
    expect(html).toContain("See also");
    expect(html).toContain("Planets by type");
    expect(html).toContain("Aetheria Deep Field Survey");
  });
});
```

- [ ] **Step 2: Run the tests to verify they fail**

Run: `npm test -- src/wiki/__tests__/categories.test.ts src/wiki/__tests__/article-view.test.tsx`

Expected: FAIL because the modules do not exist.

- [ ] **Step 3: Implement categories and article UI**

Use `getUniverseSector` and `generateGalaxyDetail` for category listings. For gazetteer categories, use `buildGazetteer(universeSeed, 5)` to keep tests fast; production can use the full gazetteer from the worker. Render category paths using `encodePath`.

`ArticlePage` should accept the path from the router. Use `useParams` in a route wrapper; keep the presentational `ArticleView` prop-driven for tests.

- [ ] **Step 4: Implement Search, Recent, All Pages, Category, Random, NotFound**

Search page reads `q` from `useSearchParams`, calls `loadGazetteer`, then `search`. Recent reads `readVisited`. All Pages loads the gazetteer and groups by sector. Random loads the gazetteer, picks one entry with a deterministic hash of the current time, and navigates to its path. NotFound says `No article exists with this title.` and links to `/`.

- [ ] **Step 5: Wire routes in `src/App.tsx`**

Routes:
- `/` MainPage
- `/settings` SettingsPage
- `/search` SearchPage
- `/random` RandomPage
- `/special/recent` RecentPage
- `/special/all-pages` AllPagesPage
- `/wiki/concept/:kind/:slug` concept ArticlePage
- `/wiki/:universeSeed/*` entity ArticlePage
- `/category/:universeSeed/:scope/*` CategoryPage
- `*` NotFoundPage

- [ ] **Step 6: Run the tests and typecheck**

Run: `npm test -- src/wiki/__tests__/categories.test.ts src/wiki/__tests__/article-view.test.tsx`

Expected: PASS.

Run: `npm run typecheck`

Expected: PASS.

- [ ] **Step 7: Commit**

```bash
git add src/App.tsx src/wiki/categories.ts src/wiki/ui/ArticlePage.tsx src/wiki/ui/ArticleView.tsx src/wiki/ui/Figure.tsx src/wiki/ui/Infobox.tsx src/wiki/ui/CategoryLinks.tsx src/wiki/ui/SearchPage.tsx src/wiki/ui/RecentPage.tsx src/wiki/ui/AllPagesPage.tsx src/wiki/ui/CategoryPage.tsx src/wiki/ui/NotFoundPage.tsx src/wiki/__tests__/categories.test.ts src/wiki/__tests__/article-view.test.tsx
git commit -m "feat: add article, search, category, and special pages"
```

---

### Task 15: Remove Explorer, Add Hosting Fallbacks, and Verify

**Files:**
- Delete: `src/engine/ExplorerEngine.ts`
- Delete: `src/ui/Header.tsx`
- Delete: `src/ui/CanvasStage.tsx`
- Delete: `src/ui/InspectorPanel.tsx`
- Delete: `src/ui/types.ts`
- Delete: `src/xenology/speech.ts` if no remaining import exists
- Create: `public/_redirects`
- Create: `vercel.json`
- Modify: `package.json` build script
- Test: full suite and browser

**Interfaces:**
- Consumes: everything.
- Produces: a production build with SPA fallbacks and no explorer code.

- [ ] **Step 1: Remove the explorer shell**

Delete the files listed above. Run `rg -n "ExplorerEngine|CanvasStage|InspectorPanel|Header|ui/types|speech" src` and remove any remaining imports. Keep `src/render/scales/*`, `src/render/textures.ts`, `src/render/background.ts`, `src/types.ts`, and all generator modules.

- [ ] **Step 2: Add static-host fallbacks**

Create `public/_redirects`:

```text
/* /index.html 200
```

Create `vercel.json`:

```json
{
  "rewrites": [{ "source": "/(.*)", "destination": "/index.html" }]
}
```

Modify `package.json` build script:

```json
"build": "tsc -b && vite build && cp dist/index.html dist/404.html"
```

GitHub Pages serves `dist/404.html` for deep links. Netlify and Vercel use their fallback files.

- [ ] **Step 3: Run the full automated verification**

Run: `npm run typecheck`

Expected: PASS, no output errors.

Run: `npm test`

Expected: PASS, all tests.

Run: `npm run build`

Expected: PASS, `dist/index.html`, `dist/assets/*`, and `dist/404.html` exist.

- [ ] **Step 4: Browser verification**

Start: `npm run dev -- --port 5173 --strictPort`

Check each item in the in-app browser:

1. `/` renders the Wikipedia shell, current seed, featured skeleton, and Settings link.
2. `/settings` changes seed to `9134`; Main Page seed readout updates; `/wiki/42077/g/0/0/0` still shows the old universe.
3. `/wiki/42077/g/0/0/0` shows galaxy article, infobox, figure, links, categories, references.
4. `/wiki/42077/g/0/0/0/sys/12/pl/3` deep link renders on first load.
5. `/wiki/42077/g/0/0/0/sys/12/pl/3/geo/min/0` shows mineral formula and crystal diagram.
6. `/wiki/concept/planet-type/gas-giant` shows occurrences and links back to instances.
7. `/search?q=Zel` returns galaxy results from the gazetteer.
8. `/special/all-pages`, `/special/recent`, `/random`, and a category page render without console errors.
9. Mobile width: navigation remains usable, infobox stacks, figures fit and retain bounded pan/zoom.
10. Console has no errors.

- [ ] **Step 5: Commit**

```bash
git add -A
git commit -m "chore: remove explorer shell and add wiki hosting fallbacks"
```

---

## Self-Review Notes

- Spec coverage: every design section maps to a task. Settings, infinite seed-scoped routes, concept articles, derived entities, static figures with bounded pan/zoom, categories, search, visited pages, main page, and cleanup are covered.
- Review Focus tests live in Tasks 3, 4, 5, 12.
- Type names are consistent across tasks: `WikiEntityId`, `ConceptId`, `ResolvedEntity`, `Article`, `FigureSpec`, `GazetteerEntry`, `VisitedEntry`, `SearchResult`, `CategoryResult`.
- Left-to-builder items from the spec are either assigned to tasks (concept registry, industry derivation, figures, settings) or intentionally deferred (View source, mobile polish, precise template copy).
