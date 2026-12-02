# Aetheria: Lazy System Catalog, Physical Accuracy, and Exotic Objects

Date: 2026-12-03
Status: awaiting approval

## Intent

Aetheria currently calls a fixed set of 220 generated systems per galaxy its
"catalogue" (`src/galaxy/generateGalaxy.ts:499`), while galaxy metadata claims
billions of stars. Opening a galaxy therefore shows a sparse sample presented
as a complete catalog, and system IDs only exist for that sample.

This design makes the catalog honest and effectively complete:

- Every galaxy owns a finite, multiplicity-corrected system count derived from
  its star estimate.
- Every system has a deterministic catalog ID, position, article URL, and
  generated content.
- System records generate lazily. No array of billions is materialized.
- The galaxy map draws a deterministic level-of-detail (LOD) subset. Every
  drawn point is a real system; zooming reveals a denser subset.
- Physical, chemical, geological, atmospheric, orbital, and biological fields
  follow one shared rule set built from published relations and real ranges.
- Compact objects, nebulae, small bodies, and galactic-scale active objects
  become first-class generated entities.
- Planet terrain maps expose mineral deposits and trophic species as hover and
  click targets.

The catalog is finite because it is based on the galaxy's estimated star count.
It is not an infinite procedural background. It is also not a materialized list;
only the parts being rendered, read, or linked are generated.

## Goals

- Replace the 220-system array with a lazy quadtree catalog whose root count is
  the galaxy's multiplicity-corrected system estimate.
- Keep the existing URL shape `/g/<sx>/<sy>/<index>/sys/<systemId>` so deep
  links continue to parse. System IDs remain safe integers.
- Make galaxy, cluster, region, system, planet, mineral, species, and new
  object articles resolve from the catalog without requiring a full galaxy
  scan.
- Introduce a shared `src/physics` module for units, constants, and relations.
  Every generator consumes it; no generator repeats an approximate formula.
- Add physically constrained stellar remnants, nebulae, small bodies, rings,
  supermassive black holes, active galactic nuclei, jets, and tidal streams.
- Add species pins to planet terrain maps. Mineral pins remain and gain more
  useful data.
- Keep deterministic generation for a fixed universe seed and generator
  version.
- Keep first paint and canvas frames within a fixed budget.

## Non-goals

- Drawing every system of a galaxy at once. A viewport cannot draw 10^11
  points. LOD is the contract.
- A stable catalog across generator versions. Changing generators may change
  IDs, positions, and content, as the current design already permits.
- Real ephemerides, current sky positions, or observational data for fictional
  objects.
- Empirical truth claims for invented species, cultures, languages, or
  polities. Their physical and biological constraints are consistent; their
  existence is fiction.
- Server-side generation, databases, accounts, or new runtime dependencies.
- Exhaustive category pages listing billions of entries. Categories show
  counts plus deterministic samples and support ID lookup.
- Pixel-accurate scientific visualization. Figures remain explanatory diagrams
  and clearly non-to-scale where needed.

## Anti-goals

- A galaxy article that lists 220 systems while claiming billions.
- An interactive star that does not correspond to a catalog entry.
- Hover targets that look interactive but have no article.
- A black hole drawn as a decorative glow with no mass, origin, or article.
- Random mineral hardness values that contradict the named mineral.
- Oxygen atmospheres without a biosphere or another credible source.
- Habitable worlds outside a physically valid temperature, pressure, and
  volatile envelope.
- Pages that present estimates as exact measurements.
- Physics formulas duplicated in multiple generators with different constants.

## Accuracy Standard

"100% accurate" is not a testable claim. The accepted standard is a physically
consistent rule set:

1. Every physical quantity has units and derives from a documented relation or
   a real-world range.
2. Generated values satisfy invariants and bounds checked by tests.
3. Named real substances use real formulas, crystal systems, and hardness
   ranges.
4. Objects exist only where their formation channel, age, and environment allow
   them.
5. Estimates are labelled as estimates in prose and infoboxes.
6. Sources are recorded beside the relations in `src/physics`, so a reviewer can
   verify the coefficient or range.

The project does not claim that stellar-structure models, climate models, or
ecology models are exact. It claims consistency and traceability. Fictional
species and cultures remain speculative and are outside empirical truth claims.

## Constraints

- Vite + React + TypeScript, client only, no backend.
- Existing deterministic PRNG helpers in `src/lib/prng.ts`.
- Existing article, figure, category, search, and routing architecture stays.
- Generated arrays are allowed only for bounded samples, not for whole galaxies.
- A single canvas frame budget: at most 6,000 galaxy-map system stubs and 6,000
  galaxy hover targets. Hover lookup uses a spatial grid, not a linear scan.
- The LOD field is cached on an offscreen canvas and redrawn only when the
  camera, viewport, or galaxy changes. It is not rebuilt every animation frame.
- The 4,200 decorative `starField` points are removed. Every star drawn on the
  galaxy map is a catalog system stub.
- Article pages must resolve a deep system, planet, or object link without
  generating a galaxy-sized array.
- Every link emitted by an article builder must resolve through `parsePath` and
  `resolveEntity`.
- TypeScript strict mode stays on. Plain CSS stays.
- No new runtime dependency. Test-only dependencies may be added only if they
  save substantial numerical-test effort.

## Approaches Considered

### System catalog

1. **Tiled lazy quadtree (chosen).** A deterministic quadtree covers the galaxy
   plane. The root count is the multiplicity-corrected system estimate. Each
   node splits its count among four children by integrating a density field,
   with largest-remainder rounding so child counts sum exactly to the parent.
   A system ID is its ordinal in depth-first quadtree order plus a local index.
   A node's first ID is computable from its path prefix, so any ID resolves
   without building the tree. Visible tiles generate only their own systems.

   This gives exact finite totals, spatial locality, cheap viewport queries, and
   stable IDs. It requires a catalog module and a broad refactor away from
   `galaxy.systems[]`.

2. **Global integer index plus a space-filling curve.** IDs stay `0..N-1` and a
   Hilbert curve maps them into a density-weighted disk. Simple external IDs,
   but viewport queries require an inverse density transform and exact totals
   under spiral structure are awkward.

3. **Fixed render layer plus lazy lookup.** Keep a few thousand visible systems
   and generate new ones only on click. Smallest change, but most drawn points
   would not be catalog entries. Rejected.

### Physics

1. **Shared relation module (chosen).** `src/physics` owns constants, units,
   stellar relations, orbital mechanics, atmospheric retention, geological
   composition, and compact-object evolution. Generators compose these
   functions.

2. **Inline formulas per generator.** Less structure, but duplicate constants
   drift and tests cannot enforce one standard.

3. **Embedded external tables.** Accurate for specific stars, but the project
   generates arbitrary galaxies and has no runtime data budget or dependency
   policy for large tables.

## Catalog Design

### Count and multiplicity

`GalaxyMeta.starCountBillions` remains the estimate input. The catalog total is:

```ts
const meanMultiplicity = physics.stellar.meanMultiplicity({ morphology, ageGyr, metallicityHint });
const estimatedSystems = Math.round(starCountBillions * 1_000_000_000 / meanMultiplicity);
```

`meanMultiplicity` is a single IMF-integrated value for the galaxy, not a
per-system random draw. It ranges from about 1.2 for young, metal-rich disks to
about 1.6 for old ellipticals, with intermediate values interpolated by age and
morphology. The exact curve lives in `src/physics/stars.ts` and is documented
with its source basis. Binary fraction is folded into this value; the catalog
count is systems, not stars.

The per-system multiplicity distribution is a single/binary/triple mixture whose
expectation equals the galaxy `meanMultiplicity`. Its probabilities are solved
analytically from that mean and the chosen triple fraction, conditioned on
morphology and age. Consequently a large sample of generated systems reproduces
the star estimate used for `catalogTotal`. Tests assert the analytic mean and a
sampled mean within 2%.

`GalaxyMeta` gains `metallicity` (Z/Z☉, clamped 0.1–2.5). `src/universe/sectors.ts`
derives it deterministically from morphology, age, and star count for each
galaxy. It is the input to `meanMultiplicity`, stellar evolution thresholds,
planet composition, and mineral abundance. No new random source is introduced.

`GalaxyDetail.catalogTotal` stores the rounded root count. The galaxy article
reports both the star estimate and the system estimate, each labelled as an
estimate.

### Quadtree

- The root covers a square of half-extent `worldRadius * 1.05` centred on the
  galaxy.
- Each node has a count. The root count is `catalogTotal`.
- A node is a leaf when its count is at most `SYSTEMS_PER_LEAF = 64`, or when
  it reaches `MAX_CATALOG_DEPTH = 24`. A zero-count node is a leaf.
- Splitting uses a density field sampled at child centres:
  - spiral and barred spiral: bulge + logarithmic arms + disk taper
  - elliptical: de Vaucouleurs-like radial profile
  - irregular: deterministic clumps + disk
  - all: a small isotropic halo floor
- Child counts are `round(parentCount * childDensity / totalChildDensity)` with
  largest-remainder correction so they sum exactly to `parentCount`.
- The first system ID of a node is its depth-first ordinal. Given a path from
  the root, the ordinal is computed by adding the counts of preceding siblings
  at each level. No tree walk over unrelated nodes is needed.
- A leaf stores up to 64 local system slots. Each slot's position is a
  deterministic PRNG point inside the leaf, with a small minimum separation
  attempt. The system seed hashes galaxy seed, node path, and local index.

### Resolving a system

`catalog.resolveSystem(systemId)`:

1. If the ID is outside `[0, catalogTotal)`, return null.
2. Walk down from the root, subtracting preceding sibling counts, until the
   containing leaf is found.
3. Compute the local index and position.
4. Derive the region from the position and galaxy morphology.
5. Generate the system on demand.

The result is cached in a bounded LRU keyed by galaxy seed and system ID. A
cache miss regenerates the same record.

### Race homes

Physics wins over guaranteed cradle habitability. A race keeps its culture and
cradle *coordinates*, but its `homeSystemId` and `homePlanetId` are the nearest
system to those coordinates that, after normal generation, contains a habitable
planet. Ties break by distance, then by system ID.

Resolution searches outward through quadtree leaves in distance order and stops
after 512 candidate systems or 5% of the galaxy radius, whichever comes first.
The chosen system and planet are stored on the race record when galaxy detail is
built. Determining them is bounded work for the few dozen named races, not a
galaxy scan. If no candidate qualifies, the race is marked extinct with no
current homeworld, and its article says so.

Culture cradle markers move to the resolved home system position, so maps and
links agree. The same system generates identically whether opened by ID or
reached through a race link: home resolution never changes a system record, it
only chooses among normally generated systems.

`catalog.sample(seed, count)` returns deterministic system IDs for articles and
categories without scanning the galaxy. It stratifies by quadtree quadrant and
weights inhabited/cradle candidates after generation, but never exceeds a
bounded candidate pool.

### Rendering LOD

`catalog.systemsInView({ centreX, centreY, halfWidth, halfHeight, zoom, budget })`
returns at most `budget` system stubs.

- Select quadtree nodes that intersect the view.
- Depth increases with zoom. A node whose projected size is below the minimum
  star spacing is represented by one or more deterministic sample stubs rather
  than all its systems.
- At every level, each returned stub is a real catalog system with a real ID.
- Sampling weights cradle systems, compact objects, and unusually massive stars,
  then fills remaining slots by stratified node selection so density follows the
  galaxy field instead of clumping. It does not test for inhabitation at this
  stage; that would require full generation.
- At fit zoom the field draws up to 6,000 stubs, which reproduces the visual
  density of the old decorative star field while every point is real. Zooming
  raises the fraction drawn and reveals new IDs. Max zoom shows individual
  systems, never a claim of literal 1:1 drawing.
- The galaxy article and figure caption state that the map is an LOD sample.

### Stub contract

A stub is a cheap record, not a `StarSystem`:

```ts
interface SystemStub {
  systemId: number;
  x: number;
  y: number;
  starColor: number;
  starCount: number;
  isCradleCandidate: boolean;
  isCompactCandidate: boolean;
}
```

The stub uses the same deterministic initial-mass draw as full generation, so its
primary star color survives later resolution. The renderer must not call
`estimateSystemPopulation`, ecology, cartography, or planet generation. Tooltips
show name, estimated spectral class, and "open system". Inhabitation, planets,
and biospheres appear only after resolution.

One generation pipeline exists. The stub is a view over the pipeline's cheap
head, not a second generator. A test asserts that a stub's primary star matches
the resolved system's primary star for a deterministic sample.

The renderer never calls `catalogTotal` in a loop. It never allocates an array
proportional to the galaxy.

### Regions, clusters, cultures, and population

- A system's region is a pure function of position and galaxy morphology:
  `Cradle Sector`, `Galactic Bulge`, `Spiral Arm <n>`, `Spheroid Halo`,
  `Starburst Knot`, or a named outer-sector cell. This replaces per-system
  string assignment.
- Cluster centres remain 24 deterministic galaxy positions. A cluster's member
  count is the density integral over its radius; its article lists a bounded
  sample of member IDs. The cluster figure centres on the nearest catalog system
  to the cluster centre.
- Races and cultures keep their existing counts and cradle coordinates. A
  culture's system count is the catalog density integral over its influence
  radius. `Culture.systemIds` is replaced by `systemCount` plus a bounded
  `sampleSystemIds` list used for links. The ancestral culture still owns each
  race's resolved home system.
- System culture ownership: among cultures whose influence radius contains the
  system, the nearest culture centre wins; ties break by lowest culture ID.
  Systems outside every radius are unclaimed. Only inhabited systems display a
  culture. Sampling weights culture density rather than testing inhabitation, so
  stubs never claim a culture.
- Galaxy population is estimated from a deterministic stratified sample of
  inhabited systems, scaled by catalog density. Articles label it an estimate.
  No code sums every system.

### Articles, categories, search, and links

- Galaxy article: reports catalog total, race/culture counts, clusters, and a
  bounded "Selected systems" list. It never lists the full catalog.
- Cluster, region, culture, race, industry, and category pages: report an
  estimated total and list a deterministic sample.
- `CategoryResult` gains `totalEstimate: number | null` beside `entries`.
  Displays read "showing N of ~M". A null total means the population has no
  finite estimate, and only the sample count is shown. Tests assert that
  `entries.length` stays within the sample limit and that every entry resolves;
  they do not assert `entries.length === totalEstimate`.
- Category pages for systems, planets, biospheres, minerals, and species add a
  note that the list is a sample and offer lookup by system ID.
- Search keeps the global galaxy gazetteer. Exact system-ID and world-coordinate
  lookup are galaxy-scoped: they appear only while a galaxy is open and search
  that galaxy's catalog. Full canonical wiki paths keep working globally. Global
  search does not parse system IDs.
- Every system, planet, star, moon, biome, settlement, mineral, species, and new
  object article resolves from a URL without the parent arrays.

## Physical Rule Set

A new module tree:

```text
src/physics/
  constants.ts        SI and astronomical constants, unit conversions
  stars.ts            IMF, main sequence, luminosity, radius, temperature, evolution
  orbits.ts           Kepler, Hill radius, Roche limit, tidal locking, resonances
  atmospheres.ts      scale height, escape velocity, Jeans escape, composition
  planets.ts          mass-radius, equilibrium temperature, planet class
  geology.ts          mineral catalogue, crust composition, tectonics gates
  biology.ts          energy budget, trophic limits, body mass, population density
  compact.ts          remnant formation, black holes, pulsars, magnetars, AGN
  galaxy.ts           density fields, multiplicity, SMBH mass, nebula statistics
```

### Stars

- Initial mass sampled from a Kroupa-like IMF, not fixed per-class weights.
- Main-sequence mass-luminosity uses a piecewise relation; mass-radius uses a
  piecewise relation. Effective temperature follows from
  `L = 4πR²σT⁴`.
- Spectral class derives from effective temperature, not the reverse.
- Luminosity class derives from radius and surface gravity.
- Evolution stage derives from initial mass, metallicity, and age. Stars older
  than their main-sequence lifetime become subgiants, giants, white dwarfs,
  neutron stars, or black holes as their mass allows.
- Binary and triple fractions, periods, eccentricities, and mass ratios come
  from documented distributions. Orbital separation respects the Roche limit
  and Hill stability.
- Habitable zone boundaries use Kopparapu-style coefficients. The snow line
  uses a published relation tied to luminosity and ice chemistry.

### Planets, moons, and small bodies

- Planet class comes from mass, radius, equilibrium temperature, stellar
  insolation, and formation location. Labels include terrestrial, super-Earth,
  mini-Neptune, ice giant, gas giant, and dwarf planet. Dwarf planets are round
  bodies orbiting the star, so they remain `Planet` records. Comets, centaurs,
  and irregular belt objects are `SmallBody` records, not planets.
- Radius follows a mass-radius relation by class. Bulk density follows from
  composition. Gravity follows from mass and radius.
- Equilibrium temperature includes Bond albedo. Surface temperature adds a
  greenhouse term only when an atmosphere exists and is labelled as a model
  result.
- Atmosphere composition and pressure follow volatile inventory, escape
  velocity, stellar EUV flux, and age. Oxygen-rich atmospheres require a
  biosphere or a documented abiotic source.
- Moons form from circumplanetary disks or capture. Regular moons orbit inside
  a stable Hill radius and outside the Roche limit. Tidal locking follows an
  order-of-magnitude timescale.
- Rings exist only inside the Roche limit and are composed of documented ices
  or silicates.
- Smaller bodies split by shape and scale. Round dwarf planets stay `Planet`
  records. Comets, centaurs, and irregular belt objects become `SmallBody`
  records. Comets have real volatile inventories (H₂O, CO₂, CO, CH₄, NH₃) and
  tails driven by sublimation. Belts remain `BeltPlanet` records and occupy
  physically plausible orbital ranges; individual catalogued belt objects can
  also be `SmallBody` records.
- Orbital periods use Kepler's third law with total system mass.

### Geology and minerals

- The mineral catalog contains real species with real formulas, crystal
  systems, luster, and Mohs hardness ranges. Example entries: ulvöspinel
  (Fe₂TiO₄), enargite (Cu₃AsS₄), spodumene (LiAlSi₂O₆), zircon (ZrSiO₄),
  beryl (Be₃Al₂Si₆O₁₈), molybdenite (MoS₂), rhodochrosite (MnCO₃).
- Abundance and economic value derive from crust composition, metallicity,
  and depositional environment. Hardness is no longer a random 2.5–9.2 draw.
- Plate tectonics requires enough mass, interior heat, and a lithosphere that
  can subduct. Stagnant-lid, episodic, and quiescent states are alternatives.
- Rock classes and strata names remain fictional where named, but their
  described mineralogy and formation process must be valid.

### Biology and ecology

- A biosphere requires liquid solvent, an energy source, nutrients, and
  long-term stability. Oxygen atmospheres and complex trophic webs require
  additional conditions.
- Flora color follows stellar spectral energy distribution and plausible
  photopigments.
- Trophic pyramids obey an energy-transfer efficiency of roughly 5–20%.
  Predator biomass cannot exceed prey biomass support.
- Body mass and population density follow gravity, thermoregulation, and
  documented density-mass scaling.
- Species are fictional, but their body plans, diets, defenses, and habitat
  ranges are consistent with the planet's gravity, atmosphere, and biome.

### Compact objects and galactic-scale exotica

- Initial-mass thresholds determine remnants: white dwarf, neutron star, or
  black hole. Metallicity and binary interaction shift the boundaries and are
  documented.
- Pulsars and magnetars are neutron stars with spin and magnetic-field ranges.
- Stellar-mass and intermediate-mass black holes appear only where a valid
  progenitor or dynamical channel exists. Both are `Star` entities inside a
  system and use the star URL. They are not galaxy-scoped objects.
- A galaxy has exactly one galaxy-scoped compact object: its central
  supermassive black hole. Its mass follows a bulge-mass or velocity-dispersion
  relation. Accretion state determines whether the nucleus is quiet, a
  low-ionization nucleus, a Seyfert, a quasar, a blazar, or a radio galaxy.
  Viewing angle and jet orientation determine the label. Those are states of the
  single nucleus, not separate entities or paths.
- Nebulae are typed as H II region, reflection nebula, dark molecular cloud,
  planetary nebula, or supernova remnant. Their ionizing sources, ages,
  compositions, and lifetimes must agree with the type.
- Tidal streams and jets appear only for galaxies and nuclei whose mass,
  accretion, and environment permit them.

## Object and Entity Model

### Stars

`Star` gains:

```ts
objectClass:
  | "main-sequence"
  | "subgiant"
  | "giant"
  | "supergiant"
  | "white-dwarf"
  | "neutron-star"
  | "pulsar"
  | "magnetar"
  | "stellar-black-hole";
initialMassSolar: number;
metallicity: number;
luminosityClass: string;
surfaceGravity: number;
evolutionStage: string;
```

A compact object in a system remains a `star` entity and keeps the existing
URL `/sys/<id>/star/<index>`. Its article title and sections reflect the object
class.

### Supermassive black holes and AGN

`GalaxyDetail` gains `centralBlackHole: CompactObject` with mass, spin, accretion
rate, Eddington ratio, jet power, and AGN class. A new galaxy-scoped entity kind
`compact-object` owns the article. AGN labels are states of that object, not
separate entities.

### Nebulae

A new galaxy-scoped `Nebula` type and `nebula` entity kind. Each galaxy
generates 24 deterministically placed nebulae, typed by morphology and age.
Articles cover ionizing sources, composition, radius, age, and related systems.

### Small bodies and rings

`StarSystem` gains `smallBodies: SmallBody[]` with comets, centaurs, and
irregular belt objects. Dwarf planets stay `Planet` records, and belts stay
`BeltPlanet` records. A new system-scoped `small-body` entity kind owns the
`SmallBody` articles. `Planet.hasRings` is replaced by `rings: PlanetRing[]`
with inner/outer radius, optical depth, and composition.

### Identity changes

New `WikiEntityId` kinds:

- `compact-object` at galaxy scope
- `nebula` at galaxy scope
- `small-body` at system scope

New path segments:

```text
<seed>/g/<sx>/<sy>/<index>/bh
<seed>/g/<sx>/<sy>/<index>/nebula/<nebulaId>
<seed>/g/<sx>/<sy>/<index>/sys/<systemId>/small/<smallBodyId>
```

Existing paths keep their current format. New concepts are added for object
classes, nebula types, AGN types, and small-body classes.

## Planet Terrain Interactions

`Cartography` gains `speciesPins`:

```ts
interface SpeciesPin {
  speciesKind: "producer" | "prey" | "predator";
  speciesId: number;
  lon: number;
  lat: number;
  abundance: number;
  behavior: string;
}
```

Generation places 3–8 pins per biosphere, weighted by trophic level and
population. Pins avoid polar ice and open ocean unless the species is aquatic.
Mineral pins gain deposit type, grade, estimated reserve, and extraction
difficulty derived from the mineral and geology.

The planet map renders:

- mineral deposits as crystal markers
- species populations as distinct producer, prey, and predator markers
- settlements as existing markers

Each marker has a hover preview and a click target. The click path resolves to
the mineral or species article. Hit radii are at least 14 screen pixels at
fit zoom and scale with the figure view. Markers enlarge on hover. The figure
instructions name the three target classes. Empty clicks do nothing.

The biome map continues to show its existing detailed trophic view. Its
species links use the same species IDs as the planet map.

## UI and Article Changes

- Galaxy article: catalog total, star estimate, selected systems, clusters,
  nebulae, central black hole, and an LOD note.
- System article: stars and compact objects, planets, small bodies, belts,
  moons, rings, and a system diagram.
- Star article: object class, evolutionary stage, mass, radius, luminosity,
  temperature, and remnant history where applicable.
- New articles: compact object/AGN, nebula, small body.
- Planet article: physical model rows (bulk density, insolation, escape
  velocity, greenhouse state), mineral deposits, and species pins.
- Category pages: estimated total plus sample, labelled "showing N of ~M"; no
  unlimited lists.
- Article infoboxes mark derived estimates with an "est." label.

## Migration and Compatibility

- `GalaxyDetail.systems` is removed. Consumers migrate to catalog queries and
  bounded samples.
- `starField` and its 4,200 decorative points are removed from galaxy
  generation, `GalaxyDetail`, and the galaxy renderer. The LOD field replaces
  them visually.
- Code that iterates systems for categories, random pages, industries, and
  language locations uses catalog sampling.
- Race `homeSystemId` and `homePlanetId` are resolved from normal generation and
  may move; `Culture.systemIds` is replaced as described above.
- Existing URL shapes continue to parse. Catalog IDs for the same seed change
  from the old 0–219 sample; old links resolve to a valid system but not
  necessarily the same content. Generator changes already permit content
  changes.
- Tests that assert 220 systems are replaced with catalog invariant tests.
- `clearWikiCaches()` also clears the catalog cache.

## Testing

### Unit and property tests

- Quadtree: child counts sum to parent at every generated node; root equals
  `catalogTotal`; IDs are unique; depth and leaf limits hold.
- Resolution: every ID in a generated sample resolves; out-of-range IDs return
  null; same ID resolves identically across calls.
- Multiplicity: the analytic mixture mean equals `meanMultiplicity`; a large
  deterministic sample mean agrees within 2%.
- Race homes: every non-extinct race's home system resolves and contains a
  habitable planet; the same system generates identically by ID and by race
  link; relocated cradle markers match the chosen system.
- Culture ownership: at most one culture owns an inhabited system; ownership
  follows nearest centre with lowest-ID tie-break.
- LOD: view queries return at most the budget; every stub resolves; stub primary
  star matches the resolved primary star for a deterministic sample; no
  decorative non-catalog star is drawn; zooming in never loses a previously
  visible ID when it is still in view.
- Physics invariants:
  - `L = 4πR²σT⁴`
  - mass-luminosity and mass-radius relations stay monotonic and finite
  - equilibrium temperature matches the insolation formula
  - Kepler periods match the orbital radius and total mass
  - Hill radius is positive and less than the orbital radius
  - Roche limit is below the Hill radius for ringed and moon-bearing planets
  - escape velocity increases with mass and decreases with radius
- Composition: every emitted atmosphere sums to 100 ± rounding; every planet
  makeup sums to 100; no negative abundances.
- Geology: every mineral exists in the real catalog; hardness lies inside the
  catalog range; no biological species on abiotic worlds.
- Biology: predator biomass does not exceed supported prey biomass; oxygen
  worlds have biospheres or an allowed abiotic source.
- Compact objects: remnant type follows progenitor mass regime; pulsar and
  magnetar fields lie inside documented ranges; AGN labels match accretion
  state and viewing angle.
- Small bodies: comet volatiles use the allowed inventory; belts lie outside
  the Roche limit and inside the catalog extent; dwarf planets and belts do not
  also emit `small-body` entities.
- Interactions: planet map emits mineral and species targets; each maps to a
  resolvable path; no target is emitted without an article.
- Categories and search: every sampled entry resolves; `entries.length` stays
  within the sample limit; `totalEstimate` is present or null, never asserted
  equal to the sample length; galaxy-scoped system-ID and coordinate lookup
  works, and global search does not parse system IDs.

### Performance tests

- `catalog.systemsInView` at fit, mid, and max zoom returns within budget and
  does not allocate with `catalogTotal`.
- Resolving one deep system does not generate more than a bounded number of
  systems.
- A galaxy article builds within the existing page budget.

## What Is Left to the Builder

- Tune the density fields and LOD sampling weights so spiral arms look right
  and the field follows the galaxy density profile.
- Choose the exact coefficient sets and record citations in `src/physics`.
- Decide exact prose for estimate labels and LOD disclaimers.
- Decide whether `MAX_FIGURE_SCALE` increases for galaxy figures; the LOD
  contract does not depend on it.
- Choose bounded sample sizes for category and article lists.
- Add numerical test tolerances where floating-point relations require them.
