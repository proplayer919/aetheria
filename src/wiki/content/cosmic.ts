import { hashSeed, pickMany } from "../../lib/prng";
import { generateGalaxyDetail } from "../../galaxy/generateGalaxy";
import { getSystemCatalog } from "../../galaxy/systemCatalog";
import { stellarObjectLabel } from "../../physics/stars";
import type { GalaxyMeta, Star, StarCluster, StarSystem, UniverseSector } from "../../types";
import { categoriesForEntity } from "../category-links";
import { formatTemperature } from "../../lib/temperature";
import { conceptLinksForValue } from "../concepts";
import { deriveIndustries, deriveRegions, type DerivedRegion } from "../derive";
import { encodePath, slugify, type ConceptKind, type WikiEntityId } from "../ids";
import { figureSpecsForEntity } from "../figures/specs";
import type { ResolvedEntity } from "../resolve";
import { withHistoricalContext } from "./history";
import { createProse, sentenceBank } from "./prose";
import type { Article, ArticleLink, ArticleSection, InfoboxRow } from "./types";
import { formatReckonedYear, reckoningArticleLink, referenceReckoning } from "../reckoning";
import { intergalacticRegion } from "../../universe/cosmicWeb";
import { universeName } from "../../universe/identity";
import { estimateGalaxyPopulation, estimateSystemPopulation } from "../../planet/population";

const SUBTITLE = "From Aetheria, the free encyclopedia";

function assertKind<K extends WikiEntityId["kind"]>(
  entity: ResolvedEntity,
  kind: K,
): asserts entity is ResolvedEntity & { id: Extract<WikiEntityId, { kind: K }> } {
  if (entity.id.kind !== kind) throw new Error(`Expected ${kind} entity`);
}

function articleSeed(entity: ResolvedEntity): number {
  const path = encodePath(entity.id);
  let seed = entity.id.universeSeed;
  for (const character of path) seed = hashSeed(seed, character.charCodeAt(0));
  return seed;
}

function link(id: WikiEntityId, title: string): ArticleLink {
  return { title, path: encodePath(id) };
}

function conceptLink(kind: ConceptKind, value: string): ArticleLink | null {
  return conceptLinksForValue(kind, value);
}

function conceptRow(label: string, kind: ConceptKind, value: string): InfoboxRow {
  const concept = conceptLink(kind, value);
  return concept ? { label, value, link: concept } : { label, value };
}

function section(
  heading: string,
  paragraphs: string[],
  links: Array<ArticleLink | null> = [],
  figures: ArticleSection["figures"] = [],
): ArticleSection {
  return { id: slugify(heading), heading, paragraphs, links: uniqueLinks(links), figures };
}

function uniqueLinks(links: Array<ArticleLink | null>): ArticleLink[] {
  const seen = new Set<string>();
  const unique: ArticleLink[] = [];
  for (const item of links) {
    if (!item || seen.has(item.path)) continue;
    seen.add(item.path);
    unique.push(item);
  }
  return unique;
}

function references(seed: number, salt: number, reckoning: NonNullable<ReturnType<typeof referenceReckoning>>): string[] {
  const surveyYear = 2381 + (seed % 31);
  const bank = [
    `Aetheria Deep Field Survey (${formatReckonedYear(surveyYear, reckoning)}).`,
    `Galactic Structure Catalogue, volume ${(seed % 9) + 1} (${formatReckonedYear(surveyYear - 3, reckoning)}).`,
    `Aetheria Stellar Cartography Office, regional observations (${formatReckonedYear(surveyYear - 7, reckoning)}).`,
    `Outer Systems Census (${formatReckonedYear(surveyYear - 12, reckoning)}).`,
  ];
  return pickMany(bank, 3, seed, salt);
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

function article(
  entity: ResolvedEntity,
  leadParagraphs: string[],
  infobox: InfoboxRow[],
  sections: ArticleSection[],
  seeAlso: Array<ArticleLink | null>,
): Article {
  const sectorMeta = entity.id.kind === "sector"
    ? (entity.payload as UniverseSector).galaxies[0]
    : undefined;
  const detail = entity.galaxy ?? (sectorMeta ? generateGalaxyDetail(sectorMeta) : null);
  const reckoning = referenceReckoning(detail);
  if (!detail || !reckoning) throw new Error("Expected a reference reckoning for cosmic article");
  const reckoningPage = reckoningArticleLink({
    universeSeed: entity.id.universeSeed,
    sx: detail.meta.sectorX,
    sy: detail.meta.sectorY,
    index: detail.meta.indexInSector,
  }, reckoning);
  const figures = figureSpecsForEntity(entity);
  return withHistoricalContext({
    title: entity.title,
    subtitle: SUBTITLE,
    lead: leadParagraphs,
    infobox,
    sections,
    figures,
    seeAlso: uniqueLinks([...seeAlso, reckoningPage]),
    categories: categoriesForEntity(entity),
    references: references(articleSeed(entity), 700, reckoning),
  }, entity.id.kind, articleSeed(entity), reckoning, reckoningPage);
}

type GalaxyScopedId = Extract<WikiEntityId, { index: number }>;

function galaxyId(id: GalaxyScopedId): Extract<WikiEntityId, { kind: "galaxy" }> {
  return {
    kind: "galaxy",
    universeSeed: id.universeSeed,
    sx: id.sx,
    sy: id.sy,
    index: id.index,
  };
}

function systemIdFor(id: GalaxyScopedId, systemId: number): WikiEntityId {
  const galaxy = galaxyId(id);
  return { ...galaxy, kind: "system", systemId };
}

function cultureLink(
  entity: ResolvedEntity & { id: GalaxyScopedId },
  cultureId: number,
): ArticleLink {
  const id = galaxyId(entity.id);
  return link(
    { ...id, kind: "culture", cultureId },
    entity.galaxy!.cultures.find((culture) => culture.id === cultureId)?.name ?? `Culture ${cultureId + 1}`,
  );
}

function raceLink(
  entity: ResolvedEntity & { id: GalaxyScopedId },
  raceId: number,
): ArticleLink {
  const id = galaxyId(entity.id);
  return link(
    { ...id, kind: "race", raceId },
    entity.galaxy!.races.find((race) => race.id === raceId)?.name ?? `Race ${raceId + 1}`,
  );
}

function universeLink(universeSeed: number): ArticleLink {
  return link({ kind: "universe", universeSeed }, universeName(universeSeed));
}

function intergalacticLink(universeSeed: number, sx: number, sy: number): ArticleLink {
  return link(
    { kind: "intergalactic-space", universeSeed, sx, sy },
    `Intergalactic Space near ${sx}, ${sy}`,
  );
}

function galacticClusterLink(universeSeed: number, sx: number, sy: number): ArticleLink {
  return link(
    { kind: "galactic-cluster", universeSeed, sx, sy },
    `Galactic Cluster ${sx}, ${sy}`,
  );
}

function filamentLink(
  universeSeed: number,
  sx: number,
  sy: number,
  axis: "east" | "north",
): ArticleLink {
  const end = axis === "east" ? `${sx + 1}, ${sy}` : `${sx}, ${sy + 1}`;
  return link(
    { kind: "filament", universeSeed, sx, sy, axis },
    `Filament ${sx}, ${sy} to ${end}`,
  );
}

function galaxyMetaLink(universeSeed: number, meta: GalaxyMeta): ArticleLink {
  return link({
    kind: "galaxy",
    universeSeed,
    sx: meta.sectorX,
    sy: meta.sectorY,
    index: meta.indexInSector,
  }, meta.name);
}

export function buildSectorArticle(entity: ResolvedEntity): Article {
  assertKind(entity, "sector");
  const sector = entity.payload as UniverseSector;
  const galaxies = sector.galaxies.map((meta, index) => {
    const id: WikiEntityId = {
      kind: "galaxy",
      universeSeed: entity.id.universeSeed,
      sx: entity.id.sx,
      sy: entity.id.sy,
      index,
    };
    return link(id, meta.name);
  });
  const facts = {
    count: galaxies.length,
    x: entity.id.sx,
    y: entity.id.sy,
    universe: universeName(entity.id.universeSeed),
  };
  const parentUniverse = universeLink(entity.id.universeSeed);
  const nearbyIds: Array<Extract<WikiEntityId, { kind: "sector" }>> = [
    { kind: "sector", universeSeed: entity.id.universeSeed, sx: entity.id.sx - 1, sy: entity.id.sy },
    { kind: "sector", universeSeed: entity.id.universeSeed, sx: entity.id.sx + 1, sy: entity.id.sy },
    { kind: "sector", universeSeed: entity.id.universeSeed, sx: entity.id.sx, sy: entity.id.sy - 1 },
    { kind: "sector", universeSeed: entity.id.universeSeed, sx: entity.id.sx, sy: entity.id.sy + 1 },
  ];
  const nearby = nearbyIds.map((id) => link(id, `Sector ${id.sx}, ${id.sy}`));

  return article(
    entity,
    lead(entity, [
      "Sector {x}, {y} contains {count} catalogued galaxies in the {universe}.",
    ], facts),
    [
      { label: "Sector coordinates", value: `${entity.id.sx}, ${entity.id.sy}` },
      { label: "Universe seed", value: String(entity.id.universeSeed) },
      { label: "Galaxies", value: String(galaxies.length) },
    ],
    [
      section("Overview", lead(entity, ["This sector is one cell in the {universe} coordinate grid."], facts, 1), [parentUniverse]),
      section("Galaxies", [`The sector contains ${galaxies.length} galaxies.`], galaxies),
      section("Location", [`Adjacent sectors share the same ${parentUniverse.title}.`], [...nearby, parentUniverse]),
    ],
    [...nearby, parentUniverse],
  );
}

export function buildUniverseArticle(entity: ResolvedEntity): Article {
  assertKind(entity, "universe");
  const region = intergalacticRegion(entity.id.universeSeed, 0, 0);
  const universe = universeName(entity.id.universeSeed);
  const spacePage = intergalacticLink(entity.id.universeSeed, 0, 0);
  const clusterPages = region.clusters.map((cluster) =>
    galacticClusterLink(entity.id.universeSeed, cluster.sector.sx, cluster.sector.sy),
  );

  return article(
    entity,
    lead(entity, [
      "{universe} is a generated universe whose mapped galaxies and intergalactic structures are derived from its seed.",
    ], { universe }),
    [
      { label: "Universe identifier", value: universe },
      { label: "Mapped galaxies", value: String(region.sectors.reduce((count, sector) => count + sector.galaxies.length, 0)) },
      { label: "Sampled sectors", value: String(region.sectors.length) },
    ],
    [
      section("Overview", [
        `${universe} is generated from seed ${entity.id.universeSeed}; its coordinates identify sectors throughout the universe.`,
      ], [spacePage]),
      section("Intergalactic space", [
        `The central map opens on a generated cosmic web of ${region.clusters.length} galactic clusters, joined by ${region.filaments.length} filaments.`,
      ], [spacePage, ...clusterPages]),
    ],
    [spacePage, ...clusterPages.slice(0, 4)],
  );
}

export function buildIntergalacticSpaceArticle(entity: ResolvedEntity): Article {
  assertKind(entity, "intergalactic-space");
  const region = entity.payload as ReturnType<typeof intergalacticRegion>;
  const galaxies = region.sectors.flatMap((sector) => sector.galaxies);
  const galaxyPages = galaxies.map((meta) => galaxyMetaLink(entity.id.universeSeed, meta));
  const clusterPages = region.clusters.map((cluster) =>
    galacticClusterLink(entity.id.universeSeed, cluster.sector.sx, cluster.sector.sy),
  );
  const filamentPages = region.filaments.map((filament) =>
    filamentLink(entity.id.universeSeed, filament.start.sx, filament.start.sy, filament.axis),
  );
  const featuredGalaxies = galaxyPages.slice(0, 8).map((page) => page.title).join(", ");

  return article(
    entity,
    lead(entity, [
      "This intergalactic volume maps {galaxies} galaxies around sectors {sx}, {sy}, linking their clusters through generated filaments.",
    ], { galaxies: galaxies.length, sx: entity.id.sx, sy: entity.id.sy }),
    [
      { label: "Center sector", value: `${entity.id.sx}, ${entity.id.sy}` },
      { label: "Galaxies", value: String(galaxies.length) },
      { label: "Galactic clusters", value: String(region.clusters.length) },
      { label: "Filaments", value: String(region.filaments.length) },
    ],
    [
      section("Cosmic web", [
        `The mapped volume is centered on sector ${entity.id.sx}, ${entity.id.sy}; its galaxy map generates additional sectors as it is panned.`,
      ], [universeLink(entity.id.universeSeed)]),
      section("Galaxies", [
        featuredGalaxies.length > 0
          ? `Named galaxies in the local web include ${featuredGalaxies}.`
          : "No galaxies are recorded in this volume.",
      ], galaxyPages),
      section("Galactic clusters", [
        `The local web contains ${region.clusters.length} sector clusters, each grouping galaxies by their mapped coordinates.`,
      ], clusterPages),
      section("Filaments", [
        `The ${region.filaments.length} mapped filaments connect adjacent galactic clusters across the sector grid.`,
      ], filamentPages),
    ],
    [universeLink(entity.id.universeSeed), ...galaxyPages.slice(0, 8), ...clusterPages, ...filamentPages],
  );
}

export function buildGalacticClusterArticle(entity: ResolvedEntity): Article {
  assertKind(entity, "galactic-cluster");
  const cluster = entity.payload as ReturnType<typeof intergalacticRegion>["clusters"][number];
  const galaxies = cluster.galaxies;
  const galaxyPages = galaxies.map((meta) => galaxyMetaLink(entity.id.universeSeed, meta));
  const names = galaxyPages.map((page) => page.title).join(", ");

  return article(
    entity,
    lead(entity, [
      "{name} groups {count} mapped galaxies in the {universe} universe.",
    ], {
      name: cluster.name,
      count: galaxies.length,
      universe: universeName(entity.id.universeSeed).replace(" Universe", ""),
    }),
    [
      { label: "Sector", value: `${cluster.sector.sx}, ${cluster.sector.sy}` },
      { label: "Member galaxies", value: String(galaxies.length) },
    ],
    [
      section("Overview", [
        `${cluster.name} is a coordinate-defined grouping in ${universeName(entity.id.universeSeed)}.`,
      ], [intergalacticLink(entity.id.universeSeed, entity.id.sx, entity.id.sy)]),
      section("Member galaxies", [
        names.length > 0 ? `Its mapped galaxies include ${names}.` : "No galaxies are recorded in this cluster.",
      ], galaxyPages),
    ],
    [intergalacticLink(entity.id.universeSeed, entity.id.sx, entity.id.sy), ...galaxyPages],
  );
}

export function buildFilamentArticle(entity: ResolvedEntity): Article {
  assertKind(entity, "filament");
  const filament = entity.payload as ReturnType<typeof intergalacticRegion>["filaments"][number];
  const galaxyPages = [...filament.start.galaxies, ...filament.end.galaxies]
    .map((meta) => galaxyMetaLink(entity.id.universeSeed, meta));
  const firstCluster = galacticClusterLink(entity.id.universeSeed, filament.start.sx, filament.start.sy);
  const secondCluster = galacticClusterLink(entity.id.universeSeed, filament.end.sx, filament.end.sy);
  const names = galaxyPages.slice(0, 8).map((page) => page.title).join(", ");

  return article(
    entity,
    lead(entity, [
      "{name} is a generated intergalactic corridor linking neighboring galaxy groups in the {universe} universe.",
    ], {
      name: filament.name,
      universe: universeName(entity.id.universeSeed).replace(" Universe", ""),
    }),
    [
      { label: "Direction", value: filament.axis === "east" ? "Eastward" : "Northward" },
      { label: "Connected clusters", value: "2" },
      { label: "Connected galaxies", value: String(galaxyPages.length) },
    ],
    [
      section("Overview", [
        `${filament.name} connects the groups in sectors ${filament.start.sx}, ${filament.start.sy} and ${filament.end.sx}, ${filament.end.sy}.`,
      ], [firstCluster, secondCluster]),
      section("Galaxies along the filament", [
        names.length > 0 ? `The connected galaxy groups include ${names}.` : "No galaxies are recorded along this filament.",
      ], galaxyPages),
    ],
    [firstCluster, secondCluster, ...galaxyPages],
  );
}

export function buildGalaxyArticle(entity: ResolvedEntity): Article {
  assertKind(entity, "galaxy");
  const meta = entity.payload as GalaxyMeta;
  const detail = entity.galaxy!;
  const id = galaxyId(entity.id);
  const universePage = universeLink(entity.id.universeSeed);
  const figures = figureSpecsForEntity(entity);
  const morphology = conceptLink("morphology", meta.morphology);
  const catalog = getSystemCatalog(detail);
  const systems = catalog
    .sample(24, detail.meta.seed)
    .map((sysId) => catalog.resolveSystem(sysId))
    .filter((system): system is StarSystem => system !== null)
    .map((system) => link(systemIdFor(entity.id, system.id), system.name));
  const races = detail.races.map((race) => raceLink(entity, race.id));
  const cultures = detail.cultures.map((culture) => cultureLink(entity, culture.id));
  const clusters = detail.clusters.map((cluster, clusterId) =>
    link({ ...id, kind: "cluster", clusterId }, `Cluster ${clusterId + 1}`),
  );
  const regions = deriveRegions(detail).map((region) =>
    link({ ...id, kind: "region", slug: region.slug }, region.name || `Region ${region.slug}`),
  );
  const population = estimateGalaxyPopulation(detail);
  const facts = {
    name: meta.name,
    morphology: meta.morphology,
    systems: detail.catalogTotal.toLocaleString("en-US"),
    races: detail.races.length,
    cultures: detail.cultures.length,
    age: meta.ageGyr.toFixed(2),
    radius: meta.radiusKpc.toFixed(1),
    stars: meta.starCountBillions.toFixed(1),
  };

  return article(
    entity,
    lead(entity, [
      "{name} is a {morphology} galaxy containing {systems} catalogued star systems.",
      "At an estimated age of {age} billion years, it spans {radius} kpc and contains {stars} billion stars.",
    ], facts, 2),
    [
      { label: "Type", value: "Galaxy" },
      conceptRow("Morphology", "morphology", meta.morphology),
      { label: "Age", value: `${meta.ageGyr.toFixed(2)} billion years` },
      { label: "Radius", value: `${meta.radiusKpc.toFixed(1)} kpc` },
      { label: "Star systems", value: detail.catalogTotal.toLocaleString("en-US") },
      { label: "Estimated stars", value: `${meta.starCountBillions.toFixed(1)} billion` },
      { label: "Estimated population", value: `~${population.toLocaleString("en-US")} residents` },
    ],
    [
      section("Overview", lead(entity, [
        "{name} is catalogued in sector {x}, {y} in the {universe}.",
      ], { ...facts, x: meta.sectorX, y: meta.sectorY, universe: universeName(entity.id.universeSeed) }), [universePage]),
      section("Structure", [
        `${meta.name} has an estimated radius of ${meta.radiusKpc.toFixed(1)} kiloparsecs and ${meta.armCount} spiral arms.`,
      ], [morphology], figures),
      section("Star Systems", [
        `${detail.catalogTotal.toLocaleString("en-US")} catalogued star systems belong to this galaxy (representative sample shown).`,
      ], systems),
      section("Inhabitants", [
        `The generated population includes ${detail.races.length} races and ${detail.cultures.length} cultures.`,
      ], [...races, ...cultures]),
      section("Clusters", [
        `${detail.clusters.length} star clusters are mapped within the galaxy.`,
      ], clusters),
      section("Regions", [
        `${regions.length} named regions are derived from the systems' recorded locations.`,
      ], regions),
    ],
    [
      link({ kind: "sector", universeSeed: id.universeSeed, sx: id.sx, sy: id.sy }, `Sector ${id.sx}, ${id.sy}`),
      morphology,
      universePage,
    ],
  );
}

export function buildClusterArticle(entity: ResolvedEntity): Article {
  assertKind(entity, "cluster");
  const cluster = entity.payload as StarCluster;
  const detail = entity.galaxy!;
  const catalog = getSystemCatalog(detail);
  const id = galaxyId(entity.id);
  const members = (cluster.sampleSystemIds ?? [])
    .map((sysId) => catalog.resolveSystem(sysId))
    .filter((system): system is StarSystem => system !== null);
  const memberCount = cluster.memberCount ?? members.length;
  const memberLinks = members.map((system) => link(systemIdFor(entity.id, system.id), system.name));
  const typeLink = conceptLink("cluster-type", cluster.type);
  const facts = { name: entity.title, type: cluster.type, members: memberCount };
  return article(
    entity,
    lead(entity, [
      "{name} is a {type} containing {members} mapped star systems within its estimated radius.",
      "The {type} designated {name} has {members} nearby system members in the generated catalogue.",
    ], facts, 1),
    [
      { label: "Type", value: cluster.type, link: typeLink ?? undefined },
      { label: "Radius", value: `${cluster.radius.toFixed(1)} pc` },
      { label: "Member systems", value: String(memberCount) },
    ],
    [
      section("Overview", [`${entity.title} is located within ${detail.meta.name}.`], [typeLink]),
      section("Members", [`${memberCount} systems fall within the cluster's generated radius.`], memberLinks),
      section("Location", [`The cluster centre is at (${cluster.x.toFixed(1)}, ${cluster.y.toFixed(1)}) in galaxy coordinates.`], [
        link(id, detail.meta.name),
      ], figureSpecsForEntity(entity)),
    ],
    [link(id, detail.meta.name), typeLink],
  );
}

export function buildRegionArticle(entity: ResolvedEntity): Article {
  assertKind(entity, "region");
  const region = entity.payload as DerivedRegion;
  const detail = entity.galaxy!;
  const catalog = getSystemCatalog(detail);
  const id = galaxyId(entity.id);
  const systems = region.sampleSystemIds
    .map((systemId) => catalog.resolveSystem(systemId))
    .filter((system): system is StarSystem => system !== null);
  const systemLinks = systems.map((system) => link(systemIdFor(entity.id, system.id), system.name));
  const cultures = region.cultureIds.map((cultureId) => cultureLink(entity, cultureId));
  const industries = deriveIndustries(detail)
    .filter((industry) => industry.systemIds.some((systemId) => region.systemIds.includes(systemId)))
    .map((industry) => link({ ...id, kind: "industry", slug: industry.slug }, industry.name));
  const facts = { name: region.name, systems: systems.length, cultures: cultures.length };

  return article(
    entity,
    lead(entity, [
      "{name} is a region of {galaxy} containing {systems} systems.",
      "The {name} region groups {systems} catalogued systems within {galaxy}.",
    ], { ...facts, galaxy: detail.meta.name }),
    [
      { label: "Galaxy", value: detail.meta.name, link: link(id, detail.meta.name) },
      { label: "Star systems", value: String(systems.length) },
      { label: "Cultures", value: String(cultures.length) },
      { label: "Industries", value: String(industries.length) },
    ],
    [
      section("Overview", [`${region.name} is defined by the region field shared by its member systems.`]),
      section("Systems", [`${systems.length} systems are assigned to this region.`], systemLinks),
      section("Inhabitants", [`${cultures.length} cultures have controlled systems in this region.`], cultures),
      section("Industries", [`${industries.length} derived industries have activity in the region.`], industries),
    ],
    [link(id, detail.meta.name), ...systemLinks.slice(0, 2)],
  );
}

export function buildSystemArticle(entity: ResolvedEntity): Article {
  assertKind(entity, "system");
  const system = entity.payload as StarSystem;
  const detail = entity.galaxy!;
  const id = galaxyId(entity.id);
  const stars = system.stars.map((star) =>
    link(
      { ...id, kind: "star", systemId: system.id, starId: star.index },
      `${stellarObjectLabel(star.objectClass, star.spectral)} ${star.index + 1}`,
    ),
  );
  const planets = system.planets.map((planet) =>
    link({ ...id, kind: "planet", systemId: system.id, planetId: planet.id }, planet.name),
  );
  const moons = system.planets.flatMap((planet) =>
    planet.isBelt
      ? []
      : planet.moons.map((moon) =>
          link(
            { ...id, kind: "moon", systemId: system.id, planetId: planet.id, moonId: moon.id },
            `${moon.name} · ${planet.name}`,
          ),
        ),
  );
  const region = deriveRegions(detail).find((candidate) => candidate.name === system.region);
  const regionLink = region
    ? link({ ...id, kind: "region", slug: region.slug }, region.name)
    : null;
  const inhabited = system.raceId !== null ? raceLink(entity, system.raceId) : null;
  const culture = system.cultureId !== null ? cultureLink(entity, system.cultureId) : null;
  const solidPlanets = system.planets.filter((planet) => !planet.isBelt);
  const habitable = solidPlanets.filter((planet) => planet.hasBiosphere);
  const facts = {
    name: system.name,
    stellarObjects: system.stars.length,
    planets: system.planets.length,
    region: system.region,
    biospheres: habitable.length,
  };
  const population = estimateSystemPopulation(system);

  return article(
    entity,
    lead(entity, [
      "{name} is a system in the {region} region, with {stellarObjects} catalogued stellar objects and {planets} orbiting bodies.",
      "The {region} system {name} contains {planets} catalogued bodies and {stellarObjects} stellar objects.",
    ], facts),
    [
      { label: "Region", value: system.region, link: regionLink ?? undefined },
      { label: "Stellar objects", value: String(system.stars.length) },
      { label: "Planets and belts", value: String(system.planets.length) },
      { label: "Luminosity used for habitable-zone estimate", value: `${system.habitableLum.toPrecision(3)} solar luminosities` },
      {
        label: "Age",
        value: system.ageGyr < 0.1
          ? `${(system.ageGyr * 1000).toFixed(3)} million years`
          : `${system.ageGyr.toFixed(2)} billion years`,
      },
      { label: "Metallicity", value: system.metallicity.toFixed(2) },
      { label: "Estimated population", value: `~${population.toLocaleString("en-US")} residents` },
    ],
    [
      section("Overview", [`${system.name} is part of ${detail.meta.name}.`], [link(id, detail.meta.name), regionLink], figureSpecsForEntity(entity)),
      section("Stellar objects", [`The system contains ${system.stars.length} catalogued stars or stellar remnants.`], stars),
      section("Planets", [`${system.planets.length} planets and belts are recorded in the system.`], planets),
      section("Moons", [`${moons.length} natural satellites are catalogued across the system's planets.`], moons),
      section("Habitability", [
        `${habitable.length} of ${solidPlanets.length} solid planets have a generated biosphere.`,
      ], planets.filter((_planet, index) => !system.planets[index].isBelt && system.planets[index].hasBiosphere)),
      section("Inhabitants", [
        system.raceId === null ? "No resident race is assigned to this system." : `${entity.title} is associated with ${inhabited?.title}.`,
      ], [inhabited, culture]),
    ],
    [link(id, detail.meta.name), regionLink, inhabited, culture, ...moons.slice(0, 2)],
  );
}

export function buildStarArticle(entity: ResolvedEntity): Article {
  assertKind(entity, "star");
  const star = entity.payload as Star;
  const system = getSystemCatalog(entity.galaxy!).resolveSystem(entity.id.systemId)!;
  const id = galaxyId(entity.id);
  const systemLink = link({ ...id, kind: "system", systemId: system.id }, system.name);
  const isMainSequence = star.objectClass === "main-sequence";
  const label = stellarObjectLabel(star.objectClass, star.spectral);
  const spectralLink = isMainSequence && star.spectral
    ? conceptLink("spectral-class", star.spectral)
    : null;
  const planets = system.planets.map((planet) =>
    link({ ...id, kind: "planet", systemId: system.id, planetId: planet.id }, planet.name),
  );
  const leadText = isMainSequence
    ? `${entity.title} is a ${star.spectral}-class star in the ${system.name} system, with an effective temperature of ${formatTemperature(star.tempK ?? 0)}.`
    : `${entity.title} is a modeled ${label} in the ${system.name} system, descended from a ${star.initialMassSolar.toFixed(2)}-solar-mass progenitor.`;
  const compactRows: InfoboxRow[] = isMainSequence
    ? [
        ...(star.spectral ? [conceptRow("Spectral class", "spectral-class", star.spectral)] : []),
        ...(star.tempK !== undefined ? [{ label: "Effective temperature", value: formatTemperature(star.tempK) }] : []),
        { label: "Mass", value: `${star.massSolar.toFixed(2)} solar masses` },
        { label: "Luminosity", value: `${star.lumSolar.toPrecision(3)} solar luminosities` },
        { label: "Radius", value: `${star.radiusSolar.toFixed(2)} solar radii` },
      ]
    : [
        { label: "Object class", value: label },
        { label: "Estimated mass", value: `${star.massSolar.toFixed(2)} solar masses` },
        { label: "Progenitor mass", value: `${star.initialMassSolar.toFixed(2)} solar masses` },
        ...(star.radiusKm !== undefined
          ? [{ label: star.objectClass === "stellar-black-hole" ? "Schwarzschild radius" : "Radius", value: `${star.radiusKm.toPrecision(3)} km` }]
          : []),
        ...(star.tempK !== undefined ? [{ label: "Modeled surface temperature", value: formatTemperature(star.tempK) }] : []),
        ...(star.lumSolar > 0
          ? [{ label: "Modeled luminosity", value: `${star.lumSolar.toExponential(2)} solar luminosities` }]
          : []),
        ...(star.remnantAgeMyr !== undefined
          ? [{ label: "Remnant age", value: `${star.remnantAgeMyr.toFixed(3)} million years` }]
          : []),
        ...(star.spinHz !== undefined ? [{ label: "Spin frequency", value: `${star.spinHz.toPrecision(3)} Hz` }] : []),
        ...(star.magneticFieldG !== undefined
          ? [{ label: "Magnetic field", value: `${star.magneticFieldG.toExponential(2)} G` }]
          : []),
      ];

  return article(
    entity,
    [leadText],
    compactRows,
    [
      section("Overview", [
        isMainSequence
          ? `${entity.title} is a main-sequence stellar model catalogued in ${system.name}.`
          : `${entity.title} is a procedural stellar-remnant model. The activity label is an approximation, not an observational classification.`,
      ], [spectralLink]),
      section("System", [`The stellar object is located in the ${system.region} region of ${entity.galaxy!.meta.name}.`], [systemLink]),
      section("Planets", [`${system.planets.length} planets and belts are recorded in the system.`], planets),
    ],
    [systemLink, spectralLink],
  );
}
