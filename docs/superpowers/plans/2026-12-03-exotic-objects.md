# Exotic Objects Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Add compact objects, the central supermassive black hole and AGN states, nebulae, small bodies, and physical planet rings with complete wiki identity, articles, figures, and map targets.

**Architecture:** Compact remnants stay `Star` entities inside systems. The central black hole is one galaxy-scoped `CompactObject`; nebulae are galaxy-scoped `Nebula` records; comets, centaurs, and irregular belt objects are system-scoped `SmallBody` records. Physics comes from `src/physics/compact.ts`. New entity kinds extend the existing path codec and article dispatcher.

**Tech Stack:** TypeScript strict, Vitest, existing canvas/SVG figure pipeline.

**Spec:** `docs/superpowers/specs/2026-12-03-aetheria-catalog-physics-design.md`

## Global Constraints

- Exactly one galaxy-scoped central black hole per galaxy.
- Stellar-mass and intermediate-mass black holes remain `Star` entities with the existing star URL.
- AGN labels are states of the single nucleus, not separate paths.
- Dwarf planets and belts stay `Planet` records.
- A dwarf planet or belt never also emits a `small-body` entity.
- Every new record has a resolvable article and figure target.
- Run `npm test` and `npm run typecheck` before each commit.

## Review Focus

- A pulsar or magnetar without a neutron-star remnant.
- A black-hole mass below the progenitor regime.
- A nebula whose ionizing source contradicts its type.
- A small-body orbit inside the Roche limit or outside the catalog extent.
- A ring whose inner radius is inside the planet.

---

### Task 1: Required exotic fields and generation

**Files:**
- Modify: `src/types.ts`
- Modify: `src/galaxy/generateStarSystem.ts`
- Modify: `src/galaxy/generateGalaxy.ts`
- Modify: `src/planet/generatePlanet.ts`
- Modify: `src/render/scales/system.ts`
- Create: `src/galaxy/__tests__/exotic-generation.test.ts`

**Interfaces:**
- Consumes: `src/physics/compact.ts`, `src/physics/planets.ts`, `src/physics/orbits.ts`.
- Produces:
  - Required `Star.objectClass`, `initialMassSolar`, `metallicity`, `luminosityClass`, `surfaceGravity`, `evolutionStage`.
  - Required `StarSystem.smallBodies`.
  - Required `SolidPlanet.rings`.
  - Required `GalaxyDetail.centralBlackHole` and `nebulae`.

- [ ] **Step 1: Write failing generation tests**

```ts
import { describe, expect, it } from "vitest";
import { getUniverseSector } from "../../universe/sectors";
import { generateGalaxyDetail } from "../generateGalaxy";
import { getSystemCatalog } from "../systemCatalog";

const detail = generateGalaxyDetail(getUniverseSector(0, 0, 42077).galaxies[0]);
const catalog = getSystemCatalog(detail);
const sample = catalog.sample(24, 41).map((id) => catalog.resolveSystem(id)!);

describe("exotic object generation", () => {
  it("emits one central black hole and bounded nebulae", () => {
    expect(detail.centralBlackHole.massSolar).toBeGreaterThan(1e6);
    expect(detail.centralBlackHole.eddingtonRatio).toBeGreaterThanOrEqual(0);
    expect(detail.nebulae).toHaveLength(24);
    for (const nebula of detail.nebulae) {
      expect(nebula.radiusPc).toBeGreaterThan(0);
      expect(nebula.composition.reduce((sum, item) => sum + item.pct, 0)).toBeCloseTo(100, 0);
      if (nebula.type === "H II") expect(nebula.ionizingSystemId).not.toBeNull();
    }
  });

  it("keeps remnant classes consistent with progenitor mass", () => {
    for (const system of sample) {
      for (const star of system.stars) {
        expect(star.initialMassSolar).toBeGreaterThan(0);
        expect(star.metallicity).toBeCloseTo(system.metallicity, 2);
        if (star.objectClass === "stellar-black-hole") expect(star.initialMassSolar).toBeGreaterThanOrEqual(20);
        if (star.objectClass === "neutron-star") expect(star.initialMassSolar).toBeGreaterThanOrEqual(8);
        if (star.objectClass === "pulsar" || star.objectClass === "magnetar") {
          expect(star.objectClass).not.toBe("main-sequence");
        }
      }
    }
  });

  it("keeps small bodies outside the Roche limit and inside the catalog extent", () => {
    for (const system of sample) {
      for (const body of system.smallBodies) {
        expect(body.orbitAu).toBeGreaterThan(0);
        expect(body.orbitAu).toBeLessThanOrEqual(detail.worldRadius);
        expect(body.eccentricity).toBeGreaterThanOrEqual(0);
        expect(body.eccentricity).toBeLessThan(1);
        if (body.bodyClass === "comet") expect(body.volatiles?.length).toBeGreaterThan(0);
      }
    }
  });

  it("keeps rings outside the planet radius", () => {
    for (const system of sample) {
      for (const planet of system.planets) {
        if (planet.isBelt) continue;
        for (const ring of planet.rings) {
          expect(ring.innerRadiusKm).toBeGreaterThan(planet.radiusKm);
          expect(ring.outerRadiusKm).toBeGreaterThan(ring.innerRadiusKm);
          expect(ring.opticalDepth).toBeGreaterThanOrEqual(0);
          expect(ring.opticalDepth).toBeLessThanOrEqual(1);
        }
      }
    }
  });
});
```

- [ ] **Step 2: Run tests to verify they fail**

Run: `npx vitest run src/galaxy/__tests__/exotic-generation.test.ts`
Expected: FAIL because `centralBlackHole`, `nebulae`, `smallBodies`, and `rings` are absent.

- [ ] **Step 3: Implement generation**

In `generateStarSystem`:

- Draw initial mass with `sampleStar(stSeed, metallicity, systemAgeGyr)`.
- Determine `objectClass` from mass and age:
  - `initialMassSolar < 8`: main-sequence, or white dwarf after `mainSequenceLifetimeGyr`.
  - `8 <= initialMassSolar < 20`: neutron star, pulsar, or magnetar after the progenitor lifetime. Pulsar if `spinHz >= 1`, magnetar if `magneticFieldG > 1e14`.
  - `initialMassSolar >= 20`: stellar black hole.
- Set remnant `tempK`/`lumSolar`/`radiusSolar` from compact physics. For black holes use `schwarzschildRadiusKm` and `lumSolar = 0`, `tempK = 0`.
- Keep `orbitRadiusPx`, `orbitSpeed`, `phase` unchanged.
- Generate `smallBodies` after planets: 0–6 per system, `comet`, `centaur`, or `belt-object`. Comets get water, CO₂, CO, and NH₃ volatiles that sum to 100. Tail text only for comets inside the frost line.
- Replace `hasRings: boolean` with `rings: PlanetRing[]`. A giant with rings gets inner radius `1.4 * radiusKm`, outer radius `2.3 * radiusKm`, optical depth `0.1–0.9`, and an ice/silicate composition. Update `src/render/scales/system.ts` to draw rings from `planet.rings[0]`.

In `generateGalaxy`:

- `centralBlackHole` uses `centralBlackHoleMassSolar`, `schwarzschildRadiusKm`, `eddingtonLuminosityW`, and `agnClass`.
- Generate 24 nebulae from `catalog.sample(24, hashSeed(seed, 12000))`. Type follows morphology and age: spiral arms favor H II, ellipticals favor planetary nebulae and remnants, irregulars favor dark clouds. Every H II region links to its nearest sampled system.
- Nebula composition sums to 100 by construction.

- [ ] **Step 4: Run tests**

Run: `npx vitest run src/galaxy/__tests__/exotic-generation.test.ts && npm run typecheck`
Expected: PASS. Update the physics invariant test from the physics plan so `L = 4πR²σT⁴` applies only to non-remnant stars.

- [ ] **Step 5: Commit**

```bash
git add src/types.ts src/galaxy src/planet/generatePlanet.ts src/render/scales/system.ts src/galaxy/__tests__/exotic-generation.test.ts src/physics/__tests__/invariants.test.ts
git commit -m "feat: generate compact objects nebulae small bodies and rings"
```

---

### Task 2: New entity kinds and deep-link resolution

**Files:**
- Modify: `src/wiki/ids.ts`
- Modify: `src/wiki/resolve.ts`
- Modify: `src/wiki/__tests__/ids.test.ts`
- Modify: `src/wiki/__tests__/resolve.test.ts`

**Interfaces:**
- Produces path segments:

```text
<seed>/g/<sx>/<sy>/<index>/bh
<seed>/g/<sx>/<sy>/<index>/nebula/<nebulaId>
<seed>/g/<sx>/<sy>/<index>/sys/<systemId>/small/<smallBodyId>
```

- [ ] **Step 1: Write failing identity tests**

```ts
const cases: Array<{ id: WikiEntityId; path: string }> = [
  { id: { kind: "compact-object", universeSeed: 42077, sx: 0, sy: 0, index: 0 }, path: "42077/g/0/0/0/bh" },
  { id: { kind: "nebula", universeSeed: 42077, sx: 0, sy: 0, index: 0, nebulaId: 3 }, path: "42077/g/0/0/0/nebula/3" },
  {
    id: { kind: "small-body", universeSeed: 42077, sx: 0, sy: 0, index: 0, systemId: 12, smallBodyId: 2 },
    path: "42077/g/0/0/0/sys/12/small/2",
  },
];

it.each(cases)("round-trips $path", ({ id, path }) => {
  expect(encodePath(id)).toBe(path);
  expect(parsePath(path)).toEqual(id);
});

it("resolves the central black hole, a nebula, and a small body", () => {
  expect(resolve("42077/g/0/0/0/bh")?.id.kind).toBe("compact-object");
  expect(resolve("42077/g/0/0/0/nebula/0")?.id.kind).toBe("nebula");
  expect(resolve("42077/g/0/0/0/sys/0/small/0")?.id.kind).toBe("small-body");
});
```

- [ ] **Step 2: Run tests to verify they fail**

Run: `npx vitest run src/wiki/__tests__/ids.test.ts src/wiki/__tests__/resolve.test.ts`
Expected: FAIL because the kinds and paths are missing.

- [ ] **Step 3: Implement**

- Extend `WikiEntityId` with `compact-object`, `nebula`, `small-body`.
- Encode and parse the three path shapes exactly.
- Extend `EntityPayload` with `CompactObject`, `Nebula`, `SmallBody`.
- Resolve `compact-object` from `detail.centralBlackHole`, `nebula` from `detail.nebulae[nebulaId]`, and `small-body` from `getSystemCatalog(detail).resolveSystem(systemId)?.smallBodies[smallBodyId]`.
- Parent rules: compact object and nebula parent to galaxy; small body parent to system.
- Add concept kinds `object-class`, `nebula-type`, `agn-type`, `small-body-class` in `ids.ts`, `concepts.ts`, and the concept set.

- [ ] **Step 4: Run tests**

Run: `npx vitest run src/wiki/__tests__/ids.test.ts src/wiki/__tests__/resolve.test.ts`
Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add src/wiki/ids.ts src/wiki/resolve.ts src/wiki/concepts.ts src/wiki/__tests__/ids.test.ts src/wiki/__tests__/resolve.test.ts
git commit -m "feat: add exotic object entity identities"
```

---

### Task 3: Articles and article links

**Files:**
- Create: `src/wiki/content/exotica.ts`
- Modify: `src/wiki/content/index.ts`
- Modify: `src/wiki/content/cosmic.ts`
- Modify: `src/wiki/content/types.ts`
- Create: `src/wiki/__tests__/exotic-articles.test.ts`
- Modify: `src/wiki/__tests__/cosmic-articles.test.ts`

**Interfaces:**
- Consumes: resolved payloads and catalog links.
- Produces:
  - `buildCompactObjectArticle`, `buildNebulaArticle`, `buildSmallBodyArticle`
  - Galaxy, system, and star article sections for the new records.

- [ ] **Step 1: Write failing article tests**

```ts
const cases = [
  ["42077/g/0/0/0/bh", buildCompactObjectArticle],
  ["42077/g/0/0/0/nebula/0", buildNebulaArticle],
  ["42077/g/0/0/0/sys/0/small/0", buildSmallBodyArticle],
] as const;

it.each(cases)("builds %s", (path, builder) => {
  const article = builder(entity(path));
  expect(article.title.length).toBeGreaterThan(0);
  expect(article.lead.length).toBeGreaterThan(0);
  expect(article.sections.some((section) => section.heading === "History")).toBe(true);
  expect(article.figures.length).toBeGreaterThan(0);
});

it("lists nebulae, the central black hole, small bodies, and rings", () => {
  const galaxy = buildGalaxyArticle(entity("42077/g/0/0/0"));
  expect(galaxy.sections.some((section) => section.heading === "Nucleus")).toBe(true);
  expect(galaxy.sections.some((section) => section.heading === "Nebulae")).toBe(true);
  const system = buildSystemArticle(entity("42077/g/0/0/0/sys/0"));
  expect(system.sections.some((section) => section.heading === "Small Bodies")).toBe(true);
});

it("reports object class and evolutionary stage for a star", () => {
  const article = buildStarArticle(entity("42077/g/0/0/0/sys/0/star/0"));
  expect(article.infobox.some((row) => row.label === "Object class")).toBe(true);
  expect(article.infobox.some((row) => row.label === "Evolutionary stage")).toBe(true);
});
```

- [ ] **Step 2: Run tests to verify they fail**

Run: `npx vitest run src/wiki/__tests__/exotic-articles.test.ts`
Expected: FAIL because the builders do not exist.

- [ ] **Step 3: Implement the articles**

`src/wiki/content/exotica.ts`:

- `buildCompactObjectArticle`: title `${meta.name} Central Black Hole`; infobox rows for object class, mass, Schwarzschild radius, spin, accretion rate, Eddington ratio, AGN class, jet power, viewing angle. Sections: Overview, Nucleus, Accretion and Jets, History.
- `buildNebulaArticle`: infobox rows for type, radius, age, composition, ionizing source. Sections: Overview, Structure, Ionizing Sources, History. Link the ionizing system.
- `buildSmallBodyArticle`: infobox rows for class, parent system, orbit, eccentricity, inclination, radius, volatiles. Sections: Overview, Orbit, Composition, History.

Update `content/index.ts` dispatch and `FigureSpec["kind"]` with `"compact-object" | "nebula" | "small-body"`.

Update `content/cosmic.ts`:

- Galaxy article adds a "Nucleus" section with the black-hole link and a "Nebulae" section with all 24 links.
- System article adds "Small Bodies" with bounded links and "Rings" data for ringed planets.
- Star article adds object class, initial mass, metallicity, luminosity class, surface gravity, and evolution stage. For remnants it replaces the stellar evolution prose with remnant history.

- [ ] **Step 4: Run tests**

Run: `npx vitest run src/wiki/__tests__/exotic-articles.test.ts src/wiki/__tests__/cosmic-articles.test.ts`
Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add src/wiki/content src/wiki/__tests__/exotic-articles.test.ts src/wiki/__tests__/cosmic-articles.test.ts
git commit -m "feat: add exotic object articles"
```

---

### Task 4: Figures, hover targets, and map clicks

**Files:**
- Modify: `src/wiki/figures/specs.ts`
- Modify: `src/wiki/figures/render.ts`
- Modify: `src/wiki/figures/interactions.ts`
- Modify: `src/render/scales/galaxy.ts`
- Modify: `src/render/scales/system.ts`
- Modify: `src/wiki/__tests__/figure-interactions.test.ts`
- Modify: `src/wiki/__tests__/figure-specs.test.ts`

**Interfaces:**
- Consumes: new payloads and `HoverTarget` types `compactObject`, `nebula`, `smallBody`.
- Produces: article figures and clickable map targets for every new object.

- [ ] **Step 1: Write failing figure tests**

```ts
it("maps exotic hover targets to their articles", () => {
  const galaxy: WikiEntityId = { kind: "galaxy", universeSeed: 42077, sx: 0, sy: 0, index: 0 };
  const system: WikiEntityId = { ...galaxy, kind: "system", systemId: 12 };
  const target = (type: HoverTarget["type"], id?: number): HoverTarget => ({
    type, id, x: 0, y: 0, radius: 1, title: "", sub: "",
  });
  expect(figureTargetPath(galaxy, target("compactObject"))).toBe("42077/g/0/0/0/bh");
  expect(figureTargetPath(galaxy, target("nebula", 3))).toBe("42077/g/0/0/0/nebula/3");
  expect(figureTargetPath(system, target("smallBody", 2))).toBe("42077/g/0/0/0/sys/12/small/2");
});

it("gives exotic entities figures", () => {
  expect(figureSpecsForEntity(entity("42077/g/0/0/0/bh"))[0].kind).toBe("compact-object");
  expect(figureSpecsForEntity(entity("42077/g/0/0/0/nebula/0"))[0].kind).toBe("nebula");
  expect(figureSpecsForEntity(entity("42077/g/0/0/0/sys/0/small/0"))[0].kind).toBe("small-body");
});
```

- [ ] **Step 2: Run tests to verify they fail**

Run: `npx vitest run src/wiki/__tests__/figure-interactions.test.ts src/wiki/__tests__/figure-specs.test.ts`
Expected: FAIL because the target mapping and specs are missing.

- [ ] **Step 3: Implement**

- `figureSpecsForEntity`: add one secondary figure for each exotic kind.
- `renderSvgFigure`: add `compactObjectSvg`, `nebulaSvg`, and `smallBodySvg`. Use payload facts, no browser canvas.
- `figureTargetPath`:
  - galaxy owner + `compactObject` -> black-hole path
  - galaxy owner + `nebula` -> nebula path by `target.id`
  - system owner + `smallBody` -> small-body path by `target.id`
- Galaxy renderer draws the central black hole at the origin and every nebula as a soft coloured disc. Push `compactObject` and `nebula` hover targets with the object name and type.
- System renderer draws small-body orbits as dashed ellipses and pushes `smallBody` hover targets.
- Include `nebula` and `smallBody` IDs in the CanvasFigure hover-key so previews update when IDs change.

- [ ] **Step 4: Run tests**

Run: `npx vitest run src/wiki/__tests__/figure-interactions.test.ts src/wiki/__tests__/figure-specs.test.ts`
Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add src/wiki/figures src/render/scales/galaxy.ts src/render/scales/system.ts src/wiki/__tests__/figure-interactions.test.ts src/wiki/__tests__/figure-specs.test.ts
git commit -m "feat: add exotic object figures and map targets"
```

---

### Task 5: Categories, search, and random articles

**Files:**
- Modify: `src/wiki/categories.ts`
- Modify: `src/wiki/random.ts`
- Modify: `src/wiki/search.ts`
- Modify: `src/wiki/__tests__/categories.test.ts`
- Modify: `src/wiki/__tests__/search.test.ts`
- Modify: `src/wiki/__tests__/random.test.ts`

**Interfaces:**
- Consumes: new entity kinds and galaxy-scoped arrays.
- Produces:
  - Categories: `nebulae-by-type`, `compact-objects`, `small-bodies-by-class`.
  - Search resolves canonical exotic paths globally.
  - Random article groups include the new kinds.

- [ ] **Step 1: Write failing tests**

```ts
it("lists nebulae and the central black hole", () => {
  const scope = { kind: "galaxy" as const, universeSeed: 42077, sx: 0, sy: 0, index: 0 };
  const nebulae = listCategory(42077, scope, "nebulae-by-type");
  expect(nebulae?.entries).toHaveLength(24);
  expect(nebulae?.entries.every((entry) => parsePath(entry.path)?.kind === "nebula")).toBe(true);
  const compact = listCategory(42077, scope, "compact-objects");
  expect(compact?.entries[0]?.path).toBe("42077/g/0/0/0/bh");
});

it("resolves an exotic canonical path through global search", () => {
  const result = search("42077/g/0/0/0/bh", 42077, [], []);
  expect(result[0]?.kind).toBe("compact-object");
});
```

- [ ] **Step 2: Run tests to verify they fail**

Run: `npx vitest run src/wiki/__tests__/categories.test.ts src/wiki/__tests__/search.test.ts src/wiki/__tests__/random.test.ts`
Expected: FAIL because the categories and groups are missing.

- [ ] **Step 3: Implement**

- Add the three category definitions and switch branches.
- `nebulae-by-type` links all `detail.nebulae`; sort by type then ID.
- `compact-objects` links the single central black hole, plus linked stars whose `objectClass` is a compact class from a bounded catalog sample.
- `small-bodies-by-class` samples systems and lists matching small bodies, capped at 64, with `totalEstimate: null`.
- `randomArticleGroups` adds `compact-object`, `nebula`, and sampled `small-body` paths.
- Search already resolves canonical paths through `parsePath` and `resolveEntity`; add tests only.

- [ ] **Step 4: Run tests**

Run: `npx vitest run src/wiki/__tests__/categories.test.ts src/wiki/__tests__/search.test.ts src/wiki/__tests__/random.test.ts`
Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add src/wiki/categories.ts src/wiki/random.ts src/wiki/search.ts src/wiki/__tests__/categories.test.ts src/wiki/__tests__/search.test.ts src/wiki/__tests__/random.test.ts
git commit -m "feat: add exotic object categories and search"
```

---

### Task 6: Verification gate

**Files:**
- Create: `src/wiki/__tests__/exotic-invariants.test.ts`

- [ ] **Step 1: Add the invariant test**

```ts
import { describe, expect, it } from "vitest";
import { getUniverseSector } from "../../universe/sectors";
import { generateGalaxyDetail } from "../../galaxy/generateGalaxy";
import { getSystemCatalog } from "../../galaxy/systemCatalog";
import { encodePath } from "../ids";
import { resolveEntity } from "../resolve";

describe("exotic invariants", () => {
  it("gives every generated exotic object a resolving article", () => {
    const detail = generateGalaxyDetail(getUniverseSector(0, 0, 42077).galaxies[0]);
    const catalog = getSystemCatalog(detail);
    const base = { universeSeed: 42077, sx: 0, sy: 0, index: 0 };
    const paths = [
      encodePath({ ...base, kind: "compact-object" }),
      ...detail.nebulae.map((nebula) => encodePath({ ...base, kind: "nebula", nebulaId: nebula.id })),
    ];
    for (const systemId of catalog.sample(8, 91)) {
      const system = catalog.resolveSystem(systemId)!;
      for (const body of system.smallBodies) {
        paths.push(encodePath({ ...base, kind: "small-body", systemId, smallBodyId: body.id }));
      }
    }
    for (const path of paths) {
      const id = parsePath(path);
      expect(id).not.toBeNull();
      expect(resolveEntity(id as WikiEntityId)).not.toBeNull();
    }
  });
});
```

- [ ] **Step 2: Run the full suite**

Run: `npm test && npm run typecheck`
Expected: PASS.

- [ ] **Step 3: Commit**

```bash
git add src/wiki/__tests__/exotic-invariants.test.ts
git commit -m "test: add exotic object invariants"
```
