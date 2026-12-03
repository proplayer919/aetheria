# Physics Foundation Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Replace approximate stellar, planetary, atmospheric, geological, and biological formulas with one tested `src/physics` rule set, then make every generator consume it.

**Architecture:** New modules under `src/physics` own constants, units, and relations. Generators compose them. Tests assert physical identities and real-world bounds. Shared type additions land first so later plans can run in parallel without editing `src/types.ts`.

**Tech Stack:** TypeScript strict, Vitest, existing `src/lib/prng.ts`.

**Spec:** `docs/superpowers/specs/2026-12-03-aetheria-catalog-physics-design.md`

## Global Constraints

- No new runtime dependency.
- All formulas use SI or explicitly named astronomical units.
- Every relation records its source basis in a comment and exposes one typed function.
- Deterministic output for a fixed seed.
- TypeScript strict mode stays on.
- Run `npm test` and `npm run typecheck` before each commit.

## Review Focus

- A star whose `L = 4πR²σT⁴` identity fails after unit conversion.
- A planet whose surface gravity contradicts its mass and radius.
- An atmosphere whose composition does not sum to 100.
- A mineral whose hardness lies outside its real species range.
- A predator whose biomass exceeds the trophic support of its prey.

---

### Task 1: Shared type additions

**Files:**
- Modify: `src/types.ts`
- Modify: `src/wiki/content/types.ts`

**Interfaces:**
- Consumes: nothing.
- Produces: optional fields used by all later plans. Later plans make them required after every constructor updates.

- [ ] **Step 1: Add the physics and entity fields**

Add to `src/types.ts`:

```ts
export type CompactClass =
  | "white-dwarf"
  | "neutron-star"
  | "pulsar"
  | "magnetar"
  | "stellar-black-hole"
  | "intermediate-black-hole"
  | "supermassive-black-hole";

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
```

Add optional fields:

```ts
// GalaxyMeta
metallicity?: number;

// Star
objectClass?: string;
initialMassSolar?: number;
metallicity?: number;
luminosityClass?: string;
surfaceGravity?: number;
evolutionStage?: string;

// SolidPlanet
rings?: PlanetRing[];

// StarSystem
smallBodies?: SmallBody[];

// Cartography
speciesPins?: SpeciesPin[];

// GalaxyDetail
catalog?: unknown;
centralBlackHole?: CompactObject;
nebulae?: Nebula[];

// Culture (migration bridge)
systemCount?: number;
sampleSystemIds?: number[];
```

Add `"compactObject" | "nebula" | "smallBody"` to `HoverTarget["type"]`.

Add `"compact-object" | "nebula" | "small-body"` to `FigureSpec["kind"]` in `src/wiki/content/types.ts`.

- [ ] **Step 2: Run typecheck**

Run: `npm run typecheck`
Expected: PASS. New fields are optional, so existing constructors still compile.

- [ ] **Step 3: Commit**

```bash
git add src/types.ts src/wiki/content/types.ts
git commit -m "feat: add physics and exotic object type fields"
```

---

### Task 2: Constants and stellar relations

**Files:**
- Create: `src/physics/constants.ts`
- Create: `src/physics/stars.ts`
- Test: `src/physics/__tests__/stars.test.ts`

**Interfaces:**
- Consumes: `randFloat` from `src/lib/prng.ts`.
- Produces:
  - `AU_M`, `SOLAR_MASS_KG`, `SOLAR_RADIUS_M`, `SOLAR_LUM_W`, `EARTH_MASS_KG`, `EARTH_RADIUS_M`, `G`, `SIGMA_SB`, `K_B`, `YEAR_S`, `PARSEC_M`, `SUN_TEFF_K`, `SUN_METALLICITY`.
  - `sampleInitialMass(seed: number): number`
  - `massLuminosity(massSolar: number): number`
  - `massRadius(massSolar: number): number`
  - `effectiveTemperatureK(lumSolar: number, radiusSolar: number): number`
  - `colorForTemperature(tempK: number): string`
  - `spectralForTemperature(tempK: number): { code: string; color: string }`
  - `surfaceGravityCgs(massSolar: number, radiusSolar: number): number`
  - `luminosityClass(massSolar: number, radiusSolar: number): string`
  - `mainSequenceLifetimeGyr(massSolar: number): number`
  - `remnantFor(massSolar: number, metallicity: number): CompactClass`
  - `meanMultiplicity(input: { morphology: string; ageGyr: number; metallicity: number }): number`
  - `multiplicityProbabilities(mean: number): { single: number; binary: number; triple: number }`
  - `sampleStar(seed: number, metallicity: number, ageGyr: number, forcedMassSolar?: number): { massSolar: number; radiusSolar: number; lumSolar: number; tempK: number; spectral: string; color: string; luminosityClass: string; surfaceGravity: number }`
  - `habitableZoneAu(lumSolar: number): [number, number]`
  - `snowLineAu(lumSolar: number): number`

- [ ] **Step 1: Write failing tests**

```ts
import { describe, expect, it } from "vitest";
import {
  effectiveTemperatureK,
  habitableZoneAu,
  massLuminosity,
  massRadius,
  meanMultiplicity,
  multiplicityProbabilities,
  sampleInitialMass,
  sampleStar,
  snowLineAu,
} from "../stars";

const close = (actual: number, expected: number, tolerance = 0.02) =>
  expect(Math.abs(actual - expected) / Math.max(1e-9, Math.abs(expected))).toBeLessThan(tolerance);

describe("stellar physics", () => {
  it("reproduces the solar luminosity and radius", () => {
    close(massLuminosity(1), 1);
    close(massRadius(1), 1);
    close(effectiveTemperatureK(1, 1), 5772, 0.01);
  });

  it("uses the Stefan-Boltzmann identity for every sampled star", () => {
    for (let seed = 1; seed <= 40; seed++) {
      const star = sampleStar(seed, 1, 4);
      const derived = effectiveTemperatureK(star.lumSolar, star.radiusSolar);
      close(star.tempK, derived, 0.01);
    }
  });

  it("samples a finite positive initial mass", () => {
    for (let seed = 1; seed <= 200; seed++) {
      const mass = sampleInitialMass(seed);
      expect(mass).toBeGreaterThanOrEqual(0.08);
      expect(mass).toBeLessThanOrEqual(150);
    }
  });

  it("keeps multiplicity probabilities exact", () => {
    for (const mean of [1.2, 1.35, 1.6]) {
      const p = multiplicityProbabilities(mean);
      expect(p.single + p.binary + p.triple).toBeCloseTo(1, 10);
      expect(p.single + 2 * p.binary + 3 * p.triple).toBeCloseTo(mean, 10);
      expect(p.single).toBeGreaterThanOrEqual(0);
      expect(p.binary).toBeGreaterThanOrEqual(0);
      expect(p.triple).toBeGreaterThanOrEqual(0);
    }
    expect(meanMultiplicity({ morphology: "Spiral", ageGyr: 2, metallicity: 1 })).toBeGreaterThan(1);
    expect(meanMultiplicity({ morphology: "Elliptical", ageGyr: 11, metallicity: 1 })).toBeLessThan(1.8);
  });

  it("orders the habitable zone inside the snow line", () => {
    const [inner, outer] = habitableZoneAu(1);
    expect(inner).toBeGreaterThan(0.7);
    expect(outer).toBeGreaterThan(inner);
    expect(snowLineAu(1)).toBeGreaterThan(outer);
  });
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `npx vitest run src/physics/__tests__/stars.test.ts`
Expected: FAIL because `src/physics/stars.ts` does not exist.

- [ ] **Step 3: Implement constants and relations**

Use `massLuminosity` piecewise: `0.23 M^2.3` below 0.43, `M^4` from 0.43 to 2, `1.4 M^3.5` from 2 to 55, `32000 M` above 55. Use `massRadius` piecewise: `M^0.8` below 1, `M^0.57` from 1 to 20, `20^0.57 * (M/20)^0.5` above 20. Use Kopparapu-style habitable zone coefficients:
`inner = sqrt(L / 1.776)`, `outer = sqrt(L / 0.32)`, snow line `2.7 * sqrt(L)`.
`meanMultiplicity` interpolates 1.2 for young disks to 1.6 for old ellipticals, clamped, then `multiplicityProbabilities` fixes `triple = 0.1`, solves `binary = mean - 1 - 2 * triple`, clamps to `[0, 1 - triple]`, and derives `single = 1 - binary - triple`.

- [ ] **Step 4: Run test to verify it passes**

Run: `npx vitest run src/physics/__tests__/stars.test.ts`
Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add src/physics/constants.ts src/physics/stars.ts src/physics/__tests__/stars.test.ts
git commit -m "feat: add stellar physics relations"
```

---

### Task 3: Orbital, atmospheric, and planetary relations

**Files:**
- Create: `src/physics/orbits.ts`
- Create: `src/physics/atmospheres.ts`
- Create: `src/physics/planets.ts`
- Test: `src/physics/__tests__/orbits.test.ts`
- Test: `src/physics/__tests__/planets.test.ts`

**Interfaces:**
- Consumes: constants from Task 2.
- Produces:
  - `keplerPeriodYears(orbitAu: number, totalMassSolar: number): number`
  - `hillRadiusAu(orbitAu: number, planetMassEarth: number, starMassSolar: number): number`
  - `rocheLimitAu(planetRadiusEarth: number, planetDensityGcc: number, primaryMassSolar: number): number`
  - `escapeVelocityKms(massEarth: number, radiusEarth: number): number`
  - `jeansEscapeParameter(tempK: number, molecularMassAmu: number, escapeVelocityKms: number): number`
  - `retainsGas(tempK: number, molecularMassAmu: number, escapeVelocityKms: number, escapeTimeGyr: number): boolean`
  - `scaleHeightKm(tempK: number, meanMolecularMassAmu: number, gravityG: number): number`
  - `equilibriumTemperatureK(lumSolar: number, orbitAu: number, bondAlbedo: number): number`
  - `massRadiusEarth(massEarth: number, planetClass: string): number`
  - `bulkDensityGcc(massEarth: number, radiusEarth: number): number`
  - `classifyPlanet(input: { massEarth: number; radiusEarth: number; equilibriumTempK: number; hasAtmosphere: boolean }): "terrestrial" | "super-earth" | "mini-neptune" | "ice-giant" | "gas-giant" | "dwarf"`

- [ ] **Step 1: Write failing tests**

```ts
import { describe, expect, it } from "vitest";
import { hillRadiusAu, keplerPeriodYears, rocheLimitAu } from "../orbits";
import { escapeVelocityKms } from "../atmospheres";
import { bulkDensityGcc, equilibriumTemperatureK } from "../planets";

describe("orbital physics", () => {
  it("gives Earth a one-year period", () => {
    expect(keplerPeriodYears(1, 1)).toBeCloseTo(1, 6);
  });

  it("gives Earth a Hill radius near 0.01 AU", () => {
    expect(hillRadiusAu(1, 1, 1)).toBeGreaterThan(0.005);
    expect(hillRadiusAu(1, 1, 1)).toBeLessThan(0.02);
  });

  it("keeps the Roche limit inside the Hill radius for a rocky planet", () => {
    expect(rocheLimitAu(1, 5.5, 1)).toBeLessThan(hillRadiusAu(1, 1, 1));
  });
});

describe("planetary physics", () => {
  it("gives Earth the standard escape velocity", () => {
    expect(escapeVelocityKms(1, 1)).toBeCloseTo(11.19, 0);
  });

  it("gives Earth an equilibrium temperature near 255 K at bond albedo 0.3", () => {
    expect(equilibriumTemperatureK(1, 1, 0.3)).toBeCloseTo(255, 0);
  });

  it("computes Earth's bulk density", () => {
    expect(bulkDensityGcc(1, 1)).toBeCloseTo(5.51, 1);
  });
});
```

- [ ] **Step 2: Run tests to verify they fail**

Run: `npx vitest run src/physics/__tests__/orbits.test.ts src/physics/__tests__/planets.test.ts`
Expected: FAIL because modules do not exist.

- [ ] **Step 3: Implement**

`keplerPeriodYears = sqrt(a^3 / M)`. `hillRadiusAu = a * (m / (3M))^(1/3)`. `rocheLimitAu` uses `2.44 * R * (rho_primary / rho_planet)^(1/3)` with the primary density from `M / (4/3 π R^3)`. `escapeVelocityKms = 11.186 * sqrt(m / r)`. `equilibriumTemperatureK = 278.5 * (1 - albedo)^0.25 * L^0.25 / sqrt(a)`. `massRadiusEarth` uses `M^0.28` for terrestrial and super-Earth, `M^0.55` for giants. `bulkDensityGcc = 5.514 * m / r^3`.

- [ ] **Step 4: Run tests to verify they pass**

Run: `npx vitest run src/physics/__tests__/orbits.test.ts src/physics/__tests__/planets.test.ts`
Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add src/physics/orbits.ts src/physics/atmospheres.ts src/physics/planets.ts src/physics/__tests__/orbits.test.ts src/physics/__tests__/planets.test.ts
git commit -m "feat: add orbital atmospheric and planetary physics"
```

---

### Task 4: Geology, biology, compact-object, and galaxy relations

**Files:**
- Create: `src/physics/geology.ts`
- Create: `src/physics/biology.ts`
- Create: `src/physics/compact.ts`
- Create: `src/physics/galaxy.ts`
- Test: `src/physics/__tests__/composition.test.ts`

**Interfaces:**
- Consumes: `hashSeed`, `randRange` from `src/lib/prng.ts`.
- Produces:
  - `MINERAL_SPECIES` with real formulas, crystal systems, luster, and Mohs ranges.
  - `mineralsForPlanet(input: { seed: number; metallicity: number; planetType: string }): Array<{ species: (typeof MINERAL_SPECIES)[number]; abundancePct: number; economicValue: number; mohsHardness: number }>`
  - `TROPHIC_EFFICIENCY_RANGE: readonly [0.05, 0.2]`
  - `predatorBiomassLimit(preyBiomass: number): number`
  - `schwarzschildRadiusKm(massSolar: number): number`
  - `eddingtonLuminosityW(massSolar: number): number`
  - `agnClass(input: { eddingtonRatio: number; jetPowerW: number; viewingAngleDeg: number }): CompactObject["agnClass"]`
  - `centralBlackHoleMassSolar(input: { starCountBillions: number; morphology: string; ageGyr: number }): number`
  - `galaxyDensityAt(input: { morphology: string; armCount: number; tilt: number; worldRadius: number }, x: number, y: number): number`
  - `galaxyRegionAt(input: { morphology: string; armCount: number; tilt: number; worldRadius: number }, x: number, y: number): string`

- [ ] **Step 1: Write failing tests**

```ts
import { describe, expect, it } from "vitest";
import { MINERAL_SPECIES, mineralsForPlanet } from "../geology";
import { predatorBiomassLimit } from "../biology";
import { agnClass, schwarzschildRadiusKm } from "../compact";
import { centralBlackHoleMassSolar, galaxyDensityAt } from "../galaxy";

describe("composition physics", () => {
  it("uses real mineral formulas and hardness ranges", () => {
    expect(MINERAL_SPECIES.length).toBeGreaterThanOrEqual(12);
    expect(MINERAL_SPECIES.every((m) => m.formula.length > 0 && m.mohsMin <= m.mohsMax)).toBe(true);
    for (const mineral of mineralsForPlanet({ seed: 7, metallicity: 1, planetType: "Terrestrial" })) {
      expect(mineral.mohsHardness).toBeGreaterThanOrEqual(mineral.species.mohsMin);
      expect(mineral.mohsHardness).toBeLessThanOrEqual(mineral.species.mohsMax);
    }
  });

  it("limits predator biomass to the trophic range", () => {
    expect(predatorBiomassLimit(1000)).toBeCloseTo(200, 6);
  });

  it("scales black hole radius with mass", () => {
    expect(schwarzschildRadiusKm(1)).toBeCloseTo(2.95, 1);
    expect(schwarzschildRadiusKm(10)).toBeGreaterThan(schwarzschildRadiusKm(1));
  });

  it("labels an edge-on jet as a blazar or radio galaxy only when accreting", () => {
    expect(agnClass({ eddingtonRatio: 0, jetPowerW: 0, viewingAngleDeg: 90 })).toBe("quiet");
    expect(["blazar", "radio-galaxy", "quasar"]).toContain(
      agnClass({ eddingtonRatio: 0.5, jetPowerW: 1e38, viewingAngleDeg: 5 }),
    );
  });

  it("produces a positive galaxy density and a named region", () => {
    const galaxy = { morphology: "Spiral", armCount: 4, tilt: 0.6, worldRadius: 620 };
    expect(galaxyDensityAt(galaxy, 100, 20)).toBeGreaterThan(0);
    expect(typeof galaxyDensityAt(galaxy, 0, 0)).toBe("number");
    expect(centralBlackHoleMassSolar({ starCountBillions: 100, morphology: "Spiral", ageGyr: 8 })).toBeGreaterThan(1e6);
  });
});
```

- [ ] **Step 2: Run tests to verify they fail**

Run: `npx vitest run src/physics/__tests__/composition.test.ts`
Expected: FAIL because modules do not exist.

- [ ] **Step 3: Implement**

Include at least these real species: ulvöspinel (Fe₂TiO₄, cubic, 5.5–6), enargite (Cu₃AsS₄, orthorhombic, 3–3.5), spodumene (LiAlSi₂O₆, monoclinic, 6.5–7), zircon (ZrSiO₄, tetragonal, 7.5), beryl (Be₃Al₂Si₆O₁₈, hexagonal, 7.5–8), molybdenite (MoS₂, hexagonal, 1–1.5), rhodochrosite (MnCO₃, trigonal, 3.5–4), hematite (Fe₂O₃, trigonal, 5–6.5), magnetite (Fe₃O₄, cubic, 5.5–6.5), quartz (SiO₂, trigonal, 7), calcite (CaCO₃, trigonal, 3), galena (PbS, cubic, 2.5), sphalerite (ZnS, cubic, 3.5–4), chalcopyrite (CuFeS₂, tetragonal, 3.5–4), apatite (Ca₅(PO₄)₃(F,Cl,OH), hexagonal, 5), gypsum (CaSO₄·2H₂O, monoclinic, 2), halite (NaCl, cubic, 2.5), corundum (Al₂O₃, trigonal, 9), diamond (C, cubic, 10), graphite (C, hexagonal, 1–2).

`galaxyDensityAt` uses a bulge term, logarithmic spiral arms, and a disk taper. `galaxyRegionAt` returns `Cradle Sector`, `Galactic Bulge`, `Spiral Arm <n>`, `Spheroid Halo`, or `Starburst Knot` from position and morphology.

- [ ] **Step 4: Run tests to verify they pass**

Run: `npx vitest run src/physics/__tests__/composition.test.ts`
Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add src/physics/geology.ts src/physics/biology.ts src/physics/compact.ts src/physics/galaxy.ts src/physics/__tests__/composition.test.ts
git commit -m "feat: add composition and compact object physics"
```

---

### Task 5: Star generation consumes physics

**Files:**
- Modify: `src/galaxy/generateStarSystem.ts`
- Modify: `src/galaxy/catalog.ts`
- Test: `src/physics/__tests__/star-generation.test.ts`

**Interfaces:**
- Consumes: Task 2 functions.
- Produces: `Star` records with `objectClass`, `initialMassSolar`, `metallicity`, `luminosityClass`, `surfaceGravity`, `evolutionStage`. `generateStarSystem` keeps its current signature until the catalog plan changes it.

- [ ] **Step 1: Write the failing generation test**

```ts
import { describe, expect, it } from "vitest";
import { generateStarSystem } from "../../galaxy/generateStarSystem";
import { effectiveTemperatureK } from "../stars";

describe("star generation", () => {
  it("derives temperature from luminosity and radius", () => {
    const system = generateStarSystem(3, 12345, 10, 20, "Spiral Arm 1", 1.0, null);
    for (const star of system.stars) {
      const derived = effectiveTemperatureK(star.lumSolar, star.radiusSolar);
      expect(Math.abs(star.tempK - derived) / derived).toBeLessThan(0.01);
      expect(star.initialMassSolar).toBeGreaterThan(0);
      expect(star.luminosityClass).toBeTruthy();
    }
  });
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `npx vitest run src/physics/__tests__/star-generation.test.ts`
Expected: FAIL because `Star` lacks the new fields.

- [ ] **Step 3: Implement**

Replace fixed spectral-class draws with `sampleStar(hashSeed(sSeed, 20 + i), metallicity, ageGyr, forceHomeworld && i === 0 ? 1 : undefined)`. Keep `forceHomeworld` until the catalog plan removes it. Set `orbitRadiusPx` and `orbitSpeed` from existing visual rules. Derive `systemAgeGyr` before the star loop.

- [ ] **Step 4: Run test to verify it passes**

Run: `npx vitest run src/physics/__tests__/star-generation.test.ts`
Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add src/galaxy/generateStarSystem.ts src/galaxy/catalog.ts src/physics/__tests__/star-generation.test.ts
git commit -m "feat: generate stars from stellar physics"
```

---

### Task 6: Planet, geology, and ecology generation consume physics

**Files:**
- Modify: `src/planet/generatePlanet.ts`
- Modify: `src/planet/geology.ts`
- Modify: `src/planet/ecology.ts`
- Test: `src/physics/__tests__/planet-generation.test.ts`

**Interfaces:**
- Consumes: Tasks 2–4.
- Produces: generated planets whose mass, radius, gravity, temperature, atmosphere, minerals, and trophic populations obey the physics relations.

- [ ] **Step 1: Write the failing generation test**

```ts
import { describe, expect, it } from "vitest";
import { generateStarSystem } from "../../galaxy/generateStarSystem";

describe("planet generation", () => {
  it("keeps gravity, atmospheres, minerals, and trophic limits consistent", () => {
    const system = generateStarSystem(9, 99123, 30, 40, "Spiral Arm 2", 0.9, null);
    for (const planet of system.planets) {
      if (planet.isBelt) continue;
      expect(Math.abs(planet.gravityG - planet.massEarth / planet.radiusEarth ** 2)).toBeLessThan(0.01);
      const total = planet.atmosphere.reduce((sum, gas) => sum + gas.pct, 0);
      expect(Math.abs(total - 100)).toBeLessThanOrEqual(1);
      for (const mineral of planet.geology.minerals) {
        expect(mineral.mohsHardness).toBeGreaterThanOrEqual(1);
        expect(mineral.mohsHardness).toBeLessThanOrEqual(10);
      }
      if (planet.ecology.hasBiosphere) {
        expect(planet.ecology.producers.length).toBeGreaterThan(0);
        expect(planet.ecology.prey.length).toBeGreaterThan(0);
        expect(planet.ecology.predators.length).toBeGreaterThan(0);
      }
    }
  });
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `npx vitest run src/physics/__tests__/planet-generation.test.ts`
Expected: FAIL because hardness is still random and atmospheres may not sum exactly.

- [ ] **Step 3: Implement**

Use `equilibriumTemperatureK` with a class-dependent bond albedo. Use `massRadiusEarth` and `bulkDensityGcc`. Use `escapeVelocityKms` and `retainsGas` to gate atmospheres; normalize the emitted composition to 100. Replace the seven-mineral table with `mineralsForPlanet`. Keep fictional vernacular names, but keep real formulas, crystal systems, and hardness ranges. Make `generatePlanetEcology` size predator populations from `predatorBiomassLimit` and producer energy.

- [ ] **Step 4: Run test to verify it passes**

Run: `npx vitest run src/physics/__tests__/planet-generation.test.ts`
Expected: PASS.

- [ ] **Step 5: Run the full suite and typecheck**

Run: `npm test && npm run typecheck`
Expected: PASS.

- [ ] **Step 6: Commit**

```bash
git add src/planet/generatePlanet.ts src/planet/geology.ts src/planet/ecology.ts src/physics/__tests__/planet-generation.test.ts
git commit -m "feat: generate planets from physical relations"
```

---

### Task 7: Verification gate

**Files:**
- Test: `src/physics/__tests__/invariants.test.ts`

- [ ] **Step 1: Add a cross-generator invariant test**

```ts
import { describe, expect, it } from "vitest";
import { generateStarSystem } from "../../galaxy/generateStarSystem";
import { effectiveTemperatureK, habitableZoneAu } from "../stars";

describe("cross-generator invariants", () => {
  it("keeps every generated system physically bounded", () => {
    for (let seed = 1; seed <= 60; seed++) {
      const system = generateStarSystem(seed, seed * 7919, seed, -seed, "Spiral Arm 1", 0.8, null);
      expect(system.habZoneAu[0]).toBeCloseTo(habitableZoneAu(system.totalLum)[0], 1);
      expect(system.habZoneAu[1]).toBeCloseTo(habitableZoneAu(system.totalLum)[1], 1);
      for (const star of system.stars) {
        expect(Math.abs(star.tempK - effectiveTemperatureK(star.lumSolar, star.radiusSolar)) / star.tempK).toBeLessThan(0.01);
      }
    }
  });
});
```

- [ ] **Step 2: Run all tests and typecheck**

Run: `npm test && npm run typecheck`
Expected: PASS.

- [ ] **Step 3: Commit**

```bash
git add src/physics/__tests__/invariants.test.ts
git commit -m "test: add cross-generator physics invariants"
```
