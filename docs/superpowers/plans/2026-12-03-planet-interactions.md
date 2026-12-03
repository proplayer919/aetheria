# Planet Terrain Interactions Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Make planet terrain maps interactive for mineral deposits, producers, prey, and predators, with every marker mapped to a resolving article.

**Architecture:** `generatePlanetCartography` writes deposit metadata into `mineralPins` and places `speciesPins` from the existing ecology. `renderPlanetScale` draws distinct mineral and trophic markers and emits `HoverTarget` records. `figureTargetPath` maps those targets to mineral and species paths. The biome map keeps its detailed trophic view and uses the same species IDs.

**Tech Stack:** TypeScript strict, Vitest, existing canvas rendering and figure viewport.

**Spec:** `docs/superpowers/specs/2026-12-03-aetheria-catalog-physics-design.md`

## Global Constraints

- Every marker click resolves to a mineral or species article.
- Hit radii are at least 14 screen pixels at fit zoom and scale with the figure view.
- Markers enlarge on hover.
- Empty clicks do nothing.
- No species pins on abiotic worlds.
- Pins avoid polar ice and open ocean unless the species is aquatic.
- Run `npm test` and `npm run typecheck` before each commit.

## Review Focus

- A marker without an article path.
- A species pin with an index outside its trophic array.
- A mineral pin without grade, reserve, or extraction difficulty.
- A map target smaller than the minimum hit radius.
- A biome species link that disagrees with the planet-map species ID.

---

### Task 1: Deposit metadata and species pin generation

**Files:**
- Modify: `src/types.ts`
- Modify: `src/planet/cartography.ts`
- Modify: `src/planet/generatePlanet.ts`
- Test: `src/planet/__tests__/cartography-interactions.test.ts`

**Interfaces:**
- Consumes: `Geology`, `Ecology`, `CartographyBiome`.
- Produces:

```ts
export interface MineralPin {
  mineral: Mineral;
  lon: number;
  lat: number;
  depositType: "vein" | "disseminated" | "placer" | "evaporite" | "magmatic";
  grade: "trace" | "low" | "economic" | "high" | "bonanza";
  reserveTonnes: number;
  extractionDifficulty: 1 | 2 | 3 | 4 | 5;
}

export interface SpeciesPin {
  speciesKind: SpeciesKind;
  speciesId: number;
  lon: number;
  lat: number;
  abundance: number;
  behavior: string;
}
```

- [ ] **Step 1: Write failing cartography tests**

```ts
import { describe, expect, it } from "vitest";
import { generateStarSystem } from "../../galaxy/generateStarSystem";

function planets() {
  return Array.from({ length: 20 }, (_, index) =>
    generateStarSystem(index, 7000 + index, index * 3, -index * 2, "Spiral Arm 1", 1, null),
  ).flatMap((system) => system.planets.filter((planet) => !planet.isBelt));
}

describe("planet terrain interaction data", () => {
  it("gives every mineral pin a physical deposit model", () => {
    for (const planet of planets()) {
      for (const pin of planet.cartography.mineralPins) {
        expect(["vein", "disseminated", "placer", "evaporite", "magmatic"]).toContain(pin.depositType);
        expect(["trace", "low", "economic", "high", "bonanza"]).toContain(pin.grade);
        expect(pin.reserveTonnes).toBeGreaterThan(0);
        expect(pin.extractionDifficulty).toBeGreaterThanOrEqual(1);
        expect(pin.extractionDifficulty).toBeLessThanOrEqual(5);
        expect(pin.lat).toBeGreaterThanOrEqual(-65);
        expect(pin.lat).toBeLessThanOrEqual(65);
      }
    }
  });

  it("places 3-8 resolvable species pins per biosphere", () => {
    for (const planet of planets()) {
      if (!planet.ecology.hasBiosphere) {
        expect(planet.cartography.speciesPins).toHaveLength(0);
        continue;
      }
      expect(planet.cartography.speciesPins.length).toBeGreaterThanOrEqual(3);
      expect(planet.cartography.speciesPins.length).toBeLessThanOrEqual(8);
      for (const pin of planet.cartography.speciesPins) {
        const list = planet.ecology[`${pin.speciesKind}s`];
        expect(pin.speciesId).toBeGreaterThanOrEqual(0);
        expect(pin.speciesId).toBeLessThan(list.length);
        expect(pin.abundance).toBeGreaterThan(0);
        expect(pin.behavior.length).toBeGreaterThan(0);
      }
    }
  });

  it("is deterministic", () => {
    const first = generateStarSystem(4, 9182, 10, 20, "Spiral Arm 2", 1, null);
    const second = generateStarSystem(4, 9182, 10, 20, "Spiral Arm 2", 1, null);
    expect(first.planets.map((planet) => planet.isBelt ? null : planet.cartography)).toEqual(
      second.planets.map((planet) => planet.isBelt ? null : planet.cartography),
    );
  });
});
```

- [ ] **Step 2: Run tests to verify they fail**

Run: `npx vitest run src/planet/__tests__/cartography-interactions.test.ts`
Expected: FAIL because deposit fields and `speciesPins` are absent.

- [ ] **Step 3: Implement generation**

In `cartography.ts`, extend each mineral pin:

- `depositType` from crust regime, mineral crystal system, and planet type. Evaporite requires liquid water and a carbonate/evaporite mineral; placer requires a sedimentary crust; magmatic requires an igneous crust.
- `grade` from `abundancePct`: `<2 trace`, `<5 low`, `<12 economic`, `<25 high`, else `bonanza`.
- `reserveTonnes = round(planetCrudeMassTonnes * abundancePct / 100 * randRange(seed, 12, 0.00001, 0.0004))`, with a floor of 1.
- `extractionDifficulty` from crust regime and deposit type, clamped 1–5.

Generate `speciesPins` only when `ecology.hasBiosphere` and the planet is not a giant:

- Build 6 weighted candidates: producer 0, producer 1, prey 0, prey 1, predator 0, predator 1. Weight each by its population field (`producerPop`, `prey1Pop`, `prey2Pop`, `pred1Pop`, `pred2Pop`), using half population for the second entry of a pair.
- Pin count is `3 + (hashSeed(pSeed, 730) % 6)`, capped by candidate count.
- Place each pin in a deterministic biome. Exclude `Polar Frost` and latitude beyond ±70. Aquatic species (the filter-swimmer prey and riparian producer) prefer `Deep Ocean` or `Coastal Wetland`; land species avoid `Deep Ocean`.
- Add a small deterministic longitude/latitude jitter around the biome centre. Clamp longitude to ±175 and latitude to ±68.
- `abundance` is the species population value divided by 100. `behavior` uses the species role/style/adaptation sentence.

Make `Cartography.speciesPins` required and initialize `[]` for abiotic worlds and belts.

- [ ] **Step 4: Run tests**

Run: `npx vitest run src/planet/__tests__/cartography-interactions.test.ts && npm run typecheck`
Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add src/types.ts src/planet/cartography.ts src/planet/generatePlanet.ts src/planet/__tests__/cartography-interactions.test.ts
git commit -m "feat: generate mineral deposit and species pin data"
```

---

### Task 2: Planet-map markers and hit targets

**Files:**
- Modify: `src/types.ts`
- Modify: `src/render/scales/planet.ts`
- Modify: `src/wiki/ui/CanvasFigure.tsx`
- Test: `src/render/__tests__/planet-targets.test.ts`

**Interfaces:**
- Produces:
  - `MIN_TARGET_RADIUS = 14`
  - `planetTargetRadius(zoom: number, basePx: number): number`
  - `ExplorerState.hoveredTarget?: HoverTarget | null`
  - Mineral, producer, prey, and predator targets on the planet map.

- [ ] **Step 1: Write failing target-radius tests**

```ts
import { describe, expect, it } from "vitest";
import { MIN_TARGET_RADIUS, planetTargetRadius } from "../scales/planet";

describe("planet target sizing", () => {
  it("never drops below the minimum screen hit radius", () => {
    expect(MIN_TARGET_RADIUS).toBe(14);
    for (const zoom of [0.1, 0.3, 1, 4]) {
      expect(planetTargetRadius(zoom, 8)).toBeGreaterThanOrEqual(14);
    }
  });

  it("scales with the figure view", () => {
    expect(planetTargetRadius(2, 8)).toBeGreaterThan(planetTargetRadius(1, 8));
  });
});
```

- [ ] **Step 2: Run the test to verify it fails**

Run: `npx vitest run src/render/__tests__/planet-targets.test.ts`
Expected: FAIL because the helper does not exist.

- [ ] **Step 3: Implement rendering**

In `planet.ts`:

```ts
export const MIN_TARGET_RADIUS = 14;
export function planetTargetRadius(zoom: number, basePx: number): number {
  return Math.max(MIN_TARGET_RADIUS, basePx * Math.sqrt(Math.max(0.3, zoom)));
}
```

- Use `planetTargetRadius` for biomes, minerals, settlements, and species.
- Mineral markers: draw a crystal hexagon, larger when `state.hoveredTarget` matches the pin. Push `{ type: "mineral", id: mineralId, ... }` with deposit type, grade, reserve, and extraction difficulty in `sub`.
- Species markers: draw producers as green leaf diamonds, prey as amber ovals, and predators as rose triangles. Use the species index inside its trophic array. Push `{ type: "fauna", speciesKind, id: speciesId, ... }` with species name, abundance, and behavior.
- Iterate `p.cartography.speciesPins` and resolve the pinned species from `p.ecology[`${pin.speciesKind}s`][pin.speciesId]`. Skip a pin if the species is missing.
- Keep empty clicks as no-ops.

In `CanvasFigure.tsx`, add `hoverTarget` to the redraw effect dependencies and set `renderState.hoveredTarget = hoverTarget` before `drawFigure`. Clear it before rendering.

- [ ] **Step 4: Run tests**

Run: `npx vitest run src/render/__tests__/planet-targets.test.ts && npm run typecheck`
Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add src/types.ts src/render/scales/planet.ts src/wiki/ui/CanvasFigure.tsx src/render/__tests__/planet-targets.test.ts
git commit -m "feat: render interactive planet terrain markers"
```

---

### Task 3: Click paths and biome species links

**Files:**
- Modify: `src/wiki/figures/interactions.ts`
- Modify: `src/render/scales/biome.ts`
- Modify: `src/wiki/__tests__/figure-interactions.test.ts`

**Interfaces:**
- Produces:
  - Planet owner + `fauna` target -> species path.
  - Biome owner + `fauna` target -> species path using the same `speciesKind` and `speciesId`.
  - Producer hover target on the biome map.

- [ ] **Step 1: Write failing interaction tests**

```ts
it("maps planet-map species targets to species articles", () => {
  const planet: WikiEntityId = {
    kind: "planet", universeSeed: 42077, sx: 0, sy: 0, index: 0, systemId: 12, planetId: 3,
  };
  const target = (speciesKind: "producer" | "prey" | "predator", id: number): HoverTarget => ({
    type: "fauna", id, speciesKind, x: 0, y: 0, radius: 14, title: "", sub: "",
  });
  expect(figureTargetPath(planet, target("producer", 1))).toBe(
    encodePath({ ...planet, kind: "species", speciesKind: "producer", speciesId: 1 }),
  );
  expect(figureTargetPath(planet, target("prey", 0))).toBe(
    encodePath({ ...planet, kind: "species", speciesKind: "prey", speciesId: 0 }),
  );
  expect(figureTargetPath(planet, target("predator", 1))).toBe(
    encodePath({ ...planet, kind: "species", speciesKind: "predator", speciesId: 1 }),
  );
});
```

- [ ] **Step 2: Run the test to verify it fails**

Run: `npx vitest run src/wiki/__tests__/figure-interactions.test.ts`
Expected: FAIL because planet-owner `fauna` targets are not mapped.

- [ ] **Step 3: Implement**

- In `figureTargetPath`, add the `fauna` branch to the `owner.kind === "planet"` case:

```ts
if (target.type === "fauna" && target.speciesKind) {
  return encodePath({
    ...owner,
    kind: "species",
    speciesKind: target.speciesKind,
    speciesId: target.id,
  });
}
```

- In `biome.ts`, add a producer marker and hover target with `id: 0, speciesKind: "producer"`. Keep prey and predator IDs aligned with their ecology array indexes. Use `planetTargetRadius` or the same minimum radius.

- [ ] **Step 4: Run tests**

Run: `npx vitest run src/wiki/__tests__/figure-interactions.test.ts`
Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add src/wiki/figures/interactions.ts src/render/scales/biome.ts src/wiki/__tests__/figure-interactions.test.ts
git commit -m "feat: link planet and biome species markers"
```

---

### Task 4: Articles expose deposits and mapped populations

**Files:**
- Modify: `src/wiki/content/worlds.ts`
- Modify: `src/wiki/__tests__/world-articles.test.ts`

**Interfaces:**
- Consumes: `MineralPin` deposit fields and `speciesPins`.
- Produces:
  - Planet article "Mineral Deposits" rows.
  - Planet article species-pin summary.
  - Biome article species links for pins inside or nearest that biome.

- [ ] **Step 1: Write failing article tests**

```ts
it("reports deposit grade, reserve, and extraction difficulty", () => {
  const article = buildPlanetArticle(entity("42077/g/0/0/0/sys/0/pl/0"));
  const deposits = article.sections.find((section) => section.heading === "Mineral Deposits");
  expect(deposits).toBeDefined();
  expect(deposits!.paragraphs.join(" ")).toMatch(/grade/i);
  expect(deposits!.paragraphs.join(" ")).toMatch(/reserve/i);
  expect(deposits!.paragraphs.join(" ")).toMatch(/extraction/i);
});

it("reports mapped producer, prey, and predator populations", () => {
  const article = buildPlanetArticle(entity("42077/g/0/0/0/sys/0/pl/0"));
  const ecology = article.sections.find((section) => section.heading === "Biosphere");
  expect(ecology).toBeDefined();
  expect(ecology!.paragraphs.join(" ")).toMatch(/producer/i);
  expect(ecology!.paragraphs.join(" ")).toMatch(/prey/i);
  expect(ecology!.paragraphs.join(" ")).toMatch(/predator/i);
});
```

Use a generated world with a biosphere if the fixed path is abiotic. Find one by sampling systems and selecting the first planet with `hasBiosphere`.

- [ ] **Step 2: Run tests to verify they fail**

Run: `npx vitest run src/wiki/__tests__/world-articles.test.ts`
Expected: FAIL because the deposit section is missing.

- [ ] **Step 3: Implement article content**

- Build a "Mineral Deposits" section from `solid.cartography.mineralPins`. Each paragraph names the mineral, deposit type, grade, reserve in tonnes, and extraction difficulty 1–5. Link each mineral article.
- Add deposit rows to the geology section or a dedicated section table. Keep the existing mineral link indices consistent with `geology.minerals`.
- Add a "Mapped Populations" subsection under the biosphere section: count pins by trophic kind, name the mapped species, and link each species article.
- In `buildBiomeArticle`, select species pins whose biome centre is nearest the current biome and add their species links to the Ecology section.

- [ ] **Step 4: Run tests**

Run: `npx vitest run src/wiki/__tests__/world-articles.test.ts`
Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add src/wiki/content/worlds.ts src/wiki/__tests__/world-articles.test.ts
git commit -m "feat: document mineral deposits and mapped species"
```

---

### Task 5: Verification gate

**Files:**
- Create: `src/wiki/__tests__/planet-interaction-invariants.test.ts`

- [ ] **Step 1: Add the invariant test**

```ts
import { describe, expect, it } from "vitest";
import { generateStarSystem } from "../../galaxy/generateStarSystem";
import { encodePath } from "../ids";
import { resolveEntity } from "../resolve";

describe("planet interaction invariants", () => {
  it("gives every emitted marker a resolving article", () => {
    for (let seed = 1; seed <= 30; seed++) {
      const system = generateStarSystem(seed, seed * 3571, seed, -seed, "Spiral Arm 1", 1, null);
      for (const planet of system.planets) {
        if (planet.isBelt) continue;
        for (const [mineralId] of planet.geology.minerals.entries()) {
          const id = {
            kind: "mineral" as const,
            universeSeed: 42077,
            sx: 0,
            sy: 0,
            index: 0,
            systemId: seed,
            planetId: planet.id,
            mineralId,
          };
          expect(resolveEntity(id)).not.toBeNull();
        }
        for (const pin of planet.cartography.speciesPins) {
          const id = {
            kind: "species" as const,
            universeSeed: 42077,
            sx: 0,
            sy: 0,
            index: 0,
            systemId: seed,
            planetId: planet.id,
            speciesKind: pin.speciesKind,
            speciesId: pin.speciesId,
          };
          expect(encodePath(id).length).toBeGreaterThan(0);
        }
      }
    }
  });
});
```

- [ ] **Step 2: Run the full suite**

Run: `npm test && npm run typecheck`
Expected: PASS.

- [ ] **Step 3: Commit**

```bash
git add src/wiki/__tests__/planet-interaction-invariants.test.ts
git commit -m "test: add planet interaction invariants"
```
