import { hashSeed, pickMany } from "../../lib/prng";
import { generateGalaxyDetail } from "../../galaxy/generateGalaxy";
import { getSystemCatalog } from "../../galaxy/systemCatalog";
import type { GalaxyDetail, GalaxyMeta, Planet, StarSystem } from "../../types";
import { getUniverseSector } from "../../universe/sectors";
import { conceptForValue, getConcept, type ConceptDefinition } from "../concepts";
import { deriveIndustries } from "../derive";
import { encodePath, type ConceptKind, type WikiEntityId } from "../ids";
import { withHistoricalContext } from "./history";
import type { Article, ArticleLink } from "./types";
import { formatReckonedYear, reckoningArticleLink, referenceReckoning } from "../reckoning";
import { universeName } from "../../universe/identity";

const SUBTITLE = "From Aetheria, the free encyclopedia";
const GALAXY_SAMPLE_RADIUS = 2;
const MAX_GALAXY_SAMPLES = 3;
const MAX_OCCURRENCES_PER_GALAXY = 4;
const MAX_OCCURRENCES = 20;

const SYSTEM_CONCEPT_KINDS = new Set<ConceptKind>([
  "spectral-class",
  "planet-type",
  "atmosphere-gas",
  "crust-regime",
  "tectonic-state",
  "ecology-status",
  "biome-kind",
  "rock-class",
  "crystal-system",
  "luster",
  "settlement-role",
  "urban-plan",
  "building-role",
  "building-shape",
]);

function conceptSeed(concept: ConceptDefinition, universeSeed: number): number {
  let seed = hashSeed(universeSeed, concept.id.kind.length);
  for (const character of concept.id.slug) seed = hashSeed(seed, character.charCodeAt(0));
  return seed;
}

function articleLink(id: WikiEntityId, title: string): ArticleLink {
  return { title, path: encodePath(id) };
}

function conceptLink(id: ConceptDefinition["id"]): ArticleLink {
  const related = getConcept(id);
  return { title: related?.title ?? id.slug, path: encodePath(id) };
}

interface Occurrence {
  kind: ConceptKind;
  value: string;
  link: ArticleLink;
}

function galaxyId(seed: number, meta: GalaxyMeta): Extract<WikiEntityId, { kind: "galaxy" }> {
  return {
    kind: "galaxy",
    universeSeed: seed,
    sx: meta.sectorX,
    sy: meta.sectorY,
    index: meta.indexInSector,
  };
}

function systemId(
  galaxy: Extract<WikiEntityId, { kind: "galaxy" }>,
  id: number,
): Extract<WikiEntityId, { kind: "system" }> {
  return { ...galaxy, kind: "system", systemId: id };
}

function planetId(
  galaxy: Extract<WikiEntityId, { kind: "galaxy" }>,
  system: StarSystem,
  planet: Planet,
): Extract<WikiEntityId, { kind: "planet" }> {
  return { ...galaxy, kind: "planet", systemId: system.id, planetId: planet.id };
}

function collectOccurrences(
  seed: number,
  meta: GalaxyMeta,
  galaxy: GalaxyDetail,
  target: ConceptDefinition["id"],
  limit = MAX_OCCURRENCES,
): ArticleLink[] {
  const baseId = galaxyId(seed, meta);
  const candidates: Occurrence[] = [];
  const add = (kind: ConceptKind, value: string, id: WikiEntityId, title: string): void => {
    if (!value) return;
    candidates.push({ kind, value, link: articleLink(id, title) });
  };

  add("morphology", galaxy.meta.morphology, baseId, galaxy.meta.name);
  for (const [clusterId, cluster] of galaxy.clusters.entries()) {
    add(
      "cluster-type",
      cluster.type,
      { ...baseId, kind: "cluster", clusterId },
      `${cluster.type} ${clusterId + 1}`,
    );
  }
  const catalog = getSystemCatalog(galaxy);
  if (SYSTEM_CONCEPT_KINDS.has(target.kind)) {
    for (const id of catalog.sample(32, galaxy.meta.seed)) {
      const system = catalog.resolveSystem(id);
      if (!system) continue;
      const systemPage = systemId(baseId, system.id);
      for (const star of system.stars) {
        if (star.objectClass !== "main-sequence" || !star.spectral) continue;
        add(
          "spectral-class",
          star.spectral,
          { ...systemPage, kind: "star", starId: star.index },
          `${star.spectral}-class star ${star.index + 1} in ${system.name}`,
        );
      }

      for (const planet of system.planets) {
        const planetPage = planetId(baseId, system, planet);
        add("planet-type", planet.type, planetPage, planet.name);
        if (planet.isBelt) continue;

        for (const gas of planet.atmosphere) {
          add("atmosphere-gas", gas.gas, planetPage, `${gas.gas} in ${planet.name}`);
        }
        if (!planet.type.includes("Giant")) {
          add("crust-regime", planet.geology.crustRegime, { ...planetPage, kind: "geology" }, `Geology of ${planet.name}`);
          add("tectonic-state", planet.geology.tectonics, { ...planetPage, kind: "geology" }, `Geology of ${planet.name}`);
        }
        add("ecology-status", planet.ecology.status, planetPage, planet.name);

        for (const biome of planet.cartography.biomes) {
          add(
            "biome-kind",
            biome.kind,
            { ...planetPage, kind: "biome", biomeId: biome.id },
            biome.name,
          );
        }
        for (const [rockId, rock] of planet.geology.rocks.entries()) {
          add(
            "rock-class",
            rock.class,
            { ...planetPage, kind: "rock", rockId },
            rock.name,
          );
        }
        for (const [mineralId, mineral] of planet.geology.minerals.entries()) {
          const mineralPage = { ...planetPage, kind: "mineral" as const, mineralId };
          add("crystal-system", mineral.crystalSystem, mineralPage, mineral.vernacularName);
          add("luster", mineral.luster, mineralPage, mineral.vernacularName);
        }
        for (const settlement of planet.cartography.settlements) {
          const settlementPage = {
            ...planetPage,
            kind: "settlement" as const,
            settlementId: settlement.id,
          };
          add("settlement-role", settlement.role, settlementPage, settlement.name);
          add("urban-plan", settlement.urbanPlan, settlementPage, settlement.name);
          for (const building of settlement.buildings) {
            const buildingPage = {
              ...settlementPage,
              kind: "building" as const,
              buildingId: building.id,
            };
            add("building-role", building.role, buildingPage, building.name);
            add("building-shape", building.shape, buildingPage, building.name);
          }
        }
        for (const [speciesId, species] of planet.ecology.producers.entries()) {
          add(
            "ecology-status",
            planet.ecology.status,
            { ...planetPage, kind: "species", speciesKind: "producer", speciesId },
            species.name,
          );
        }
        for (const [speciesId, species] of planet.ecology.prey.entries()) {
          add(
            "ecology-status",
            planet.ecology.status,
            { ...planetPage, kind: "species", speciesKind: "prey", speciesId },
            species.name,
          );
        }
        for (const [speciesId, species] of planet.ecology.predators.entries()) {
          add(
            "ecology-status",
            planet.ecology.status,
            { ...planetPage, kind: "species", speciesKind: "predator", speciesId },
            species.name,
          );
        }
      }

      const matched = candidates.some((candidate) => {
        const id = conceptForValue(candidate.kind, candidate.value);
        return id.kind === target.kind && id.slug === target.slug;
      });
      if (matched) {
        const matchCount = candidates.filter((candidate) => {
          const id = conceptForValue(candidate.kind, candidate.value);
          return id.kind === target.kind && id.slug === target.slug;
        }).length;
        if (matchCount >= limit) break;
      }
    }
  }

  for (const race of galaxy.races) {
    const racePage: Extract<WikiEntityId, { kind: "race" }> = {
      ...baseId,
      kind: "race",
      raceId: race.id,
    };
    add("body-plan", race.physiology.bodyPlan, racePage, race.name);
    add("symmetry", race.physiology.symmetry, racePage, race.name);
    add("respiration", race.physiology.respiration, racePage, race.name);
    add("sense", race.physiology.senses, racePage, race.name);
    add("vocal-tract", race.physiology.vocalTract, racePage, race.name);
    add("word-order", race.protoLanguage.wordOrder, racePage, race.protoLanguage.name);
    add("plural-strategy", race.protoLanguage.pluralRule, racePage, race.protoLanguage.name);
  }

  for (const culture of galaxy.cultures) {
    const culturePage: Extract<WikiEntityId, { kind: "culture" }> = {
      ...baseId,
      kind: "culture",
      cultureId: culture.id,
    };
    const languagePage: Extract<WikiEntityId, { kind: "language" }> = {
      ...baseId,
      kind: "language",
      languageId: culture.id,
    };
    add("government", culture.government, culturePage, culture.name);
    add("ethos", culture.ethos.name, culturePage, culture.name);
    add("word-order", culture.language.wordOrder, languagePage, culture.language.name);
    add("plural-strategy", culture.language.pluralRule, languagePage, culture.language.name);
  }

  if (target.kind === "industry-type") {
    for (const industry of deriveIndustries(galaxy)) {
      add(
        "industry-type",
        industry.type,
        { ...baseId, kind: "industry", slug: industry.slug },
        industry.name,
      );
    }
  }

  const seen = new Set<string>();
  const seenTitles = new Set<string>();
  const matches: ArticleLink[] = [];
  for (const candidate of candidates) {
    const id = conceptForValue(candidate.kind, candidate.value);
    if (id.kind !== target.kind || id.slug !== target.slug) continue;
    if (seen.has(candidate.link.path)) continue;
    if (seenTitles.has(candidate.link.title)) continue;
    seen.add(candidate.link.path);
    seenTitles.add(candidate.link.title);
    matches.push(candidate.link);
    if (matches.length === limit) break;
  }
  return matches;
}

function sampleGalaxyMetas(universeSeed: number): GalaxyMeta[] {
  const candidates: Array<{ meta: GalaxyMeta; priority: number }> = [];
  for (let sx = -GALAXY_SAMPLE_RADIUS; sx <= GALAXY_SAMPLE_RADIUS; sx += 1) {
    for (let sy = -GALAXY_SAMPLE_RADIUS; sy <= GALAXY_SAMPLE_RADIUS; sy += 1) {
      const galaxies = getUniverseSector(sx, sy, universeSeed).galaxies;
      if (galaxies.length === 0) continue;
      const index = Math.abs(hashSeed(universeSeed, 517, sx, sy)) % galaxies.length;
      candidates.push({
        meta: galaxies[index],
        priority: hashSeed(universeSeed, 613, sx, sy),
      });
    }
  }
  return candidates
    .sort((left, right) => left.priority - right.priority)
    .slice(0, MAX_GALAXY_SAMPLES)
    .map(({ meta }) => meta);
}

function collectSampledOccurrences(
  universeSeed: number,
  target: ConceptDefinition["id"],
): ArticleLink[] {
  const matches: ArticleLink[] = [];
  const seen = new Set<string>();

  for (const meta of sampleGalaxyMetas(universeSeed)) {
    const galaxy = generateGalaxyDetail(meta);
    for (const link of collectOccurrences(
      universeSeed,
      meta,
      galaxy,
      target,
      MAX_OCCURRENCES_PER_GALAXY,
    )) {
      if (seen.has(link.path)) continue;
      seen.add(link.path);
      matches.push(link);
      if (matches.length === MAX_OCCURRENCES) return matches;
    }
  }

  return matches;
}

function collectMorphologyOccurrences(
  universeSeed: number,
  target: ConceptDefinition["id"],
): ArticleLink[] {
  const matches: ArticleLink[] = [];
  const seen = new Set<string>();

  for (let sx = -GALAXY_SAMPLE_RADIUS; sx <= GALAXY_SAMPLE_RADIUS; sx += 1) {
    for (let sy = -GALAXY_SAMPLE_RADIUS; sy <= GALAXY_SAMPLE_RADIUS; sy += 1) {
      const sector = getUniverseSector(sx, sy, universeSeed);
      for (const meta of sector.galaxies) {
        const id = conceptForValue("morphology", meta.morphology);
        if (id.kind !== target.kind || id.slug !== target.slug) continue;

        const link = articleLink(
          galaxyId(universeSeed, meta),
          `${meta.name} (sector ${sx}, ${sy})`,
        );
        if (seen.has(link.path)) continue;
        seen.add(link.path);
        matches.push(link);
        if (matches.length === MAX_OCCURRENCES) return matches;
      }
    }
  }

  return matches;
}

export function buildConceptArticle(concept: ConceptDefinition, universeSeed: number): Article {
  const seed = conceptSeed(concept, universeSeed);
  const isMorphology = concept.id.kind === "morphology";
  const occurrences = isMorphology
    ? collectMorphologyOccurrences(universeSeed, concept.id)
    : collectSampledOccurrences(universeSeed, concept.id);
  const occurrenceParagraph = occurrences.length
    ? `The ${occurrences.length} sampled entries include ${occurrences.map((occurrence) => occurrence.title).join(", ")}.`
    : "No instances were recorded in the sampled nearby sectors.";
  const related = concept.related.map(conceptLink);
  const classification = concept.id.kind.replaceAll("-", " ");
  const referenceMeta = getUniverseSector(0, 0, universeSeed).galaxies[0];
  if (!referenceMeta) throw new Error("Expected a galaxy for concept reckoning references");
  const referenceGalaxy = generateGalaxyDetail(referenceMeta);
  const reckoning = referenceReckoning(referenceGalaxy);
  if (!reckoning) throw new Error("Expected a reference reckoning for concept article");
  const reckoningPage = reckoningArticleLink({
    universeSeed,
    sx: referenceMeta.sectorX,
    sy: referenceMeta.sectorY,
    index: referenceMeta.indexInSector,
  }, reckoning);
  const universePage = articleLink({ kind: "universe", universeSeed }, universeName(universeSeed));
  const year = 2381 + (seed % 31);
  return withHistoricalContext({
    title: concept.title,
    subtitle: SUBTITLE,
    lead: [concept.description],
    infobox: [
      { label: "Classification", value: classification },
      { label: "Concept value", value: concept.title },
      { label: "Universe seed", value: String(universeSeed) },
    ],
    sections: [
      {
        id: "overview",
        heading: "Overview",
        paragraphs: [
          `In the ${universeName(universeSeed)} catalogue, this entry is classified as ${classification}. The description reflects the specific use of that term in its field.`,
        ],
        links: [universePage],
        figures: [],
      },
      {
        id: "occurrence",
        heading: "Occurrence",
        paragraphs: [occurrenceParagraph],
        links: occurrences,
        figures: [],
      },
      {
        id: "related-concepts",
        heading: "Related Concepts",
        paragraphs: [related.length ? "Related concepts provide additional context." : "No related concepts are recorded."],
        links: related,
        figures: [],
      },
      {
        id: "see-also",
        heading: "See also",
        paragraphs: ["Further information is available in related concepts and sampled occurrences."],
        links: [...related, ...occurrences.slice(0, 5)],
        figures: [],
      },
    ],
    figures: [],
    seeAlso: [...related, universePage, reckoningPage],
    categories: [],
    references: pickMany([
      `Aetheria Concept Registry (${formatReckonedYear(year, reckoning)}).`,
      `Aetheria Encyclopedic Classification, volume ${(seed % 8) + 1} (${formatReckonedYear(year - 4, reckoning)}).`,
      `Galactic Knowledge Survey (${formatReckonedYear(year - 9, reckoning)}).`,
      `Aetheria Comparative Index (${formatReckonedYear(year - 13, reckoning)}).`,
    ], 3, seed, 811),
  }, concept.id.kind, seed, reckoning, reckoningPage);
}
