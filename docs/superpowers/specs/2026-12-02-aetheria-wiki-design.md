# Aetheria Wiki — Design

Date: 2026-12-02
Status: awaiting approval

## Intent

Turn Aetheria from an interactive universe explorer into a Wikipedia-style reference work built from procedural generation. Every generated thing gets a readable, linked article: sectors, galaxies, clusters, regions, star systems, stars, planets, moons, biomes, settlements, buildings, races, cultures, polities, architectural traditions, currencies, languages, geological features, rocks, minerals, species, and industries. Named concepts also get articles: galaxy morphologies, spectral classes, planet types, atmosphere gases, biome kinds, rock classes, crystal systems, government types, ethos, body plans, roles, and language features. Articles carry infoboxes, sections, interactive figures, cross-links, categories, references, search, and a main page. A small settings page changes or randomises the universe seed. There is no full-screen explorer shell or free-roaming canvas.

The wiki is an encyclopedia about an infinite universe. Articles are generated on demand, deterministically, from the entity's canonical identity. Any reachable galaxy has a page, even if nobody has visited it before. Everything generated is an article. Types and classes are articles too. Categories exist alongside articles for browsing lists, not as replacements for pages.

## Goals

- Keep generation deterministic while extending cultures with government and architectural traditions, shared currencies, exchange rates, and more varied settlements.
- Give every entity a stable canonical URL, deep-linkable and reproducible from its seed and coordinates.
- Make every article readable as prose, not a data dump. Text comes from varied templates keyed to real generated facts.
- Make the universe navigable like Wikipedia: blue links between every related entity, categories, search, random article, recent pages, and a main page.
- Render galaxy, star-system, and planetary surface maps as interactive canvases with bounded pan and zoom up to 12×. Redraw the scene within the canvas viewport while zooming so vector detail stays sharp.
- Make map targets previewable and clickable, with canonical article routes for systems, planets, stars, moons, biomes, mineral deposits, settlements, and settlement buildings.
- Give each culture linked polity and architecture articles; give galaxy-shared currencies unique symbols and exchange rates to every other currency in that galaxy.
- Render planetary globes as textured spherical surfaces that rotate with pointer drag.
- Look like desktop Wikipedia (Vector 2022), branded as Aetheria.

## Non-goals

- Editing, accounts, talk pages, watchlists, or user-generated content.
- Real Wikipedia content, branding, logo, or trademarks.
- A server, database, API, or server-side rendering.
- A full-screen explorer or free-roaming canvas outside an article's bounded figure viewport.
- A complete name index of an infinite universe. Search covers a finite gazetteer plus visited pages.
- Pixel-perfect cloning of Wikipedia's code. The target is the recognizable Vector 2022 reading experience.

## Anti-goals

- Pretending an infinite set has been fully indexed.
- Pages that are only raw field dumps with a title.
- One template with names swapped, producing obviously repeated prose.
- AI-slop register: "nestled", "a testament to", "breathtaking", decorative adjectives.
- Broken links. Anything linked from an article must resolve to an article.
- A heavy client that generates the whole universe before first paint.

## Constraints

- Existing project is Vite + React + TypeScript, client-only. No backend.
- Existing generation is deterministic and pure, with in-memory caches:
  - `src/universe/sectors.ts`
  - `src/galaxy/generateGalaxy.ts`
  - `src/galaxy/generateStarSystem.ts`
  - `src/planet/generatePlanet.ts`
  - `src/planet/geology.ts`
  - `src/planet/ecology.ts`
  - `src/planet/cartography.ts`
  - `src/xenology/AlienLanguage.ts`
- Existing renderers take an `ExplorerState` and draw to a 2D canvas. They can be reused for static figures with a synthetic state and an offscreen canvas.
- Generation remains deterministic for a given seed. Explicit generator changes may alter generated content while preserving that determinism.
- Settlements appear only on selected worlds with suitable habitability; gas and ice giants remain uninhabited. A star system is marked inhabited only when it contains a settlement.
- Cluster centers correspond to generated star-system positions, with member systems determined by each cluster's radius.
- Search cannot enumerate infinite galaxies. The finite searchable region is a 100×100 sector gazetteer built for the current universe seed, plus pages visited in this browser.
- The universe seed is user-configurable from the settings page, default `42077`, and persists locally. Every canonical article URL carries the universe seed, so links keep working after the current seed changes.
- Deep links must work on first load. The app uses client-side routing with a history fallback and ships a static-host fallback for GitHub Pages, Netlify, and Vercel.
- Figures must be deterministic for the same entity and viewport size.

## Approaches considered

### Application architecture

1. **Client-side wiki SPA with lazy generation (chosen).** React Router routes resolve entities from IDs, generate the needed galaxy detail, and build article content on demand. Fits the existing stack, supports infinite deep links, no backend.
2. **Static site generation for a finite subset.** Fast pages, but cannot cover infinite galaxies, and build time grows with content. Rejected.
3. **Server/API with a database.** Could index and render on demand, but adds infrastructure the project does not need and conflicts with the client-only source. Rejected.

### Visualizations

1. **Static figures only (chosen).** Render offscreen canvases once per article, display as images with captions. Closest to Wikipedia, simplest, fastest.
2. **Live embedded canvases.** Rich but conflicts with "no interactive exploration" and adds state to every page. Rejected.
3. **Hybrid figures plus explorer link.** Rejected because the explorer is removed entirely.

### Search

1. **Coordinate/seed lookup plus visited index.** Honest but weak name search.
2. **Finite gazetteer only.** Good name search but ignores visited deep links.
3. **Both (chosen).** Seed/coordinate lookup always works; a 100×100 sector gazetteer provides name search and random articles; visited pages are indexed locally for recency and suggestions.

## The design

### Site shell

Desktop Wikipedia Vector 2022 reading experience:

- Light theme, white content area, subtle gray page background, thin borders.
- Serif headings (Linux Libertine / Georgia fallback), sans-serif body (Arial / Helvetica fallback).
- Blue links, purple visited links, black body text.
- Top masthead: Aetheria wordmark, tagline, search field.
- Left sidebar: Main page, Random article, Recent pages, All pages, Categories, Settings, About Aetheria.
- Article header: title, "From Aetheria, the free encyclopedia", underline rule, optional "View source" tab that shows the canonical entity record read-only.
- Right-floated infobox on article pages.
- Table of contents for articles with enough sections.
- Footer: categories, references, "This page was generated from seed …".

No Wikipedia name or logo. Branding is Aetheria. The visual language is the reference, not the trademark.

### Routes

- `/` — Main Page for the current universe seed.
- `/wiki/{universeSeed}/...` — canonical article paths, built from stable IDs. The universe seed is part of every article URL:
  - sector: `/wiki/{universeSeed}/sector/{sx}/{sy}`
  - galaxy: `.../g/{sx}/{sy}/{index}`
  - cluster: `.../g/{sx}/{sy}/{index}/cluster/{clusterIndex}`
  - region: `.../g/{sx}/{sy}/{index}/region/{regionSlug}`
  - system: `.../g/{sx}/{sy}/{index}/sys/{systemId}`
  - star: `.../star/{starIndex}`
  - planet: `.../pl/{planetId}`
  - moon: `.../moon/{moonId}`
  - biome: `.../biome/{biomeId}`
  - settlement: `.../set/{settlementId}`
  - building: `.../bld/{buildingId}`
  - geology: `.../geo`
  - rock: `.../rock/{rockIndex}`
  - mineral: `.../min/{mineralIndex}`
  - species: `.../sp/{producer|prey|predator}/{index}`
  - race: `.../race/{raceId}`
  - culture: `.../culture/{cultureId}`
  - polity: `.../gov/{cultureId}`
  - architecture: `.../arch/{cultureId}`
  - currency: `.../cur/{currencyId}`
  - language: `.../lang/{cultureId}`
  - industry: `.../industry/{industrySlug}`
- `/wiki/concept/{kind}/{slug}` — global concept articles: morphologies, spectral classes, planet types, atmosphere gases, biome kinds, rock classes, crystal systems, lusters, governments, ethos, body plans, symmetries, respiration modes, sensory modes, vocal tracts, word orders, plural strategies, roles, urban plans, building shapes, and industry types. Concept articles are shared across universe seeds.
- `/wiki/{universeSeed}/category/{scope}/{categoryId}` — category listings. `scope` is `gazetteer` for galaxy-wide categories, or a galaxy path for entities inside that galaxy.
- `/search?q=...` — search results for the current universe seed.
- `/random` — redirects to a random article in the current universe, weighted toward galaxies.
- `/settings` — seed settings: show current seed, enter a new seed, randomise, reset to default.
- `/special/recent` — locally visited pages across seeds.
- `/special/all-pages` — browse the current seed's finite gazetteer by sector and type.

Canonical URLs use IDs, not display names, because names can repeat across an infinite universe. Display titles remain human-readable. Pretty title routes may be added later as redirects, not as canonical identities.

The universe seed in the URL is authoritative for that page. The settings page changes the current seed, which controls the Main Page, search, random article, and new links. Old article links keep resolving their own universe. Entering a new seed clears generation caches keyed to the old seed and navigates to the Main Page.

### Data and resolution

A new `src/wiki/` layer sits on top of the generators:

- `entities.ts` — discriminated union of wiki entity types, stable IDs, parent/child relationships, title and category builders.
- `concepts.ts` — registry of global concept articles derived from generator constant arrays and string enums: morphologies, spectral classes, planet types, gases, biome kinds, rock classes, crystal systems, lusters, governments, ethos, physiology traits, language features, roles, urban plans, building shapes, and industry types.
- `resolve.ts` — parses a path, generates only what is needed, returns a resolved entity with parent links, child links, and related entities.
- `cache.ts` — bounded LRU around galaxy details and resolved articles. Existing galaxy cache stays, but must not grow without limit.
- `gazetteer.ts` — builds a searchable index of galaxies in sectors `-50..49` on both axes for the active universe seed. Names, seed, sector, index, morphology, radius, age, and canonical path. Built once in a Web Worker on first search or browse after a seed change, not at startup.
- `search.ts` — parses seed and coordinate queries, searches gazetteer and visited pages, groups results by entity type.
- `visited.ts` — `localStorage` record of visited article IDs, titles, timestamps, and universe seeds.
- `random.ts` — random article selection from the active universe gazetteer, then optional descent into a child entity.
- `settings.ts` — reads and writes the active universe seed and default seed.

Resolution rules:

- The path universe seed selects the generators: sector lookup uses that seed, and galaxy detail is generated from it.
- Resolving a galaxy generates `generateGalaxyDetail(meta)`.
- Resolving anything inside a galaxy generates that galaxy detail first; 220 systems with planets is cheap enough and already cached.
- Currencies are generated at galaxy scope and recognized by multiple cultures; each culture references one currency, and every currency records reciprocal exchange rates to the others.
- Each culture has a generated polity profile and architectural tradition. Government-structure articles describe executive authority, elections or their absence, legislative bodies, and lawmaking; related polities cross-link within the galaxy.
- Settlements vary by culture ethos and deterministic local choices. Their buildings reference the culture's architectural tradition and have individual article routes.
- Resolving a system, planet, biome, settlement, race, culture, language, cluster, region, or industry selects or derives the entity from the generated galaxy.
- Clusters are galaxy child entities. `clusterIndex` is the index in the galaxy's `clusters` array.
- Regions are galaxy child entities derived from `StarSystem.region`. A region article lists every system in that galaxy with that region name. `regionSlug` is the slugified region name.
- Industries are galaxy child entities derived from controlled mineral resource, world type, settlement role, and culture ethos data. An industry article lists cultures, settlements, and minerals connected to it. `industrySlug` is the slugified industry name. They are derived views, not new generator fields.
- Concept articles resolve from `concepts.ts` by kind and slug. They are universe-independent. Occurrences are sampled across a bounded 5×5 sector neighborhood and capped at 20 links. Morphology uses galaxy metadata directly; other concepts sample up to 12 galaxies, with at most four matches per galaxy.
- Missing or invalid IDs render a Wikipedia-style "no article" page with a link back to the nearest valid parent.
- Every generated link is validated against the parent data before rendering. No dead links.

### Article content

Each entity type and concept kind gets its own article builder under `src/wiki/content/`. A builder returns:

- title and subtitle
- lead paragraphs
- infobox rows
- table-of-contents sections
- figures with captions
- "See also" links
- categories
- references
- canonical source record for the read-only source view

Determinism: all prose selection uses the entity's own seed plus its stable path hash. Reloading the page yields the same text. Different entities get different text.

Variation: each article type has several lead structures, multiple sentence banks per section, and conditional clauses based on real data. For example, a planet with rings gets a ring sentence; a planet with no biosphere gets an abiotic section instead of a trophic web; a culture with a dialect gets a sound-shift paragraph. Section order may vary slightly by type where it remains encyclopedic.

Voice: neutral, factual, third person, past or present tense as appropriate. Specific numbers and names from the generated data. No marketing language.

Concept articles use a different structure: definition, occurrence in the active universe, list of instances, related concepts, and categories. A concept like "Gas Giant" is a real article with a generated explanation and links to up to 20 matching instances sampled across nearby sectors. Galaxy morphology articles use galaxy records directly; other concepts inspect a bounded sample of galaxy details.

References are generated editorial artifacts, consistent per entity: survey name, year, volume, and a short claim. They are not links to external sites.

Cross-linking rules. Everything generated is an article:

- Sector links to its galaxy list and nearby sectors.
- Galaxy links to its sector, morphology, clusters, regions, races, cultures, systems, and notable planets.
- Cluster links to its galaxy, cluster type, nearby systems, and the systems inside its radius.
- Region links to its galaxy, systems in that region, cultures present there, and industries active there.
- System links to its galaxy, region, stars, planets, culture, and race.
- Star links to its system, planets, and spectral class.
- Planet links to system, star, type, region, atmosphere gases, moons, biomes, biome kinds, settlements, geology, minerals, rocks, species, and the controlling culture/race.
- Moon links to its planet and system.
- Biome links to its planet, biome kind, settlements, species, and mineral pins.
- Race links to home system, home planet, body plan, symmetry, respiration, senses, vocal tract, cultures, proto-language, and systems.
- Culture links to race, language, its polity, architectural tradition, recognized currency, ethos, controlled systems, industries, and systems.
- Polity links to its culture, government type, and other polity articles in the galaxy; its sections explain executive authority, elections or their absence, and legislative process.
- Architectural tradition links to its culture and representative buildings; building articles link back to the tradition they express.
- Currency links to its participating cultures and every other galaxy currency through displayed exchange rates.
- Language links to culture, race, word order, plural strategy, dialects, lexicon, phonology, and speakers. A race's proto-language is the same article as the language of its ancestral culture: `/lang/{ancestralCultureId}`. Race and descendant-culture pages link to that one article.
- Geology links to its planet, crust regime, tectonic state, rocks, and minerals.
- Rock links to its planet, geology, rock class, and related industries.
- Mineral links to its planet, geology, crystal system, luster, rock context, and industries that extract or use it.
- Species links to planet, biome, trophic level, role, related species, and industries that exploit it.
- Settlement links to planet, biome, region, culture, role, urban plan, architectural tradition, currency, buildings, mineral resources, and industries.
- Building links to settlement, planet, culture, architecture, role, shape, and any industry it serves; economic buildings also link to their currency.
- Industry links to its galaxy, industry type, the cultures and currencies involved, settlements, minerals, species, and the worlds where it operates.
- Concept articles link to every instance in the active universe, the related concepts, and their categories.
- Categories list articles. Every category also links back to the concept or entity type it describes.
- Language articles include a searchable, two-language translator with IPA transcription.

### Figures

Figures use live canvases for navigable maps and offscreen images for static diagrams:

- Galaxy and cluster: spiral or elliptical view with a star field and clickable system targets; cluster centers sit on generated systems.
- System: orbital diagram with stars, planets, belts, and habitable zone.
- Planet: biome and geological surface map, plus an orbital globe variant where useful.
- Biome: full-frame terrain map focused on the selected biome, with clickable mineral deposits, fauna, and settlements.
- Settlement: city plan with buildings.
- Geology: strata/mineral composition diagram, drawn as SVG.
- Mineral: crystal habit diagram, drawn as SVG.
- Species: simple silhouette or trophic diagram, drawn as SVG, not a fake photo.
- Language: phoneme inventory and sound-shift table, rendered as HTML/SVG.
- Race/culture: no invented portraits. Use palette swatches, ranges, and diagrams instead.

Galaxy, system, and planet surface maps render to an interactive canvas. Hovering mapped targets opens a linked preview; clicking opens the corresponding article. Planet globes render the generated surface texture on a shaded sphere and rotate with pointer drag. Static diagrams retain alt text and captions. Repeated figure specs are rendered only once per article.

Renderer adapters construct a synthetic `ExplorerState` focused on the entity and fit the initial camera to the figure. Interactive scenes redraw at 2× pixel density under the current bounded pan and zoom transform instead of scaling a completed bitmap.

### Main Page

A Wikipedia-style main page for the current universe seed:

- Current universe seed shown clearly, with a link to Settings.
- Featured article chosen deterministically from the current seed's home sector (sector `0,0`), not the full gazetteer.
- Featured figure from that article, generated after first paint. A skeleton holds its space until the figure is ready.
- "Did you know…" with facts linked to their articles, drawn from the home sector or a small fixed nearby pool.
- "In this universe" with a recent or notable generated event.
- Topic portals: Galaxies, Systems, Worlds, Life, Civilizations, Languages, Geology, Industries.
- Search prompt and random-article link.

The Main Page never starts the gazetteer worker. It uses only the home sector and deferred generation. Changing the seed on Settings replaces the page's universe and regenerates all content.

### Settings

A small Wikipedia-style preferences page:

- Shows the active universe seed.
- Numeric field to enter a new seed.
- Randomise button.
- Reset to default `42077`.
- Explains that changing the seed changes the universe, search index, main page, and random article.
- Persists the choice in `localStorage`.
- Applying a seed navigates to the Main Page for that seed and clears seed-keyed caches.

Settings is not an article. It is site configuration, reachable from the sidebar and the Main Page seed readout.

### Search and navigation

Search accepts:

- Article names and partial names from the active universe's gazetteer and visited index.
- Galaxy seeds from the gazetteer, e.g. `9134` or `seed:9134`. Seeds outside the gazetteer need sector coordinates.
- Sector coordinates, e.g. `sector 12,-3` or `12,-3`.
- Canonical paths pasted from a URL.

A bare number searches galaxy seeds in the active gazetteer. It does not change the universe seed; only Settings does that. Results include a hint linking to Settings when the number looks like a universe seed.

Results are grouped by type and show a short descriptor. Suggestions appear under the search field. Name search is explicitly labeled as covering the active seed's charted gazetteer, not the entire infinite universe.

Visited pages are stored locally with their universe seeds and shown on Recent pages. They also contribute to search suggestions. No accounts or server sync.

### Categories

Categories are generated from existing fields:

- Galaxies by morphology, age band, star-count band.
- Clusters by type and size band.
- Regions by system count and dominant culture.
- Systems by region, star class, habitable-zone count.
- Planets by type, atmosphere class, biosphere status, rings, habitability.
- Races by body plan, symmetry, respiration, senses.
- Cultures by government, ethos, ancestral/colonial status.
- Languages by word order, dialect status.
- Minerals by crystal system, luster, economic band.
- Species by trophic level and biome.
- Settlements by role, urban plan, population band.
- Industries by resource, scale, and culture.

Category pages are scoped. `gazetteer` categories list galaxies only, using the finite index. Categories for clusters, regions, systems, planets, races, cultures, languages, minerals, species, settlements, and industries live inside a galaxy scope and list entities from that galaxy. Concept categories are global and list both concept articles and instances. They are navigation aids, not exhaustive indexes of infinity. `/special/all-pages` browses only the gazetteer's galaxies, grouped by sector and morphology; it does not enumerate every child entity.

### Performance

- First paint renders the shell and Main Page without generating a full galaxy.
- Galaxy detail is generated only when an article needs it.
- Article content and figures are memoized by universe seed and entity ID.
- The gazetteer worker starts only when search or all-pages is opened, and is keyed by the active universe seed.
- Changing the universe seed clears seed-keyed caches and invalidates the gazetteer.
- Large figures are generated at display size, not full canvas size.
- Route transitions keep the shell stable and show a lightweight article skeleton.

### Accessibility

- Semantic `<article>`, `<nav>`, `<aside>`, heading hierarchy, and skip link.
- Search field labeled and keyboard accessible.
- Figure alt text describes the entity, not the rendering technique.
- Color is not the only carrier of meaning in categories and statuses.
- Focus styles match Wikipedia's visible focus behavior.

### Removed code

The explorer shell is removed from the product:

- `src/App.tsx` explorer layout
- `src/ui/Header.tsx`
- `src/ui/CanvasStage.tsx`
- `src/ui/InspectorPanel.tsx`
- `src/engine/ExplorerEngine.ts`
- explorer-only tooltip, toast, and action wiring

Generation modules and renderers stay. `ExplorerState` remains as the renderer input contract. Any unused speech or explorer-only helpers are removed only after confirming no article feature needs them.

### Testing

- Unit tests for ID and path round-trips across every entity type, including clusters, regions, industries, and concept articles.
- Unit tests that resolving the same path twice yields identical data and prose.
- Unit tests that different entities produce different lead text.
- Unit tests that every generated concept value has a registered concept article.
- Unit tests for seed/coordinate search parsing and gazetteer lookup.
- Unit tests that settings persist a seed, reject invalid seeds, and randomise deterministically from its source.
- Unit tests that old universe-seed links still resolve after the active seed changes.
- Unit tests for cross-link integrity: every link emitted by an article builder resolves.
- Unit tests for category membership and random selection determinism.
- Browser verification of Main Page, settings seed change, deep links, search, random, categories, recent pages, bounded map pan and zoom without page scrolling, map target previews and navigation, globe rotation, figure de-duplication, mobile layout, and console cleanliness.
- A generation regression check comparing key fields against the pre-wiki generators for the same seed.

## Decisions made

- Interactive galaxy, system, and world maps with bounded pan and zoom inside each figure viewport; static diagrams remain images. No full-screen explorer or free-roaming canvas.
- Wikipedia Vector 2022 visual reference, Aetheria branding.
- Client-side SPA with lazy generation.
- Canonical ID-based URLs carrying the universe seed; readable titles on the page.
- Universe seed configurable from Settings; default `42077`; persisted locally.
- Every generated entity has an article, including clusters, regions, and derived industries.
- Every named type or class has a global concept article. Categories coexist with articles for browsing.
- 100×100 sector gazetteer for name search, per universe seed.
- Local visited-page index across seeds.
- No server, database, editing, or accounts.
- Existing generation output is frozen.

## Left to the builder

- Exact template copy and sentence banks for each entity type and concept kind.
- The complete concept registry: which named values become concepts and how they are grouped.
- Exact rules for deriving industry names, membership, and categories from existing mineral, settlement, culture, and ecology fields.
- Region slug collision handling within a galaxy.
- Exact figure composition and which existing renderer to adapt for each type.
- Worker protocol and gazetteer serialization format.
- Cache sizes and eviction policy.
- Precise category taxonomy and category page ordering.
- Settings page layout and validation copy.
- Mobile sidebar behavior.
- Whether "View source" ships in the first pass.
- Test runner setup and browser verification details.
