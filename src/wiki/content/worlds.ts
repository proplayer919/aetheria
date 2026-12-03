import { hashSeed, pickMany } from "../../lib/prng";
import type {
  CartographyBiome,
  Currency,
  Geology,
  GalaxyDetail,
  Mineral,
  Moon,
  Planet,
  Reckoning,
  Rock,
  SolidPlanet,
  StarSystem,
} from "../../types";
import { categoriesForEntity } from "../category-links";
import { formatTemperature } from "../../lib/temperature";
import { getSystemCatalog } from "../../galaxy/systemCatalog";
import { estimatePlanetPopulation } from "../../planet/population";
import { biomeKindLabel, conceptLinksForValue } from "../concepts";
import { encodePath, slugify, type ConceptKind, type WikiEntityId } from "../ids";
import { figureSpecsForEntity } from "../figures/specs";
import type { ResolvedEntity } from "../resolve";
import { withHistoricalContext } from "./history";
import { createProse, sentenceBank } from "./prose";
import type { Article, ArticleLink, ArticleSection, InfoboxRow } from "./types";
import { formatReckonedYear, reckoningArticleLink, referenceReckoning } from "../reckoning";

const SUBTITLE = "From Aetheria, the free encyclopedia";
type WorldEntityId = Extract<WikiEntityId, { kind: "planet" | "moon" | "biome" | "geology" | "rock" | "mineral" }>;

function assertKind<K extends WikiEntityId["kind"]>(
  entity: ResolvedEntity,
  kind: K,
): asserts entity is ResolvedEntity & { id: Extract<WikiEntityId, { kind: K }> } {
  if (entity.id.kind !== kind) throw new Error(`Expected ${kind} entity`);
}

function articleSeed(entity: ResolvedEntity): number {
  let seed = entity.id.universeSeed;
  for (const character of encodePath(entity.id)) seed = hashSeed(seed, character.charCodeAt(0));
  return seed;
}

function link(id: WikiEntityId, title: string): ArticleLink {
  return { title, path: encodePath(id) };
}

function conceptLink(kind: ConceptKind, value: string): ArticleLink | null {
  return conceptLinksForValue(kind, value);
}

function section(
  heading: string,
  paragraphs: string[],
  links: Array<ArticleLink | null> = [],
  figures: ArticleSection["figures"] = [],
): ArticleSection {
  const seen = new Set<string>();
  const uniqueLinks = links.filter((item): item is ArticleLink => {
    if (!item || seen.has(item.path)) return false;
    seen.add(item.path);
    return true;
  });
  return { id: slugify(heading), heading, paragraphs, links: uniqueLinks, figures };
}

function references(seed: number, reckoning: Reckoning): string[] {
  const year = 2381 + (seed % 31);
  return pickMany([
    `Aetheria Planetary Survey (${formatReckonedYear(year, reckoning)}).`,
    `Aetheria Geological Atlas, volume ${(seed % 8) + 1} (${formatReckonedYear(year - 4, reckoning)}).`,
    `Outer Worlds Cartography Register (${formatReckonedYear(year - 9, reckoning)}).`,
    `Aetheria Biosphere Census (${formatReckonedYear(year - 13, reckoning)}).`,
  ], 3, seed, 811);
}

function lead(
  entity: ResolvedEntity,
  templates: readonly string[],
  facts: Record<string, string | number>,
  count = 1,
): string[] {
  const seed = articleSeed(entity);
  return sentenceBank(createProse(seed), templates, facts, seed, count);
}

function makeArticle(
  entity: ResolvedEntity,
  leadParagraphs: string[],
  infobox: InfoboxRow[],
  sections: ArticleSection[],
  seeAlso: Array<ArticleLink | null>,
): Article {
  const reckoning = referenceReckoning(entity.galaxy);
  if (!reckoning) throw new Error("Expected a reference reckoning for world article");
  const meta = entity.galaxy?.meta;
  if (!meta) throw new Error("Expected galaxy metadata for world article");
  const reckoningPage = reckoningArticleLink({
    universeSeed: entity.id.universeSeed,
    sx: meta.sectorX,
    sy: meta.sectorY,
    index: meta.indexInSector,
  }, reckoning);
  const seen = new Set<string>();
  const uniqueSeeAlso = [...seeAlso, reckoningPage].filter((item): item is ArticleLink => {
    if (!item || seen.has(item.path)) return false;
    seen.add(item.path);
    return true;
  });
  return withHistoricalContext({
    title: entity.title,
    subtitle: SUBTITLE,
    lead: leadParagraphs,
    infobox,
    sections,
    figures: figureSpecsForEntity(entity),
    seeAlso: uniqueSeeAlso,
    categories: categoriesForEntity(entity),
    references: references(articleSeed(entity), reckoning),
  }, entity.id.kind, articleSeed(entity), reckoning, reckoningPage);
}

function worldAddress(id: WorldEntityId) {
  return {
    universeSeed: id.universeSeed,
    sx: id.sx,
    sy: id.sy,
    index: id.index,
    systemId: id.systemId,
    planetId: id.planetId,
  };
}

function planetLink(id: WorldEntityId, title: string): ArticleLink {
  return link({ ...worldAddress(id), kind: "planet" }, title);
}

function systemLink(id: WorldEntityId, title: string): ArticleLink {
  return link(
    {
      kind: "system",
      universeSeed: id.universeSeed,
      sx: id.sx,
      sy: id.sy,
      index: id.index,
      systemId: id.systemId,
    },
    title,
  );
}

function geologyLink(id: WorldEntityId, title: string): ArticleLink {
  return link({ ...worldAddress(id), kind: "geology" }, title);
}

function resourceLocation(
  id: Extract<WikiEntityId, { kind: "rock" | "mineral" }>,
  planet: SolidPlanet,
): { name: string; label: string; parent: ArticleLink; geology: ArticleLink } {
  if (id.moonId !== undefined) {
    const moon = planet.moons.find((candidate) => candidate.id === id.moonId);
    if (!moon) throw new Error("Expected moon resource parent");
    const moonId: WikiEntityId = { ...worldAddress(id), kind: "moon", moonId: moon.id };
    return {
      name: moon.name,
      label: "Moon",
      parent: link(moonId, moon.name),
      geology: link(moonId, moon.name),
    };
  }
  return {
    name: planet.name,
    label: "Planet",
    parent: planetLink(id, planet.name),
    geology: geologyLink(id, `Geology of ${planet.name}`),
  };
}

function currencyReference(
  galaxy: GalaxyDetail | null,
  system: StarSystem,
): { currency: Currency; isLocal: boolean } | null {
  if (!galaxy || galaxy.currencies.length === 0) return null;
  const localCulture = system.cultureId === null
    ? undefined
    : galaxy.cultures.find((culture) => culture.id === system.cultureId);
  const localCurrency = localCulture
    ? galaxy.currencies.find((currency) => currency.id === localCulture.currencyId)
    : undefined;
  if (localCurrency) return { currency: localCurrency, isLocal: true };

  const referenceCurrency = [...galaxy.currencies].sort(
    (left, right) => right.cultureIds.length - left.cultureIds.length || left.id - right.id,
  )[0];
  return referenceCurrency ? { currency: referenceCurrency, isLocal: false } : null;
}

function currencyLink(id: WorldEntityId, currency: Currency): ArticleLink {
  return link({
    kind: "currency",
    universeSeed: id.universeSeed,
    sx: id.sx,
    sy: id.sy,
    index: id.index,
    currencyId: currency.id,
  }, currency.name);
}

function planetContext(entity: ResolvedEntity): { system: StarSystem; planet: Planet } | null {
  const { id } = entity;
  if (!("systemId" in id) || !("planetId" in id) || !entity.galaxy) return null;
  const system = getSystemCatalog(entity.galaxy).resolveSystem(id.systemId);
  const planet = system?.planets.find((candidate) => candidate.id === id.planetId);
  return system && planet ? { system, planet } : null;
}

function conceptRow(label: string, kind: ConceptKind, value: string): InfoboxRow {
  const concept = conceptLink(kind, value);
  return concept ? { label, value, link: concept } : { label, value };
}

function worldConceptLinks(planet: SolidPlanet): ArticleLink[] {
  const links: Array<ArticleLink | null> = [
    ...(planet.type.includes("Giant")
      ? []
      : [
          conceptLink("crust-regime", planet.geology.crustRegime),
          conceptLink("tectonic-state", planet.geology.tectonics),
        ]),
    ...planet.cartography.biomes.map((biome) => conceptLink("biome-kind", biomeKindLabel(biome.kind))),
    ...planet.geology.rocks.map((rock) => conceptLink("rock-class", rock.class)),
    ...planet.geology.minerals.flatMap((mineral) => [
      conceptLink("crystal-system", mineral.crystalSystem),
      conceptLink("luster", mineral.luster),
    ]),
  ];
  const seen = new Set<string>();
  return links.filter((item): item is ArticleLink => {
    if (!item || seen.has(item.path)) return false;
    seen.add(item.path);
    return true;
  });
}

export function buildPlanetArticle(entity: ResolvedEntity): Article {
  assertKind(entity, "planet");
  const planet = entity.payload as Planet;
  const context = planetContext(entity);
  if (!context) throw new Error("Expected planet entity");
  const { system } = context;
  const typeConcept = conceptLink("planet-type", planet.type);
  const parentSystem = systemLink(entity.id, system.name);
  const facts = { name: planet.name, type: planet.type, orbit: planet.orbitAu.toFixed(2) };
  const commonInfobox: InfoboxRow[] = [
    conceptRow("Type", "planet-type", planet.type),
    { label: "Orbital distance", value: `${planet.orbitAu.toFixed(2)} AU` },
    { label: "Orbital period", value: `${planet.orbitalPeriodYears.toFixed(2)} years` },
  ];

  if (planet.isBelt) {
    return makeArticle(
      entity,
      lead(entity, [
        "{name} is an asteroid belt orbiting at {orbit} AU in the {type} class.",
        "{name} is recorded as a {type} at an orbital distance of {orbit} AU.",
      ], facts, 1),
      [
        ...commonInfobox,
        { label: "Estimated population", value: "0 residents" },
        { label: "Parent system", value: system.name, link: parentSystem },
      ],
      [
        section("Overview", [`${planet.name} is a belt body in ${system.name}.`], [parentSystem, typeConcept]),
        section("Orbit", [`The belt orbits its system at ${planet.orbitAu.toFixed(2)} AU.`]),
        section("System", [`The parent system contains ${system.planets.length} planets and belts.`], [parentSystem]),
      ],
      [parentSystem, typeConcept],
    );
  }

  const solid: SolidPlanet = planet;
  const atmosphereLinks = solid.atmosphere.map((gas) => conceptLink("atmosphere-gas", gas.gas));
  const biomeLinks = solid.cartography.biomes.map((biome) =>
    conceptLink("biome-kind", biomeKindLabel(biome.kind)),
  );
  const geologyId: WikiEntityId = { ...worldAddress(entity.id), kind: "geology" };
  const geologyPage = link(geologyId, `Geology of ${solid.name}`);
  const moonLinks = solid.moons.map((moon) =>
    link({ ...worldAddress(entity.id), kind: "moon", moonId: moon.id }, moon.name),
  );
  const settlementLinks = solid.cartography.settlements.map((settlement) =>
    link(
      { ...worldAddress(entity.id), kind: "settlement", settlementId: settlement.id },
      settlement.name,
    ),
  );
  const geologyResources: ArticleLink[] = [
    ...solid.geology.rocks.map((rock, rockId) =>
      link({ ...worldAddress(entity.id), kind: "rock", rockId }, rock.name),
    ),
    ...solid.geology.minerals.map((mineral, mineralId) =>
      link({ ...worldAddress(entity.id), kind: "mineral", mineralId }, mineral.vernacularName),
    ),
  ];
  const ecologyLinks: ArticleLink[] = [
    ...solid.ecology.producers.map((species, speciesId) =>
      link({ ...worldAddress(entity.id), kind: "species", speciesKind: "producer", speciesId }, species.name),
    ),
    ...solid.ecology.prey.map((species, speciesId) =>
      link({ ...worldAddress(entity.id), kind: "species", speciesKind: "prey", speciesId }, species.name),
    ),
    ...solid.ecology.predators.map((species, speciesId) =>
      link({ ...worldAddress(entity.id), kind: "species", speciesKind: "predator", speciesId }, species.name),
    ),
  ];
  const recordedOrganisms = [
    ...solid.ecology.producers,
    ...solid.ecology.prey,
    ...solid.ecology.predators,
  ];
  const gasRows = solid.atmosphere.map((gas) => {
    const concept = conceptLink("atmosphere-gas", gas.gas);
    return {
      label: `${gas.gas} (${gas.pct}%)`,
      value: gas.gas,
      link: concept ?? undefined,
    };
  });
  const ecologyHeading = solid.hasBiosphere ? "Biosphere" : "Abiotic Conditions";
  const fluidGiant = solid.type.includes("Giant");
  const ecologyParagraphs = solid.hasBiosphere
    ? [
        `The recorded biosphere is classified as ${solid.ecology.status} and includes ${solid.ecology.producers.length} primary producers.`,
        ...(recordedOrganisms.length
          ? [`Recorded organisms include ${recordedOrganisms.map((species) => species.name).join(", ")}.`]
          : []),
      ]
    : [`No biosphere is recorded; the planet is classified as ${solid.ecology.status}.`];
  const geologyParagraphs = [
    fluidGiant
      ? `${solid.type} has no solid surface; its generated record describes a fluid envelope over a deep interior with ${solid.geology.tectonics.toLowerCase()}.`
      : `${solid.geology.crustRegime} and ${solid.geology.tectonics} describe the planet's crust and tectonic state.`,
    solid.geology.rocks.length
      ? `Recorded rock formations: ${solid.geology.rocks.map((rock) => rock.name).join(", ")}.`
      : "No rock formations are catalogued.",
    solid.geology.minerals.length
      ? `Recorded minerals: ${solid.geology.minerals.map((mineral) => mineral.vernacularName).join(", ")}.`
      : "No minerals are reported in the geological record.",
  ];
  const settlementParagraphs = [
    `${solid.cartography.settlements.length} settlements are recorded on the planet.`,
    ...(solid.cartography.settlements.length
      ? [`Recorded settlements include ${solid.cartography.settlements.map((settlement) => settlement.name).join(", ")}.`]
      : []),
  ];
  const orbitParagraphs = [
    `${solid.name} completes an orbit in ${solid.orbitalPeriodYears.toFixed(2)} years and has ${solid.moons.length} catalogued moons.`,
    ...(solid.moons.length
      ? [`The catalogued moons include ${solid.moons.map((moon) => moon.name).join(", ")}.`]
      : []),
  ];

  return makeArticle(
    entity,
    lead(entity, [
      "{name} is a {type} world orbiting at {orbit} AU from its primary star.",
      "{name} is catalogued as a {type} with an orbital distance of {orbit} AU.",
    ], facts, 1),
    [
      ...commonInfobox,
      { label: "Estimated population", value: `~${estimatePlanetPopulation(solid).toLocaleString("en-US")} residents` },
      { label: "Mass", value: `${solid.massEarth.toFixed(2)} Earth masses` },
      { label: "Radius", value: `${solid.radiusEarth.toFixed(2)} Earth radii` },
      { label: "Surface temperature", value: formatTemperature(solid.surfaceTempK) },
      { label: "Gravity", value: `${solid.gravityG.toFixed(2)} g` },
      { label: "Atmospheric pressure", value: `${solid.atmoPressureAtm.toFixed(2)} atm` },
      { label: "Biosphere", value: solid.hasBiosphere ? "Present" : "Absent" },
      ...gasRows,
    ],
    [
      section("Overview", [
        `${solid.name} is part of ${system.name} and has ${solid.moons.length} known moons.`,
      ], [parentSystem, typeConcept]),
      section("Physical Characteristics", [
        `The planet has a radius of ${solid.radiusEarth.toFixed(2)} Earth radii, a mass of ${solid.massEarth.toFixed(2)} Earth masses, and surface gravity of ${solid.gravityG.toFixed(2)} g.`,
      ], worldConceptLinks(solid), figureSpecsForEntity(entity)),
      section("Atmosphere", [
        `The atmosphere has a surface pressure of ${solid.atmoPressureAtm.toFixed(2)} atmospheres and ${solid.atmosphere.length} recorded gas components.`,
      ], atmosphereLinks),
      section("Orbit and Moons", orbitParagraphs, [parentSystem, ...moonLinks]),
      section("Geology", geologyParagraphs, [geologyPage, ...geologyResources, ...worldConceptLinks(solid)]),
      section(ecologyHeading, ecologyParagraphs, ecologyLinks),
      section("Settlements", settlementParagraphs, settlementLinks),
    ],
    [parentSystem, geologyPage, ...moonLinks.slice(0, 2)],
  );
}

export function buildMoonArticle(entity: ResolvedEntity): Article {
  assertKind(entity, "moon");
  const moon = entity.payload as Moon;
  const context = planetContext(entity);
  if (!context || context.planet.isBelt) throw new Error("Expected moon entity");
  const { system, planet } = context;
  const parent = planetLink(entity.id, planet.name);
  const systemPage = systemLink(entity.id, system.name);
  const parentGeology = geologyLink(entity.id, `Geology of ${planet.name}`);
  const crustConcept = conceptLink("crust-regime", moon.geology.crustRegime);
  const tectonicConcept = conceptLink("tectonic-state", moon.geology.tectonics);
  const geologyLinks = [
    parentGeology,
    crustConcept,
    tectonicConcept,
    ...moon.geology.rocks.map((rock) => conceptLink("rock-class", rock.class)),
    ...moon.geology.minerals.flatMap((mineral) => [
      conceptLink("crystal-system", mineral.crystalSystem),
      conceptLink("luster", mineral.luster),
    ]),
    ...moon.geology.rocks.map((rock, rockId) =>
      link({ ...worldAddress(entity.id), kind: "rock", moonId: entity.id.moonId, rockId }, rock.name),
    ),
    ...moon.geology.minerals.map((mineral, mineralId) =>
      link({ ...worldAddress(entity.id), kind: "mineral", moonId: entity.id.moonId, mineralId }, mineral.vernacularName),
    ),
  ];
  const facts = {
    name: moon.name,
    planet: planet.name,
    radius: moon.radiusKm.toFixed(0),
    period: moon.orbitalPeriodDays.toFixed(2),
  };
  return makeArticle(
    entity,
    lead(entity, [
      "{name} is a natural satellite of {planet} with a catalogued radius of {radius} km.",
      "{name} orbits {planet}; its catalogued radius is {radius} km.",
    ], facts),
    [
      { label: "Parent planet", value: planet.name, link: parent },
      { label: "Radius", value: `${moon.radiusKm.toFixed(0)} km` },
      { label: "Orbital period", value: `${moon.orbitalPeriodDays.toFixed(2)} days` },
      { label: "Tidal state", value: moon.tidallyLocked ? "Tidally locked" : "Not tidally locked" },
      { label: "Crust regime", value: moon.geology.crustRegime, link: crustConcept ?? undefined },
      { label: "Tectonic state", value: moon.geology.tectonics, link: tectonicConcept ?? undefined },
    ],
    [
      section("Overview", [`${moon.name} is one of ${planet.moons.length} moons recorded for ${planet.name}.`], [parent]),
      section("Orbit", [
        `${moon.name} orbits ${planet.name} every ${facts.period} days within ${system.name}.`,
      ], [parent, systemPage]),
      section("Planetary Interactions", [
        moon.tidallyLocked
          ? `${moon.name} is tidally locked to ${planet.name}, keeping the same hemisphere oriented toward its parent.`
          : `${moon.name} is not tidally locked to ${planet.name}; its rotation is not fixed to one hemisphere facing the parent.`,
      ], [parent, systemPage, parentGeology]),
      section("Geology", [
        `${moon.name} has a ${moon.geology.crustRegime} and ${moon.geology.tectonics}.`,
        `Recorded rock formations: ${moon.geology.rocks.map((rock) => rock.name).join(", ")}.`,
        `Recorded minerals: ${moon.geology.minerals.map((mineral) => mineral.vernacularName).join(", ")}.`,
      ], geologyLinks),
    ],
    [parent, systemPage, parentGeology, crustConcept, tectonicConcept],
  );
}

export function buildBiomeArticle(entity: ResolvedEntity): Article {
  assertKind(entity, "biome");
  const biome = entity.payload as CartographyBiome;
  const context = planetContext(entity);
  if (!context || context.planet.isBelt) throw new Error("Expected biome entity");
  const { system, planet } = context;
  const parent = planetLink(entity.id, planet.name);
  const kindLabel = biomeKindLabel(biome.kind);
  const kindConcept = conceptLink("biome-kind", kindLabel);
  const settlements = planet.cartography.settlements
    .filter((settlement) => settlement.biomeId === biome.id)
    .map((settlement) =>
      link(
        { ...worldAddress(entity.id), kind: "settlement", settlementId: settlement.id },
        settlement.name,
      ),
    );
  const minerals = planet.cartography.mineralPins.flatMap((pin) => {
    const mineralId = planet.geology.minerals.findIndex(
      (mineral) =>
        mineral.vernacularName === pin.mineral.vernacularName &&
        mineral.formula === pin.mineral.formula,
    );
    return mineralId < 0
      ? []
      : [
          link(
            { ...worldAddress(entity.id), kind: "mineral", mineralId },
            pin.mineral.vernacularName,
          ),
        ];
  });
  return makeArticle(
    entity,
    lead(entity, [
      "{name} is a {kind} region on {planet}, located near {latitude}° latitude and {longitude}° longitude.",
      "The {kind} biome {name} is mapped on {planet} at {latitude}° latitude and {longitude}° longitude.",
    ], {
      name: biome.name,
      kind: kindLabel,
      planet: planet.name,
      latitude: biome.lat,
      longitude: biome.lon,
    }),
    [
      conceptRow("Biome type", "biome-kind", kindLabel),
      { label: "Planet", value: planet.name, link: parent },
      { label: "Latitude", value: `${biome.lat}°` },
      { label: "Longitude", value: `${biome.lon}°` },
      { label: "Temperature", value: formatTemperature(biome.tempK) },
      { label: "Elevation", value: biome.elevation },
    ],
    [
      section("Overview", [biome.desc], [parent, kindConcept]),
      section("Geography", [
        `${biome.name} is mapped at ${biome.lat}° latitude and ${biome.lon}° longitude on ${planet.name}.`,
      ], [parent, kindConcept], figureSpecsForEntity(entity)),
      section("Ecology", [
        planet.ecology.hasBiosphere
          ? `${planet.ecology.status} is recorded for the planetary biosphere.`
          : `The planet has no recorded biosphere; this biome is part of an abiotic surface.`,
      ]),
      section("Settlements and Resources", [
        `${settlements.length} settlements and ${minerals.length} mapped mineral resources are associated with this biome.`,
        ...(settlements.length
          ? [`Recorded settlements include ${settlements.map((settlement) => settlement.title).join(", ")}.`]
          : []),
        ...(minerals.length
          ? [`Mapped minerals include ${minerals.map((mineral) => mineral.title).join(", ")}.`]
          : []),
      ], [...settlements, ...minerals]),
    ],
    [parent, kindConcept, systemLink(entity.id, system.name)],
  );
}

export function buildGeologyArticle(entity: ResolvedEntity): Article {
  assertKind(entity, "geology");
  const geology = entity.payload as Geology;
  const context = planetContext(entity);
  if (!context || context.planet.isBelt) throw new Error("Expected geology entity");
  const { system, planet } = context;
  const fluidGiant = planet.type.includes("Giant");
  const parent = planetLink(entity.id, planet.name);
  const crustConcept = fluidGiant ? null : conceptLink("crust-regime", geology.crustRegime);
  const tectonicConcept = fluidGiant ? null : conceptLink("tectonic-state", geology.tectonics);
  const sectionHeading = fluidGiant ? "Interior and Atmospheric Dynamics" : "Crust and Tectonics";
  const rocks = geology.rocks.map((rock, rockId) =>
    link({ ...worldAddress(entity.id), kind: "rock", rockId }, rock.name),
  );
  const minerals = geology.minerals.map((mineral, mineralId) =>
    link({ ...worldAddress(entity.id), kind: "mineral", mineralId }, mineral.vernacularName),
  );
  return makeArticle(
    entity,
    lead(entity, fluidGiant
      ? [
          "{planet} has no solid surface; this generated record describes a {interior} and {dynamics}.",
          "The interior record for {planet} lists a {interior} with {dynamics}.",
        ]
      : [
          "The geology of {planet} includes a {crust} and {tectonics}.",
          "{planet}'s geological record describes {crust} under {tectonics}.",
        ], {
      planet: planet.name,
      crust: geology.crustRegime,
      tectonics: geology.tectonics,
      interior: geology.crustRegime,
      dynamics: geology.tectonics,
    }),
    [
      { label: "Planet", value: planet.name, link: parent },
      fluidGiant
        ? { label: "Interior regime", value: geology.crustRegime }
        : conceptRow("Crust regime", "crust-regime", geology.crustRegime),
      fluidGiant
        ? { label: "Atmospheric dynamics", value: geology.tectonics }
        : conceptRow("Tectonic state", "tectonic-state", geology.tectonics),
      { label: "Rock classes", value: String(geology.rocks.length) },
      { label: "Mineral species", value: String(geology.minerals.length) },
    ],
    [
      section("Overview", [
        fluidGiant
          ? `${planet.name} has no solid surface; the generated record describes its interior and atmospheric dynamics.`
          : `${geology.crustRegime} is associated with ${geology.tectonics.toLowerCase()} on ${planet.name}.`,
      ], [parent]),
      section(sectionHeading, [
        fluidGiant
          ? `${planet.name} has no solid crust. Its generated profile records ${geology.crustRegime.toLowerCase()} and ${geology.tectonics.toLowerCase()}.`
          : `${planet.name} is classified with a ${geology.crustRegime} and a tectonic state of ${geology.tectonics}.`,
      ], [
        parent,
        ...(crustConcept ? [crustConcept] : []),
        ...(tectonicConcept ? [tectonicConcept] : []),
      ]),
      section("Rock Formations", [
        geology.rocks.length
          ? `${geology.rocks.length} rock formations are catalogued: ${geology.rocks.map((rock) => rock.name).join(", ")}.`
          : "No rock formations are catalogued.",
      ], rocks),
      section("Minerals", [
        geology.minerals.length
          ? `${geology.minerals.length} minerals are reported in the geological record: ${geology.minerals.map((mineral) => mineral.vernacularName).join(", ")}.`
          : "No minerals are reported in the geological record.",
      ], minerals),
    ],
    [parent, systemLink(entity.id, system.name), ...rocks.slice(0, 2), ...minerals.slice(0, 2)],
  );
}

export function buildRockArticle(entity: ResolvedEntity): Article {
  assertKind(entity, "rock");
  const rock = entity.payload as Rock;
  const context = planetContext(entity);
  if (!context || context.planet.isBelt) throw new Error("Expected rock entity");
  const { system, planet } = context;
  const location = resourceLocation(entity.id, planet);
  const parent = location.parent;
  const geology = location.geology;
  const classConcept = conceptLink("rock-class", rock.class);
  return makeArticle(
    entity,
    lead(entity, [
      "{name} is a {class} formation recorded in the geology of {planet}.",
      "The {class} rock {name} occurs on {planet}.",
    ], { name: rock.name, class: rock.class, planet: location.name }),
    [
      { label: "Class", value: rock.class, link: classConcept ?? undefined },
      { label: location.label, value: location.name, link: parent },
      { label: "Porosity", value: rock.porosity },
    ],
    [
      section("Overview", [rock.description], [classConcept, parent]),
      section("Composition", [
        `${rock.name} is classified as ${rock.class} and has a reported porosity of ${rock.porosity}.`,
      ], [classConcept, geology]),
      section("Occurrence", [`${rock.name} is recorded in the geological inventory of ${location.name}.`], [parent, geology]),
    ],
    [parent, geology, systemLink(entity.id, system.name)],
  );
}

export function buildMineralArticle(entity: ResolvedEntity): Article {
  assertKind(entity, "mineral");
  const mineral = entity.payload as Mineral;
  const context = planetContext(entity);
  if (!context || context.planet.isBelt) throw new Error("Expected mineral entity");
  const { system, planet } = context;
  const location = resourceLocation(entity.id, planet);
  const parent = location.parent;
  const geology = location.geology;
  const monetaryReference = currencyReference(entity.galaxy, system);
  const currencyPage = monetaryReference
    ? currencyLink(entity.id, monetaryReference.currency)
    : null;
  const economicValue = monetaryReference
    ? `${mineral.economicValue} ${monetaryReference.currency.name} (${monetaryReference.currency.symbol})`
    : `${mineral.economicValue} (currency unavailable)`;
  const economicUse = monetaryReference
    ? `The generated economic value for this mineral is ${economicValue}, ${monetaryReference.isLocal ? "denominated in the local currency" : "quoted in the galaxy's most widely shared currency for comparison"}.`
    : `The generated economic value for this mineral is ${mineral.economicValue}; no currency is recorded in this galaxy to denominate the figure.`;
  const crystalConcept = conceptLink("crystal-system", mineral.crystalSystem);
  const lusterConcept = conceptLink("luster", mineral.luster);
  return makeArticle(
    entity,
    lead(entity, [
      "{name} is a mineral on {planet} with a {crystal} crystal system.",
      "{name} is recorded on {planet} in the {crystal} crystal system.",
    ], { name: mineral.vernacularName, planet: location.name, crystal: mineral.crystalSystem }),
    [
      { label: "Species", value: mineral.speciesName },
      { label: "Formula", value: mineral.formula },
      { label: location.label, value: location.name, link: parent },
      conceptRow("Crystal system", "crystal-system", mineral.crystalSystem),
      conceptRow("Luster", "luster", mineral.luster),
      { label: "Mohs hardness", value: String(mineral.mohsHardness) },
      { label: "Abundance", value: `${mineral.abundancePct}%` },
      { label: "Economic value", value: economicValue, link: currencyPage ?? undefined },
    ],
    [
      section("Overview", [
        `${mineral.vernacularName} is listed among the minerals of ${location.name}.`,
      ], [parent, geology]),
      section("Properties", [
        `Its formula is ${mineral.formula}; the mineral has a Mohs hardness of ${mineral.mohsHardness} and ${mineral.luster.toLowerCase()} luster.`,
      ], [crystalConcept, lusterConcept], figureSpecsForEntity(entity)),
      section("Occurrence", [
        `${mineral.vernacularName} has a recorded abundance of ${mineral.abundancePct}% in the geological inventory of ${location.name}.`,
      ], [parent, geology]),
      section("Economic Use", [
        economicUse,
      ], [parent, currencyPage]),
    ],
    [parent, geology, systemLink(entity.id, system.name), crystalConcept, lusterConcept, currencyPage],
  );
}
