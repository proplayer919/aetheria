# Lazy System Catalog Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Replace the 220-system array and decorative star field with a deterministic, finite, lazy quadtree catalog that every system URL, article, category, and galaxy renderer queries through.

**Architecture:** `src/galaxy/systemCatalog.ts` owns the quadtree, system-ID arithmetic, cheap stubs, full resolution, and bounded sampling. `generateGalaxyDetail` builds races, cultures, clusters, and the catalog; it no longer generates a fixed system list. Wiki and renderer consumers use catalog queries and bounded samples. Every catalog system has a URL, but only view-budget stubs are drawn at fit zoom.

**Tech Stack:** TypeScript strict, Vitest, existing PRNG, `src/physics/stars.ts` relations from the physics plan.

**Spec:** `docs/superpowers/specs/2026-12-03-aetheria-catalog-physics-design.md`

## Global Constraints

- No new runtime dependency.
- Never allocate an array proportional to `catalogTotal`.
- The quadtree is built lazily. Child nodes are created on demand and cached in a bounded map.
- Every rendered point has a real `systemId` in `[0, catalogTotal)`.
- Same system ID returns the same `StarSystem` record on every call.
- Stub generation never calls planet, ecology, cartography, or population generation.
- No decorative `BackgroundStar` remains after migration.
- Run `npm test` and `npm run typecheck` before each commit.

## Review Focus

- A loop that iterates `catalogTotal`.
- A renderer point with no catalog-backed ID.
- A stub whose primary star differs from the resolved primary star.
- A category or article list longer than its sample bound.
- A race home that resolves to a system without a habitable planet.

---

### Task 1: Catalog types, metallicity, and count contract

**Files:**
- Modify: `src/types.ts`
- Modify: `src/universe/sectors.ts`
- Create: `src/galaxy/__tests__/catalog-count.test.ts`

**Interfaces:**
- Consumes: `meanMultiplicity` from `src/physics/stars.ts`.
- Produces:
  - `GalaxyMeta.metallicity: number`
  - `GalaxyDetail.catalogTotal: number`
  - `StarCluster.memberCount?: number` and `StarCluster.sampleSystemIds?: number[]`
  - `Race.extinct?: boolean`
  - `Culture.systemCount: number` and `Culture.sampleSystemIds: number[]`

- [x] **Step 0: Remove the physics-plan catalog placeholder**

Delete `catalog?: unknown` from `GalaxyDetail` if the physics plan added it. The catalog is reached through `getSystemCatalog`, not a stored untyped field.

- [x] **Step 1: Write the failing count test**

```ts
import { describe, expect, it } from "vitest";
import { getUniverseSector } from "../../universe/sectors";
import { meanMultiplicity } from "../../physics/stars";

describe("catalog count contract", () => {
  it("derives metallicity and a finite multiplicity-corrected total", () => {
    const galaxy = getUniverseSector(0, 0, 42077).galaxies[0];
    expect(galaxy.metallicity).toBeGreaterThanOrEqual(0.1);
    expect(galaxy.metallicity).toBeLessThanOrEqual(2.5);
    const mean = meanMultiplicity({
      morphology: galaxy.morphology,
      ageGyr: galaxy.ageGyr,
      metallicity: galaxy.metallicity,
    });
    const expected = Math.round(galaxy.starCountBillions * 1_000_000_000 / mean);
    expect(expected).toBeGreaterThan(galaxy.starCountBillions * 1_000_000_000 / 2);
    expect(Number.isSafeInteger(expected)).toBe(true);
  });
});
```

- [x] **Step 2: Run the test to verify it fails**

Run: `npx vitest run src/galaxy/__tests__/catalog-count.test.ts`
Expected: FAIL because `metallicity` is absent.

- [x] **Step 3: Implement the metadata fields**

In `src/universe/sectors.ts`, after `starCountBillions` is known, derive:

```ts
const metallicity = Math.max(
  0.1,
  Math.min(2.5, 0.35 + 0.55 * (ageGyr / 13.4) * (morph === "Elliptical" ? 1.15 : 1) + randRange(gSeed, 14, -0.12, 0.12)),
);
```

Store `metallicity: +metallicity.toFixed(3)` on `GalaxyMeta`.

In `src/types.ts`, make `metallicity: number` required on `GalaxyMeta`. Add `catalogTotal: number` to `GalaxyDetail`. Add `extinct: boolean` to `Race`, initialized `false` in `generateGalaxy.ts`. Change `Culture.systemIds` to `systemCount: number` and `sampleSystemIds: number[]`. Add optional cluster member fields.

- [x] **Step 4: Run the test and typecheck**

Run: `npx vitest run src/galaxy/__tests__/catalog-count.test.ts && npm run typecheck`
Expected: PASS. Temporarily replace `culture.systemIds.push(...)` with a no-op and `culture.systemIds` reads with `culture.sampleSystemIds` until Task 3 lands.

- [x] **Step 5: Commit**

```bash
git add src/types.ts src/universe/sectors.ts src/galaxy/generateGalaxy.ts src/galaxy/__tests__/catalog-count.test.ts
git commit -m "feat: add catalog count metadata"
```

---

### Task 2: Lazy quadtree, ID arithmetic, and stubs

**Files:**
- Create: `src/galaxy/systemCatalog.ts`
- Create: `src/galaxy/__tests__/systemCatalog.test.ts`

**Interfaces:**

```ts
export interface CatalogNode {
  x: number;
  y: number;
  half: number;
  count: number;
  depth: number;
  path: number[];
  startId: number;
}

// The spec's stub sketch used `starColor: number` as a palette index. The live
// `Star.color` field is a CSS hex string, so the stub carries the same string.
// This keeps the stub contract directly comparable to the resolved star.
export interface SystemStub {
  systemId: number;
  x: number;
  y: number;
  starColor: string;
  starCount: number;
  isCradleCandidate: boolean;
  isCompactCandidate: boolean;
}

export interface CatalogView {
  centreX: number;
  centreY: number;
  halfWidth: number;
  halfHeight: number;
  zoom: number;
  budget: number;
}

export interface SystemCatalog {
  readonly total: number;
  readonly root: CatalogNode;
  regionAt(x: number, y: number): string;
  cultureAt(x: number, y: number): number | null;
  countInRadius(x: number, y: number, radius: number): number;
  idsInRadius(x: number, y: number, radius: number, limit: number, seed: number): number[];
  stub(systemId: number): SystemStub | null;
  resolveSystem(systemId: number): StarSystem | null;
  systemsInView(view: CatalogView): SystemStub[];
  sample(count: number, seed?: number): number[];
  nearestSystems(
    x: number,
    y: number,
    limit: number,
    maxRadius: number,
    predicate?: (system: StarSystem) => boolean,
  ): number[];
}

export function createSystemCatalog(input: {
  meta: GalaxyMeta;
  worldRadius: number;
  races: Race[];
  cultures: Culture[];
}): SystemCatalog;

export function getSystemCatalog(detail: GalaxyDetail): SystemCatalog;
export function clearSystemCatalogCache(): void;
```

- [x] **Step 1: Write failure-first catalog tests**

```ts
import { describe, expect, it } from "vitest";
import { getUniverseSector } from "../../universe/sectors";
import { generateGalaxyDetail } from "../generateGalaxy";
import { getSystemCatalog } from "../systemCatalog";

const meta = getUniverseSector(0, 0, 42077).galaxies[0];

describe("system catalog", () => {
  it("keeps the root count and IDs in range", () => {
    const catalog = getSystemCatalog(generateGalaxyDetail(meta));
    expect(catalog.root.count).toBe(catalog.total);
    expect(catalog.total).toBeGreaterThan(1_000_000);
    expect(catalog.stub(0)).not.toBeNull();
    expect(catalog.stub(-1)).toBeNull();
    expect(catalog.stub(catalog.total)).toBeNull();
  });

  it("resolves every sampled ID deterministically", () => {
    const catalog = getSystemCatalog(generateGalaxyDetail(meta));
    for (const id of catalog.sample(40, 7)) {
      const first = catalog.resolveSystem(id);
      expect(first).not.toBeNull();
      expect(catalog.resolveSystem(id)).toEqual(first);
      expect(first!.id).toBe(id);
    }
  });

  it("returns bounded unique view stubs with real IDs", () => {
    const catalog = getSystemCatalog(generateGalaxyDetail(meta));
    const stubs = catalog.systemsInView({
      centreX: 0,
      centreY: 0,
      halfWidth: meta.radiusKpc * 2,
      halfHeight: meta.radiusKpc * 2,
      zoom: 1,
      budget: 300,
    });
    expect(stubs.length).toBeLessThanOrEqual(300);
    expect(new Set(stubs.map((stub) => stub.systemId)).size).toBe(stubs.length);
    for (const stub of stubs) expect(catalog.resolveSystem(stub.systemId)).not.toBeNull();
  });

  it("matches a stub primary star to the resolved primary star", () => {
    const catalog = getSystemCatalog(generateGalaxyDetail(meta));
    for (const id of catalog.sample(20, 11)) {
      const stub = catalog.stub(id)!;
      const system = catalog.resolveSystem(id)!;
      expect(stub.starColor).toBe(system.stars[0].color);
      expect(stub.starCount).toBe(system.stars.length);
    }
  });

  it("samples unique IDs and counts a radius monotonically", () => {
    const catalog = getSystemCatalog(generateGalaxyDetail(meta));
    const ids = catalog.sample(64, 3);
    expect(new Set(ids).size).toBe(ids.length);
    expect(catalog.countInRadius(0, 0, meta.radiusKpc)).toBeGreaterThan(catalog.countInRadius(0, 0, meta.radiusKpc / 4));
  });

  it("assigns at most one culture by nearest centre with an ID tie-break", () => {
    const detail = generateGalaxyDetail(meta);
    const catalog = getSystemCatalog(detail);
    for (const id of catalog.sample(50, 5)) {
      const stub = catalog.stub(id)!;
      const cultureId = catalog.cultureAt(stub.x, stub.y);
      if (cultureId === null) continue;
      const owner = detail.cultures[cultureId];
      const ownerRace = detail.races[owner.raceId];
      expect(Math.hypot(stub.x - owner.centerX, stub.y - owner.centerY)).toBeLessThanOrEqual(ownerRace.influenceRadius);
      for (const other of detail.cultures) {
        if (other.id === cultureId) continue;
        const otherRace = detail.races[other.raceId];
        const ownerDist = Math.hypot(stub.x - owner.centerX, stub.y - owner.centerY);
        const otherDist = Math.hypot(stub.x - other.centerX, stub.y - other.centerY);
        if (otherDist <= otherRace.influenceRadius && otherDist < ownerDist) {
          expect(false).toBe(true);
        }
      }
    }
  });
});
```

- [x] **Step 2: Run the tests to verify they fail**

Run: `npx vitest run src/galaxy/__tests__/systemCatalog.test.ts`
Expected: FAIL because the module does not exist.

- [x] **Step 3: Implement the quadtree and stubs**

Implementation rules:

- `total = Math.round(meta.starCountBillions * 1_000_000_000 / meanMultiplicity(meta))`.
- Root half-extent is `worldRadius * 1.05`, count `total`.
- `childCounts(node)` samples `galaxyDensityAt` at four child centres, applies largest-remainder rounding, and asserts the sum equals `node.count`.
- Nodes stay lazy. `getNode(path)` starts at root and computes children only along the requested path. Cache nodes in a `Map<string, CatalogNode>` with a 4,096-entry FIFO eviction.
- `startId` advances by preceding sibling counts, so `startId` is the depth-first ordinal.
- Leaf when `count <= 64` or `depth >= 24`. Leaf slot `i` has ID `startId + i` and a deterministic PRNG position inside the leaf, with four rejection attempts for minimum separation.
- `systemSeed = hashSeed(meta.seed, hashSeed(pathHash, localIndex))`.
- `stub(id)` walks to the leaf, computes position and seed, calls `sampleStar(seed, meta.metallicity, meta.ageGyr)` and the multiplicity draw, and returns color and count. Do not call `generateStarSystem`.
- `resolveSystem(id)` walks to the leaf, derives region with `regionAt`, culture with `cultureAt`, calls `generateStarSystem(id, seed, x, y, region, metallicity, culture)`, then caches the result in a 512-entry LRU.
- `systemsInView` traverses only intersecting nodes. Depth target is `Math.min(MAX_CATALOG_DEPTH, Math.max(0, Math.floor(Math.log2(Math.max(1, view.zoom))) + 2))`. A node whose projected half-size is below 6 pixels contributes up to three weighted representative stubs chosen from deterministic IDs across its range. Weight cradle systems and compact-object candidates first, then unusually massive primary stars, then fill by stratified node selection. Include the representative IDs of the current ancestor chain first. Stop at `budget`.
- `sample(count, seed)` splits `[0, total)` into `count` strata and hashes one fraction per stratum. No tree walk.
- `countInRadius` sums quadtree node counts by circle-overlap fraction, descending only when a node straddles the boundary.
- `idsInRadius` walks intersecting leaves depth-first and stops at `limit`.
- `nearestSystems` uses a node priority queue ordered by squared distance to the node rectangle, expands the closest node, and stops at `limit` systems or `maxRadius`.
- `clearSystemCatalogCache()` clears the registry.

- [x] **Step 4: Run the tests to verify they pass**

Run: `npx vitest run src/galaxy/__tests__/systemCatalog.test.ts`
Expected: PASS.

- [x] **Step 5: Commit**

```bash
git add src/galaxy/systemCatalog.ts src/galaxy/__tests__/systemCatalog.test.ts
git commit -m "feat: add lazy quadtree system catalog"
```

---

### Task 3: Galaxy generation builds the catalog and resolves race homes

**Files:**
- Modify: `src/galaxy/generateGalaxy.ts`
- Modify: `src/types.ts`
- Create: `src/galaxy/__tests__/catalog-generation.test.ts`

**Interfaces:**
- Consumes: `createSystemCatalog`, `SystemCatalog`.
- Produces: `GalaxyDetail.catalogTotal`, resolved `Race.homeSystemId`/`homePlanetId`, bounded `Culture.systemCount`/`sampleSystemIds`, deterministic clusters.

- [x] **Step 1: Write failing generation tests**

```ts
import { describe, expect, it } from "vitest";
import { getUniverseSector } from "../../universe/sectors";
import { generateGalaxyDetail } from "../generateGalaxy";
import { getSystemCatalog } from "../systemCatalog";

const detail = generateGalaxyDetail(getUniverseSector(0, 0, 42077).galaxies[0]);

describe("catalog galaxy generation", () => {
  it("publishes a finite total and no decorative star field", () => {
    expect(detail.catalogTotal).toBe(getSystemCatalog(detail).total);
    expect(detail.starField).toHaveLength(0);
    expect(detail.systems.length).toBeGreaterThan(0);
    expect(detail.systems.length).toBeLessThanOrEqual(512);
  });

  it("gives every living race a resolvable habitable home", () => {
    const catalog = getSystemCatalog(detail);
    for (const race of detail.races) {
      if (race.extinct) {
        expect(race.homeSystemId).toBeNull();
        continue;
      }
      expect(race.homeSystemId).not.toBeNull();
      const system = catalog.resolveSystem(race.homeSystemId!);
      expect(system).not.toBeNull();
      const home = system!.planets.find((planet) => !planet.isBelt && planet.hasBiosphere);
      expect(home).toBeDefined();
      expect(race.homePlanetId).toBe(home!.id);
    }
  });

  it("bounds every culture sample and count", () => {
    const catalog = getSystemCatalog(detail);
    for (const culture of detail.cultures) {
      expect(culture.systemCount).toBeGreaterThanOrEqual(0);
      expect(culture.sampleSystemIds.length).toBeLessThanOrEqual(32);
      for (const id of culture.sampleSystemIds) expect(catalog.resolveSystem(id)).not.toBeNull();
    }
  });

  it("places clusters deterministically and bounds their members", () => {
    expect(detail.clusters).toHaveLength(24);
    for (const cluster of detail.clusters) {
      expect(cluster.memberCount).toBeGreaterThanOrEqual(0);
      expect(cluster.sampleSystemIds!.length).toBeLessThanOrEqual(16);
    }
    expect(generateGalaxyDetail(getUniverseSector(0, 0, 42077).galaxies[0]).clusters).toEqual(detail.clusters);
  });
});
```

- [x] **Step 2: Run tests to verify they fail**

Run: `npx vitest run src/galaxy/__tests__/catalog-generation.test.ts`
Expected: FAIL because the catalog is not wired into galaxy detail.

- [x] **Step 3: Implement generation**

Remove the `220` loop and the 4,200-point `starField` loop. Keep race and culture construction. After cultures, currencies, and reckonings exist:

```ts
const catalog = createSystemCatalog({ meta: galaxyMeta, worldRadius: galWorldRadius, races, cultures });
```

Resolve each race home by `catalog.nearestSystems(race.cradleX, race.cradleY, 512, galWorldRadius * 0.05, (system) => system.planets.some((planet) => !planet.isBelt && planet.hasBiosphere))`. Take the first result, store its ID and habitable planet ID, and move `cradleX`/`cradleY` to the system position. If none, set `extinct = true`, `homeSystemId = null`, `homePlanetId = null`.

For each culture set `systemCount = catalog.countInRadius(culture.centerX, culture.centerY, race.influenceRadius)` and `sampleSystemIds = catalog.idsInRadius(..., 32, culture.seed)`.

Build 24 clusters from `catalog.sample(24, hashSeed(galaxyMeta.seed, 8000))`: position each at its stub coordinates, choose globular for the first 9, derive radius from the existing seed rule, set `memberCount = catalog.countInRadius(x, y, radius)`, and `sampleSystemIds = catalog.idsInRadius(x, y, radius, 16, cluster.seed)`.

Set `detail.systems` to a bounded transitional sample of unique IDs from race homes, cluster samples, and `catalog.sample(240, galaxyMeta.seed)` resolved through the catalog. This keeps old consumers compiling until Task 6 removes `systems`. Set `starField: []`.

- [x] **Step 4: Run tests and typecheck**

Run: `npx vitest run src/galaxy/__tests__/catalog-generation.test.ts && npm run typecheck`
Expected: PASS. Some article tests may now report sampled counts; update them in Task 5.

- [x] **Step 5: Commit**

```bash
git add src/galaxy/generateGalaxy.ts src/types.ts src/galaxy/__tests__/catalog-generation.test.ts
git commit -m "feat: generate galaxies from the lazy catalog"
```

---

### Task 4: Wiki resolution uses catalog lookup

**Files:**
- Modify: `src/wiki/resolve.ts`
- Modify: `src/wiki/__tests__/resolve.test.ts`
- Modify: `src/wiki/__tests__/figure-specs.test.ts`

**Interfaces:**
- Consumes: `getSystemCatalog(detail).resolveSystem(id)`.
- Produces: `resolveSystemEntity(detail, systemId)` helper used by every wiki path.

- [x] **Step 1: Add failing deep-resolution tests**

```ts
it("resolves a high catalog system ID without scanning systems", () => {
  clearWikiCaches();
  const galaxy = resolve("42077/g/0/0/0");
  const total = galaxy!.galaxy!.catalogTotal;
  const systemId = total - 1;
  const system = resolve(`42077/g/0/0/0/sys/${systemId}`);
  expect(system?.id.kind).toBe("system");
  expect(system?.payload).toMatchObject({ id: systemId });
  expect(system?.parent?.kind).toBe("galaxy");
});

it("returns null outside the catalog", () => {
  const total = resolve("42077/g/0/0/0")!.galaxy!.catalogTotal;
  expect(resolve(`42077/g/0/0/0/sys/${total}`)).toBeNull();
});
```

Update the old assertion `expect(planet?.galaxy?.systems.length).toBe(220)` to assert `catalogTotal > 0` and that the planet resolves from its system address.

- [x] **Step 2: Run tests to verify they fail**

Run: `npx vitest run src/wiki/__tests__/resolve.test.ts`
Expected: FAIL because resolution still searches `detail.systems`.

- [x] **Step 3: Implement**

Add:

```ts
function systemFor(detail: GalaxyDetail, systemId: number): StarSystem | null {
  return getSystemCatalog(detail).resolveSystem(systemId);
}
```

Replace every `galaxy.detail.systems.find(...)`, `galaxy.systems.find(...)`, and array-index lookup in `resolve.ts` with `systemFor`. This covers system, star, planet, moon, biome, settlement, building, geology, rock, mineral, and species branches. Keep the existing path shapes.

For `buildFigureState` in `src/wiki/figures/specs.ts`, set `selectedSystemId: system.id`, not `systemIndex`. Update tests that indexed `galaxy.systems[state.selectedSystemId]` to compare `state.selectedSystemId` to `nearest.id`.

- [x] **Step 4: Run tests**

Run: `npx vitest run src/wiki/__tests__/resolve.test.ts src/wiki/__tests__/figure-specs.test.ts`
Expected: PASS.

- [x] **Step 5: Commit**

```bash
git add src/wiki/resolve.ts src/wiki/figures/specs.ts src/wiki/__tests__/resolve.test.ts src/wiki/__tests__/figure-specs.test.ts
git commit -m "feat: resolve wiki entities through the catalog"
```

---

### Task 5: Articles, derive, categories, random, and search use bounded samples

**Files:**
- Modify: `src/wiki/derive.ts`
- Modify: `src/wiki/content/cosmic.ts`
- Modify: `src/wiki/content/civilizations.ts`
- Modify: `src/wiki/content/concepts.ts`
- Modify: `src/wiki/categories.ts`
- Modify: `src/wiki/random.ts`
- Modify: `src/wiki/search.ts`
- Modify: `src/wiki/ui/SearchPage.tsx`
- Modify: `src/wiki/ui/CategoryPage.tsx`
- Modify: `src/wiki/ui/LanguageTranslator.tsx`
- Modify: `src/wiki/ui/LinkPreview.tsx`
- Modify: `src/planet/population.ts`
- Modify: `src/wiki/content/types.ts`
- Test: `src/wiki/__tests__/categories.test.ts`
- Test: `src/wiki/__tests__/search.test.ts`
- Test: `src/wiki/__tests__/cosmic-articles.test.ts`

**Interfaces:**
- Consumes: `SystemCatalog.sample`, `idsInRadius`, `resolveSystem`.
- Produces:
  - `DerivedRegion.systemCount`, `DerivedRegion.sampleSystemIds`
  - `CategoryResult.totalEstimate: number | null`
  - `search(query, universeSeed, gazetteer, visited, galaxyScope?)`
  - Galaxy article and cluster article bounded lists.

- [x] **Step 1: Write failing tests**

```ts
it("reports a total estimate and a bounded resolving sample", () => {
  const category = listCategory(42077, { kind: "galaxy", universeSeed: 42077, sx: 0, sy: 0, index: 0 }, "systems-by-region");
  expect(category).not.toBeNull();
  expect(category!.entries.length).toBeLessThanOrEqual(64);
  expect(category!.totalEstimate).toBeGreaterThan(category!.entries.length);
  for (const entry of category!.entries) {
    const parsed = parsePath(entry.path);
    expect(parsed).not.toBeNull();
    expect(resolveEntity(parsed as WikiEntityId)).not.toBeNull();
  }
});

it("keeps system-ID lookup galaxy-scoped", () => {
  const scope = { kind: "galaxy" as const, universeSeed: 42077, sx: 0, sy: 0, index: 0 };
  expect(search("17", 42077, [], [], scope).some((result) => result.kind === "system")).toBe(true);
  expect(search("17", 42077, [], []).some((result) => result.kind === "system")).toBe(false);
  expect(search("sys 17", 42077, [], [], scope)[0]?.kind).toBe("system");
});
```

- [x] **Step 2: Run tests to verify they fail**

Run: `npx vitest run src/wiki/__tests__/categories.test.ts src/wiki/__tests__/search.test.ts`
Expected: FAIL because `totalEstimate` and the scope parameter do not exist.

- [x] **Step 3: Implement wiki sampling**

- Add `totalEstimate: number | null` to `CategoryResult` and `ArticleLink`-only results set it.
- Use `getSystemCatalog(galaxy).sample(64, hashSeed(seed, categoryIndex))` for system, planet, mineral, species, settlement, and industry categories. Resolve each sampled system, collect matching entities, cap at 64. Set `totalEstimate = catalog.total` only for system lists; use `null` when no finite population estimate exists.
- `deriveRegions`: seed region names from morphology (`Cradle Sector`, `Galactic Bulge`, `Spiral Arm <n>`, `Spheroid Halo`, `Starburst Knot`, named outer cells). Sample 512 stratified systems, group by `system.region`, set `sampleSystemIds` to those IDs, and estimate `systemCount = Math.round(total * groupSize / sampleSize)`. Sort by `systemCount`.
- `deriveIndustries`: accept the same sampled systems; do not iterate `galaxy.systems` as a full population.
- `content/concepts.ts`: derive concept examples from a bounded catalog sample.
- `estimateGalaxyPopulation`: sum a stratified sample of systems and scale by `catalogTotal / sampleSize`; label the result as an estimate.
- `LanguageTranslator` and `LinkPreview`: resolve systems by catalog ID rather than searching the removed array.
- Galaxy article: `catalogTotal`, star estimate, `catalog.sample(24)` selected systems, bounded clusters and nebulae.
- Cluster article: `memberCount`, `sampleSystemIds` links, not a full filter.
- Random articles: use catalog samples for system-derived groups.
- Add `assertSystemQuery`:
  - `/^\d+$/` with `galaxyScope` and `id < catalogTotal` returns that system.
  - `/^sys\s+(\d+)$/i` returns that system ID only in scope.
  - `/^sys\s+(-?\d+(?:\.\d+)?)\s*,\s*(-?\d+(?:\.\d+)?)$/i` returns the nearest catalog system to those world coordinates.
  - Global search does not parse system IDs.
- `CategoryPage` renders `showing {entries.length} of ~{totalEstimate}` when non-null, else `showing {entries.length}`.

- [x] **Step 4: Run tests**

Run: `npx vitest run src/wiki/__tests__/categories.test.ts src/wiki/__tests__/search.test.ts src/wiki/__tests__/cosmic-articles.test.ts src/wiki/__tests__/derive.test.ts`
Expected: PASS.

- [x] **Step 5: Commit**

```bash
git add src/wiki/derive.ts src/wiki/content/cosmic.ts src/wiki/content/civilizations.ts src/wiki/content/concepts.ts src/wiki/categories.ts src/wiki/random.ts src/wiki/search.ts src/wiki/ui/SearchPage.tsx src/wiki/ui/CategoryPage.tsx src/wiki/ui/LanguageTranslator.tsx src/wiki/ui/LinkPreview.tsx src/planet/population.ts src/wiki/content/types.ts src/wiki/__tests__/categories.test.ts src/wiki/__tests__/search.test.ts src/wiki/__tests__/cosmic-articles.test.ts
git commit -m "feat: sample wiki articles and categories from the catalog"
```

---

### Task 6: Galaxy LOD renderer and removal of decorative stars

**Files:**
- Modify: `src/render/scales/galaxy.ts`
- Modify: `src/types.ts`
- Modify: `src/galaxy/generateGalaxy.ts`
- Modify: `src/render/scales/system.ts`
- Modify: `src/render/scales/planet.ts`
- Modify: `src/render/scales/biome.ts`
- Modify: `src/render/scales/settlement.ts`
- Modify: `src/wiki/figures/specs.ts`
- Test: `src/galaxy/__tests__/catalog-lod.test.ts`

**Interfaces:**
- Consumes: `getSystemCatalog`, `systemsInView`, `stub`, `resolveSystem`.
- Produces:
  - `ExplorerState.selectedSystemId` is a catalog system ID.
  - Every renderer resolves the selected system through the catalog.
  - `GalaxyDetail` no longer has `starField` or `systems`.

- [x] **Step 1: Write failing LOD and renderer tests**

```ts
import { describe, expect, it } from "vitest";
import { getUniverseSector } from "../../universe/sectors";
import { generateGalaxyDetail } from "../generateGalaxy";
import { getSystemCatalog } from "../systemCatalog";

const detail = generateGalaxyDetail(getUniverseSector(0, 0, 42077).galaxies[0]);
const catalog = getSystemCatalog(detail);

describe("catalog LOD", () => {
  it("draws at most the fit-zoom budget and every point resolves", () => {
    const stubs = catalog.systemsInView({
      centreX: 0, centreY: 0, halfWidth: detail.worldRadius, halfHeight: detail.worldRadius, zoom: 1, budget: 6000,
    });
    expect(stubs.length).toBeLessThanOrEqual(6000);
    expect(stubs.every((stub) => catalog.resolveSystem(stub.systemId))).toBe(true);
  });
  it("keeps a previously visible representative when zooming in", () => {
    const view = { centreX: 0, centreY: 0, halfWidth: 120, halfHeight: 120, zoom: 2, budget: 200 };
    const before = catalog.systemsInView(view);
    const after = catalog.systemsInView({ ...view, zoom: 4 });
    const afterIds = new Set(after.map((stub) => stub.systemId));
    for (const stub of before.slice(0, 8)) {
      expect(afterIds.has(stub.systemId) || Math.abs(stub.x) > 120 || Math.abs(stub.y) > 120).toBe(true);
    }
  });

  it("removes the decorative star field and fixed system array", () => {
    expect("starField" in detail).toBe(false);
    expect("systems" in detail).toBe(false);
  });
});
```

- [x] **Step 2: Run tests to verify they fail**

Run: `npx vitest run src/galaxy/__tests__/catalog-lod.test.ts`
Expected: FAIL because `starField` and `systems` still exist.

- [x] **Step 3: Implement LOD rendering**

- Delete `starField` generation, its type, and renderer block.
- Delete `systems` from `GalaxyDetail` and the transitional sample in `generateGalaxy`.
- Galaxy renderer:
  - `budget = zoom < 1.5 ? 6000 : zoom < 4 ? 3000 : 1200`.
  - `halfWidth = w / zoom`, `halfHeight = h / zoom`.
  - Draw every stub from `catalog.systemsInView`.
  - Size and alpha from zoom; tint from `stub.starColor`; no race tint at stub level.
  - Hover target: `{ type: "system", id: stub.systemId, title: "System <id>", sub: "Open system" }`.
  - Highlight when `stub.systemId === state.selectedSystemId`.
  - Draw the central black hole marker from the exotic-objects plan if present.
- `system.ts`, `planet.ts`, `biome.ts`, `settlement.ts`:

```ts
const sys = gal ? getSystemCatalog(gal).resolveSystem(state.selectedSystemId) : null;
```

- Remove all remaining `galaxy.systems` reads in `src/wiki/figures/*` and `src/wiki/*`.
- `buildFigureState` sets the selected system ID directly.
- Update `clearWikiCaches` and `clearGalaxyCache` to call `clearSystemCatalogCache`.

- [x] **Step 4: Run full tests and typecheck**

Run: `npm test && npm run typecheck`
Expected: PASS.

- [x] **Step 5: Commit**

```bash
git add src/render/scales src/wiki/figures src/wiki src/galaxy src/types.ts src/galaxy/__tests__/catalog-lod.test.ts
git commit -m "feat: render the galaxy from catalog LOD stubs"
```

---

### Task 7: Performance gate and removal check

**Files:**
- Create: `src/galaxy/__tests__/catalog-performance.test.ts`

- [x] **Step 1: Add the gate test**

```ts
import { describe, expect, it } from "vitest";
import { getUniverseSector } from "../../universe/sectors";
import { generateGalaxyDetail } from "../generateGalaxy";
import { getSystemCatalog } from "../systemCatalog";

describe("catalog performance", () => {
  it("answers view queries without scanning the catalog", () => {
    const detail = generateGalaxyDetail(getUniverseSector(0, 0, 42077).galaxies[0]);
    const catalog = getSystemCatalog(detail);
    for (const zoom of [1, 8, 64, 512]) {
      const start = performance.now();
      const stubs = catalog.systemsInView({
        centreX: 40, centreY: 20, halfWidth: 200 / zoom, halfHeight: 200 / zoom, zoom, budget: 6000,
      });
      expect(stubs.length).toBeLessThanOrEqual(6000);
      expect(performance.now() - start).toBeLessThan(250);
    }
  });

  it("resolves one deep system without generating the galaxy", () => {
    const detail = generateGalaxyDetail(getUniverseSector(0, 0, 42077).galaxies[0]);
    const catalog = getSystemCatalog(detail);
    const start = performance.now();
    expect(catalog.resolveSystem(catalog.total - 7)).not.toBeNull();
    expect(performance.now() - start).toBeLessThan(250);
  });
});
```

- [x] **Step 2: Run it**

Run: `npx vitest run src/galaxy/__tests__/catalog-performance.test.ts`
Expected: PASS. If it fails, reduce representative candidates or cache depth, not the budget.

- [x] **Step 3: Run the full suite**

Run: `npm test && npm run typecheck`
Expected: PASS.

- [x] **Step 4: Commit**

```bash
git add src/galaxy/__tests__/catalog-performance.test.ts
git commit -m "test: add catalog LOD performance gate"
```
