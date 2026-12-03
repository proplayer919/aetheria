import { getSystemCatalog } from "../../galaxy/systemCatalog";
import { hashSeed, pickMany } from "../../lib/prng";
import type {
  ArchitecturalTradition,
  Building,
  Culture,
  Currency,
  GalaxyDetail,
  Race,
  Reckoning,
  Settlement,
  StarSystem,
} from "../../types";
import type { AlienLanguage } from "../../xenology/AlienLanguage";
import { categoriesForEntity } from "../category-links";
import { conceptLinksForValue } from "../concepts";
import {
  deriveIndustries,
  type DerivedIndustry,
  type SettlementRef,
} from "../derive";
import { encodePath, slugify, type ConceptKind, type WikiEntityId } from "../ids";
import { figureSpecsForEntity } from "../figures/specs";
import type { ResolvedEntity } from "../resolve";
import { withHistoricalContext } from "./history";
import { createProse, sentenceBank } from "./prose";
import type { Article, ArticleLink, ArticleSection, InfoboxRow } from "./types";
import { formatReckonedYear, reckoningArticleLink, referenceReckoning } from "../reckoning";
import { estimateBuildingPopulations } from "../../planet/population";

const SUBTITLE = "From Aetheria, the free encyclopedia";
type GalaxyScopedId = Extract<WikiEntityId, { index: number }>;
type WorldAddressId = Extract<WikiEntityId, { systemId: number; planetId: number }>;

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

function conceptRow(label: string, kind: ConceptKind, value: string): InfoboxRow {
  const concept = conceptLink(kind, value);
  return concept ? { label, value, link: concept } : { label, value };
}

function uniqueLinks(links: Array<ArticleLink | null>): ArticleLink[] {
  const seen = new Set<string>();
  return links.filter((item): item is ArticleLink => {
    if (!item || seen.has(item.path)) return false;
    seen.add(item.path);
    return true;
  });
}

function section(
  heading: string,
  paragraphs: string[],
  links: Array<ArticleLink | null> = [],
  figures: ArticleSection["figures"] = [],
): ArticleSection {
  return { id: slugify(heading), heading, paragraphs, links: uniqueLinks(links), figures };
}

function references(seed: number, reckoning: Reckoning): string[] {
  const year = 2381 + (seed % 31);
  return pickMany([
    `Aetheria Xenological Survey (${formatReckonedYear(year, reckoning)}).`,
    `Cultural and Linguistic Register, volume ${(seed % 8) + 1} (${formatReckonedYear(year - 4, reckoning)}).`,
    `Aetheria Settlement Census (${formatReckonedYear(year - 9, reckoning)}).`,
    `Interstellar Industry Atlas (${formatReckonedYear(year - 13, reckoning)}).`,
  ], 3, seed, 811);
}

function lead(
  entity: ResolvedEntity,
  templates: readonly string[],
  facts: Record<string, string | number>,
): string[] {
  const seed = articleSeed(entity);
  return sentenceBank(createProse(seed), templates, facts, seed, 1);
}

function lowercaseInitial(value: string): string {
  return value.length > 0 ? `${value[0].toLowerCase()}${value.slice(1)}` : value;
}

function asSentence(value: string): string {
  const text = value.trim();
  if (text.length === 0) return text;
  const capitalized = text[0].toUpperCase() + text.slice(1);
  return /[.!?]$/.test(capitalized) ? capitalized : `${capitalized}.`;
}

function makeArticle(
  entity: ResolvedEntity,
  leadParagraphs: string[],
  infobox: InfoboxRow[],
  sections: ArticleSection[],
  seeAlso: Array<ArticleLink | null>,
): Article {
  const associatedCultureId = entity.id.kind === "language"
    ? entity.id.languageId
    : "cultureId" in entity.id
      ? entity.id.cultureId
      : null;
  const associatedCulture = associatedCultureId === null
    ? undefined
    : entity.galaxy?.cultures.find((culture) => culture.id === associatedCultureId);
  const explicitReckoningId = entity.id.kind === "reckoning" ? entity.id.reckoningId : null;
  const selectedReckoningId = explicitReckoningId ?? associatedCulture?.reckoningId;
  const reckoning = entity.galaxy?.reckonings.find(
    (candidate) => candidate.id === selectedReckoningId,
  ) ?? referenceReckoning(entity.galaxy);
  if (!reckoning) throw new Error("Expected a reference reckoning for civilization article");
  const meta = entity.galaxy?.meta;
  if (!meta) throw new Error("Expected galaxy metadata for civilization article");
  const reckoningPage = reckoningArticleLink({
    universeSeed: entity.id.universeSeed,
    sx: meta.sectorX,
    sy: meta.sectorY,
    index: meta.indexInSector,
  }, reckoning);
  return withHistoricalContext({
    title: entity.title,
    subtitle: SUBTITLE,
    lead: leadParagraphs,
    infobox,
    sections,
    figures: figureSpecsForEntity(entity),
    seeAlso: uniqueLinks([...seeAlso, reckoningPage]),
    categories: categoriesForEntity(entity),
    references: references(articleSeed(entity), reckoning),
  }, entity.id.kind, articleSeed(entity), reckoning, reckoningPage);
}

function galaxyAddress(id: GalaxyScopedId) {
  return {
    universeSeed: id.universeSeed,
    sx: id.sx,
    sy: id.sy,
    index: id.index,
  };
}

function worldAddress(id: WorldAddressId) {
  return {
    ...galaxyAddress(id),
    systemId: id.systemId,
    planetId: id.planetId,
  };
}

function raceLink(
  id: GalaxyScopedId,
  galaxy: GalaxyDetail,
  raceId: number,
): ArticleLink {
  const race = galaxy.races.find((candidate) => candidate.id === raceId);
  return link({ ...galaxyAddress(id), kind: "race", raceId }, race?.name ?? `Race ${raceId + 1}`);
}

function cultureLink(
  id: GalaxyScopedId,
  galaxy: GalaxyDetail,
  cultureId: number,
): ArticleLink {
  const culture = galaxy.cultures.find((candidate) => candidate.id === cultureId);
  return link(
    { ...galaxyAddress(id), kind: "culture", cultureId },
    culture?.name ?? `Culture ${cultureId + 1}`,
  );
}

function polityLink(id: GalaxyScopedId, culture: Culture): ArticleLink {
  return link({ ...galaxyAddress(id), kind: "polity", cultureId: culture.id }, `${culture.name} Government`);
}

function architectureLink(id: GalaxyScopedId, culture: Culture): ArticleLink {
  return link({ ...galaxyAddress(id), kind: "architecture", cultureId: culture.id }, culture.architecture.name);
}

function currencyLink(id: GalaxyScopedId, currency: Currency): ArticleLink {
  return link({ ...galaxyAddress(id), kind: "currency", currencyId: currency.id }, currency.name);
}

function reckoningLink(id: GalaxyScopedId, reckoning: Reckoning): ArticleLink {
  return link({ ...galaxyAddress(id), kind: "reckoning", reckoningId: reckoning.id }, reckoning.name);
}

function languageLink(id: GalaxyScopedId, culture: Culture): ArticleLink {
  return link(
    { ...galaxyAddress(id), kind: "language", languageId: culture.id },
    culture.language.name,
  );
}

function systemLink(id: GalaxyScopedId, systemId: number, title: string): ArticleLink {
  return link({ ...galaxyAddress(id), kind: "system", systemId }, title);
}

function planetLink(id: GalaxyScopedId, systemId: number, planetId: number, title: string): ArticleLink {
  return link(
    { ...galaxyAddress(id), kind: "planet", systemId, planetId },
    title,
  );
}

function settlementLink(id: GalaxyScopedId, settlement: SettlementRef): ArticleLink {
  return link(
    {
      ...galaxyAddress(id),
      kind: "settlement",
      systemId: settlement.systemId,
      planetId: settlement.planetId,
      settlementId: settlement.settlementId,
    },
    settlement.title,
  );
}

function industryLink(id: GalaxyScopedId, industry: DerivedIndustry): ArticleLink {
  return link({ ...galaxyAddress(id), kind: "industry", slug: industry.slug }, industry.name);
}

function industriesForCulture(galaxy: GalaxyDetail, cultureId: number): DerivedIndustry[] {
  return deriveIndustries(galaxy).filter((industry) => industry.cultureIds.includes(cultureId));
}

function worldContext(entity: ResolvedEntity): {
  system: StarSystem;
  planet: NonNullable<ReturnType<StarSystem["planets"]["find"]>>;
} | null {
  const { id } = entity;
  if (!("systemId" in id) || !("planetId" in id) || !entity.galaxy) return null;
  const system = getSystemCatalog(entity.galaxy).resolveSystem(id.systemId);
  const planet = system?.planets.find((candidate) => candidate.id === id.planetId);
  return system && planet ? { system, planet } : null;
}

export function buildRaceArticle(entity: ResolvedEntity): Article {
  assertKind(entity, "race");
  const race = entity.payload as Race;
  const galaxy = entity.galaxy;
  if (!galaxy) throw new Error("Expected galaxy data for race");
  const cultures = race.cultureIds
    .map((cultureId) => galaxy.cultures.find((culture) => culture.id === cultureId))
    .filter((culture): culture is Culture => culture !== undefined);
  const homeSystem = race.homeSystemId === null
    ? undefined
    : getSystemCatalog(galaxy).resolveSystem(race.homeSystemId) ?? undefined;
  const homePlanet = homeSystem && race.homePlanetId !== null
    ? homeSystem.planets.find((planet) => planet.id === race.homePlanetId)
    : undefined;
  const homeLinks = homeSystem
    ? [
        systemLink(entity.id, homeSystem.id, homeSystem.name),
        ...(homePlanet
          ? [planetLink(entity.id, homeSystem.id, homePlanet.id, homePlanet.name)]
          : []),
      ]
    : [];
  const cultureLinks = cultures.map((culture) => cultureLink(entity.id, galaxy, culture.id));
  const physiology = race.physiology;
  const protoLanguage = race.protoLanguage;
  return makeArticle(
    entity,
    lead(entity, [
      "{name} is a sophont lineage with a {bodyPlan} body plan and a {respiration} respiratory system.",
      "The {name} lineage is characterized by {symmetry} symmetry and {bodyPlan} physiology.",
    ], {
      name: race.name,
      bodyPlan: physiology.bodyPlan,
      respiration: physiology.respiration,
      symmetry: physiology.symmetry,
    }),
    [
      conceptRow("Body plan", "body-plan", physiology.bodyPlan),
      conceptRow("Symmetry", "symmetry", physiology.symmetry),
      conceptRow("Respiration", "respiration", physiology.respiration),
      conceptRow("Senses", "sense", physiology.senses),
      conceptRow("Vocal tract", "vocal-tract", physiology.vocalTract),
      { label: "Lifespan", value: `${physiology.lifespanYears} years` },
      { label: "Cultures", value: String(cultures.length) },
    ],
    [
      section("Overview", [
        `${race.name} has ${physiology.lifespanYears}-year typical lifespan and an ideal gravity of ${physiology.idealGravityG.toFixed(2)} g.`,
      ], [...homeLinks, ...cultureLinks]),
      section("Physiology", [
        `${physiology.bodyPlan}, ${physiology.symmetry} symmetry, and ${physiology.respiration} respiration characterize the lineage.`,
      ], [
        conceptLink("body-plan", physiology.bodyPlan),
        conceptLink("symmetry", physiology.symmetry),
        conceptLink("respiration", physiology.respiration),
        conceptLink("sense", physiology.senses),
        conceptLink("vocal-tract", physiology.vocalTract),
      ]),
      section("Homeworld", [
        homePlanet
          ? `${race.name}'s recorded homeworld is ${homePlanet.name} in ${homeSystem!.name}.`
          : homeSystem
            ? `${race.name}'s recorded home system is ${homeSystem.name}; no homeworld is specified.`
            : `${race.name} has no recorded home system or homeworld.`,
      ], homeLinks),
      section("Cultures", [
        `${cultures.length} cultures are associated with this lineage.`,
      ], cultureLinks),
      section("Language", [
        `The proto-language is ${protoLanguage.name}, with ${protoLanguage.wordOrder} word order and ${protoLanguage.pluralRule.toLowerCase()} plural marking.`,
      ], cultures.map((culture) => languageLink(entity.id, culture))),
    ],
    [...homeLinks, ...cultureLinks],
  );
}

export function buildCultureArticle(entity: ResolvedEntity): Article {
  assertKind(entity, "culture");
  const culture = entity.payload as Culture;
  const galaxy = entity.galaxy;
  if (!galaxy) throw new Error("Expected galaxy data for culture");
  const race = galaxy.races.find((candidate) => candidate.id === culture.raceId);
  const catalog = getSystemCatalog(galaxy);
  const systems = culture.sampleSystemIds
    .map((systemId) => catalog.resolveSystem(systemId))
    .filter((system): system is StarSystem => system !== null);
  const industries = industriesForCulture(galaxy, culture.id);
  const language = culture.language;
  const currency = galaxy.currencies.find((candidate) => candidate.id === culture.currencyId);
  const reckoning = galaxy.reckonings.find((candidate) => candidate.id === culture.reckoningId);
  const parentRace = raceLink(entity.id, galaxy, culture.raceId);
  const languagePage = languageLink(entity.id, culture);
  const governmentPage = polityLink(entity.id, culture);
  const architecturePage = architectureLink(entity.id, culture);
  const currencyPage = currency ? currencyLink(entity.id, currency) : null;
  const reckoningPage = reckoning ? reckoningLink(entity.id, reckoning) : null;
  const territoryLinks = systems.map((system) => systemLink(entity.id, system.id, system.name));
  const industryLinks = industries.map((industry) => industryLink(entity.id, industry));
  return makeArticle(
    entity,
    lead(entity, [
      "{name} is a {government} culture associated with the {ethos} ethos.",
      "The {name} culture combines {government} governance with a {ethos} ethos.",
    ], { name: culture.name, government: culture.government, ethos: culture.ethos.name }),
    [
      { label: "Species", value: race?.name ?? culture.raceName, link: parentRace },
      conceptRow("Government", "government", culture.government),
      { label: "Government structure", value: "Institutional profile", link: governmentPage },
      conceptRow("Ethos", "ethos", culture.ethos.name),
      { label: "Architecture", value: culture.architecture.name, link: architecturePage },
      ...(currency ? [{
        label: "Currency",
        value: `${currency.symbol} ${currency.name}`,
        link: currencyLink(entity.id, currency),
      }] : []),
      ...(reckoning ? [{
        label: "Reckoning",
        value: reckoning.name,
        link: reckoningPage ?? undefined,
      }] : []),
      { label: "Industrial level", value: String(culture.industrialLevel) },
      { label: "Systems", value: String(systems.length) },
      { label: "Language", value: language.name, link: languagePage },
    ],
    [
      section("Overview", [
        `${culture.name} is ${culture.isAncestral ? "an ancestral" : "a descendant"} culture with ${systems.length} associated systems.`,
      ], [parentRace, languagePage]),
      section("Government and Ethos", [
        `${culture.government} governance is paired with the ${culture.ethos.name} ethos: ${culture.ethos.desc}`,
      ], [governmentPage, conceptLink("government", culture.government), conceptLink("ethos", culture.ethos.name)]),
      section("Territory", [
        `${culture.name} is recorded across ${systems.length} star systems.`,
      ], territoryLinks),
      section("Language", [
        `${language.name} uses ${language.wordOrder} word order and ${language.pluralRule.toLowerCase()} plural marking.`,
      ], [
        languagePage,
        conceptLink("word-order", language.wordOrder),
        conceptLink("plural-strategy", language.pluralRule),
      ]),
      section("Industry", [
        `${industries.length} derived industries are associated with this culture.`,
      ], industryLinks),
      section("Architecture, Currency, and Reckoning", [
        `${culture.architecture.name} is the culture's architectural tradition, ${currency ? `${currency.name} (${currency.symbol})` : "no currency"} is used across its recorded territory, and its dates are recorded in the ${reckoning?.name ?? "unrecorded"} calendar.`,
      ], [architecturePage, currencyPage, reckoningPage]),
    ],
    [parentRace, governmentPage, architecturePage, currencyPage, reckoningPage, languagePage, ...industryLinks.slice(0, 3)],
  );
}

export function buildPolityArticle(entity: ResolvedEntity): Article {
  assertKind(entity, "polity");
  const galaxy = entity.galaxy;
  if (!galaxy) throw new Error("Expected galaxy data for polity");
  const culture = galaxy.cultures.find((candidate) => candidate.id === entity.id.cultureId);
  if (!culture) throw new Error("Expected culture for polity");
  const government = culture.governmentStructure;
  const culturePage = cultureLink(entity.id, galaxy, culture.id);
  const related = government.relatedCultureIds
    .map((cultureId) => galaxy.cultures.find((candidate) => candidate.id === cultureId))
    .filter((candidate): candidate is Culture => candidate !== undefined)
    .map((candidate) => polityLink(entity.id, candidate));
  const architecturePage = architectureLink(entity.id, culture);
  const currency = galaxy.currencies.find((candidate) => candidate.id === culture.currencyId);
  const currencyPage = currency ? currencyLink(entity.id, currency) : null;

  return makeArticle(
    entity,
    lead(entity, [
      "{culture} follows a {type} system with legislative authority organized through {legislature}.",
    ], {
      culture: culture.name,
      type: culture.government,
      legislature: lowercaseInitial(government.legislature),
    }),
    [
      { label: "Culture", value: culture.name, link: culturePage },
      conceptRow("Government type", "government", culture.government),
      { label: "Executive", value: asSentence(government.executive) },
      { label: "Elections", value: government.elections },
      { label: "Legislature", value: government.legislature },
    ],
    [
      section("Overview", [
        `${culture.name} is classified as a ${culture.government}; this page records its executive, electoral, and legislative arrangements.`,
      ], [culturePage, conceptLink("government", culture.government)]),
      section("Executive", [asSentence(government.executive)], [culturePage]),
      section("Elections", [government.elections], [culturePage]),
      section("Legislature", [
        `${government.legislature}. ${government.legislativeProcess}`,
      ], [culturePage]),
      section("Related Governments", [
        related.length > 0
          ? `${related.length} government structures in this galaxy are cross-linked from this cultural polity.`
          : "No related government structures are catalogued.",
      ], related),
    ],
    [culturePage, architecturePage, currencyPage, ...related],
  );
}

export function buildArchitectureArticle(entity: ResolvedEntity): Article {
  assertKind(entity, "architecture");
  const galaxy = entity.galaxy;
  if (!galaxy) throw new Error("Expected galaxy data for architecture");
  const culture = galaxy.cultures.find((candidate) => candidate.id === entity.id.cultureId);
  if (!culture) throw new Error("Expected culture for architecture");
  const tradition = entity.payload as ArchitecturalTradition;
  const culturePage = cultureLink(entity.id, galaxy, culture.id);
  const buildingLinks: ArticleLink[] = [];

  const catalog = getSystemCatalog(galaxy);
  for (const systemId of culture.sampleSystemIds) {
    const system = catalog.resolveSystem(systemId);
    if (!system || system.cultureId !== culture.id) continue;
    for (const planet of system.planets) {
      if (planet.isBelt) continue;
      for (const settlement of planet.cartography.settlements) {
        for (const building of settlement.buildings) {
          if (building.cultureId !== culture.id || buildingLinks.length >= 8) continue;
          buildingLinks.push(link({
            ...galaxyAddress(entity.id),
            systemId: system.id,
            planetId: planet.id,
            kind: "building",
            settlementId: settlement.id,
            buildingId: building.id,
          }, building.name));
        }
      }
      if (buildingLinks.length >= 8) break;
    }
    if (buildingLinks.length >= 8) break;
  }

  return makeArticle(
    entity,
    lead(entity, [
      "{name} is the architectural tradition of {culture}, using {materials} in {forms}.",
      "The {culture} tradition known as {name} combines {materials} with {forms}.",
    ], {
      name: tradition.name,
      culture: culture.name,
      materials: tradition.materials.join(" and "),
      forms: tradition.forms,
    }),
    [
      { label: "Culture", value: culture.name, link: culturePage },
      { label: "Materials", value: tradition.materials.join(", ") },
      { label: "Forms", value: tradition.forms },
      { label: "Motifs", value: tradition.motifs.join(", ") },
    ],
    [
      section("Overview", [
        `${tradition.name} is associated with ${culture.name} and is expressed in ${buildingLinks.length} sampled buildings.`,
      ], [culturePage, ...buildingLinks]),
      section("Materials and Form", [
        `${asSentence(tradition.constructionMethod)} Its characteristic forms include ${tradition.forms}, with ${tradition.motifs.join(" and ")} motifs.`,
      ], buildingLinks),
      section("Environmental Adaptation", [asSentence(tradition.environmentalAdaptation)], [culturePage]),
      section("Buildings", [
        buildingLinks.length > 0
          ? `${buildingLinks.length} catalogued buildings use this architectural tradition.`
          : "No buildings using this tradition are currently catalogued.",
      ], buildingLinks),
    ],
    [culturePage, ...buildingLinks.slice(0, 4)],
  );
}

export function buildCurrencyArticle(entity: ResolvedEntity): Article {
  assertKind(entity, "currency");
  const galaxy = entity.galaxy;
  if (!galaxy) throw new Error("Expected galaxy data for currency");
  const currency = entity.payload as Currency;
  const participatingCultures = currency.cultureIds
    .map((cultureId) => galaxy.cultures.find((candidate) => candidate.id === cultureId))
    .filter((candidate): candidate is Culture => candidate !== undefined);
  const culturePages = participatingCultures.map((culture) => cultureLink(entity.id, galaxy, culture.id));
  const exchangeRates = currency.exchangeRates.flatMap((exchange) => {
    const target = galaxy.currencies.find((candidate) => candidate.id === exchange.currencyId);
    return target ? [{
      target,
      rate: exchange.unitsPerUnit,
      page: currencyLink(entity.id, target),
    }] : [];
  });

  return makeArticle(
    entity,
    lead(entity, [
      "{name}, represented by {symbol}, is a currency recognized by {cultures} cultures.",
      "The {symbol} unit is the currency {name}, shared across {cultures} cultures.",
    ], { name: currency.name, symbol: currency.symbol, cultures: participatingCultures.length }),
    [
      { label: "Symbol", value: currency.symbol },
      { label: "Participating cultures", value: String(participatingCultures.length) },
      { label: "Exchange counterparts", value: String(exchangeRates.length) },
    ],
    [
      section("Overview", [
        `${currency.name} (${currency.symbol}) is recognized across ${participatingCultures.length} cultures in ${galaxy.meta.name}.`,
      ], culturePages),
      section("Participating Cultures", [
        participatingCultures.length > 0
          ? `${currency.name} is used by ${participatingCultures.map((culture) => culture.name).join(", ")}.`
          : "No participating cultures are recorded.",
      ], culturePages),
      section("Exchange Rates", [
        ...exchangeRates.map(({ target, rate }) =>
          `1 ${currency.symbol} equals ${rate.toFixed(4)} ${target.symbol} (${target.name}).`,
        ),
      ], exchangeRates.map(({ page }) => page)),
    ],
    [...culturePages, ...exchangeRates.map(({ page }) => page)],
  );
}

export function buildReckoningArticle(entity: ResolvedEntity): Article {
  assertKind(entity, "reckoning");
  const galaxy = entity.galaxy;
  if (!galaxy) throw new Error("Expected galaxy data for reckoning");
  const reckoning = entity.payload as Reckoning;
  const participatingCultures = reckoning.cultureIds
    .map((cultureId) => galaxy.cultures.find((candidate) => candidate.id === cultureId))
    .filter((candidate): candidate is Culture => candidate !== undefined);
  const culturePages = participatingCultures.map((culture) => cultureLink(entity.id, galaxy, culture.id));
  const otherReckonings = galaxy.reckonings.filter((candidate) => candidate.id !== reckoning.id);
  const otherPages = otherReckonings.map((candidate) => reckoningLink(entity.id, candidate));

  return makeArticle(
    entity,
    lead(entity, [
      "{name} is a shared calendar reckoning used by {cultures} cultures in {galaxy}.",
      "{cultures} cultures record dates with the {name}, measured through {measurement}.",
    ], {
      name: reckoning.name,
      cultures: participatingCultures.length,
      galaxy: galaxy.meta.name,
      measurement: reckoning.measuredBy,
    }),
    [
      { label: "Participating cultures", value: String(participatingCultures.length) },
      { label: "Mean year length", value: `${reckoning.daysPerYear.toFixed(2)} standard days` },
      { label: "Epoch offset", value: `${reckoning.epochOffsetDays.toLocaleString("en-US")} standard days` },
      { label: "Other reckonings", value: String(otherReckonings.length) },
    ],
    [
      section("Overview", [
        `${reckoning.name} is used by ${participatingCultures.length} cultures across ${galaxy.meta.name}.`,
      ], culturePages),
      section("Measurement", [
        `A year in this reckoning is measured by ${reckoning.measuredBy}.`,
        "The converter treats each year as beginning at its epoch boundary and uses the mean cycle length to translate dates.",
      ]),
      section("Participating Cultures", [
        participatingCultures.length > 0
          ? `${reckoning.name} is used by ${participatingCultures.map((culture) => culture.name).join(", ")}.`
          : "No participating cultures are recorded; this is the galaxy's standard reference reckoning.",
      ], culturePages),
      section("Other Reckonings", [
        otherReckonings.length > 0
          ? `This galaxy also records dates with ${otherReckonings.map((candidate) => candidate.name).join(", ")}.`
          : "No other reckonings are recorded in this galaxy.",
      ], otherPages),
    ],
    [...culturePages, ...otherPages],
  );
}

export function buildLanguageArticle(entity: ResolvedEntity): Article {
  assertKind(entity, "language");
  const language = entity.payload as AlienLanguage;
  const galaxy = entity.galaxy;
  if (!galaxy) throw new Error("Expected galaxy data for language");
  const culture = galaxy.cultures.find((candidate) => candidate.id === entity.id.languageId);
  if (!culture) throw new Error("Expected parent culture for language");
  const parentCulture = cultureLink(entity.id, galaxy, culture.id);
  const wordOrder = conceptLink("word-order", language.wordOrder);
  const pluralStrategy = conceptLink("plural-strategy", language.pluralRule);
  const dialectDescription = language.isDialect
    ? `This dialect records ${Object.keys(language.shiftMap).length} sound shifts from its parent language.`
    : "The language is recorded as a primary cultural language rather than a derived dialect.";
  return makeArticle(
    entity,
    lead(entity, [
      "{name} is the language associated with the {culture} culture and follows {wordOrder} word order.",
      "The {name} language is documented for the {culture} culture, with {wordOrder} constituent order.",
    ], { name: language.name, culture: culture.name, wordOrder: language.wordOrder }),
    [
      { label: "Culture", value: culture.name, link: parentCulture },
      conceptRow("Word order", "word-order", language.wordOrder),
      conceptRow("Plural strategy", "plural-strategy", language.pluralRule),
      { label: "Consonants", value: String(language.consonants.length) },
      { label: "Vowels", value: String(language.vowels.length) },
      { label: "Dialect", value: language.isDialect ? "Yes" : "No" },
    ],
    [
      section("Overview", [
        `${language.name} is the language of ${culture.name}.`,
      ], [parentCulture]),
      section("Phonology", [
        `Its inventory contains ${language.consonants.join(", ")} consonants and ${language.vowels.join(", ")} vowels.`,
      ]),
      section("Grammar", [
        `The language uses ${language.wordOrder} word order, ${language.pluralRule.toLowerCase()} plural marking, and the genitive particle “${language.genitiveParticle}”.`,
      ], [wordOrder, pluralStrategy]),
      section("Lexicon", [
        `${Object.keys(language.lexicon).length} generated lexical roots are recorded; compounds include forms such as ${language.compound("star", "galaxy")}.`,
      ]),
      section("Dialects", [dialectDescription], [parentCulture]),
    ],
    [parentCulture, wordOrder, pluralStrategy],
  );
}

export function buildSpeciesArticle(entity: ResolvedEntity): Article {
  assertKind(entity, "species");
  const context = worldContext(entity);
  if (!context || context.planet.isBelt) throw new Error("Expected solid planet for species");
  const { system, planet } = context;
  const species = entity.payload;
  const parent = planetLink(entity.id, system.id, planet.id, planet.name);
  const systemPage = systemLink(entity.id, system.id, system.name);
  const preyLinks = "preysOn" in species
    ? planet.ecology.prey
        .map((prey, preyId) =>
          prey.name === species.preysOn
            ? link(
                { ...worldAddress(entity.id), kind: "species", speciesKind: "prey", speciesId: preyId },
                prey.name,
              )
            : null,
        )
    : [];
  let details: { role: string; description: string; interaction: string };
  if ("style" in species) {
    details = {
      role: "predator",
      description: `${species.style} predator adapted by ${species.adaptation}.`,
      interaction: `Its recorded prey is ${species.preysOn}.`,
    };
  } else if ("defense" in species) {
    details = {
      role: "prey",
      description: `${species.bodyPlan} prey uses ${species.defense} for defense and feeds on ${species.diet}.`,
      interaction: "The species is part of the planet's recorded prey community.",
    };
  } else if ("role" in species && "adaptation" in species) {
    details = {
      role: "producer",
      description: `${species.role} producer with the adaptation: ${species.adaptation}.`,
      interaction: "The species is recorded among the planet's primary producers.",
    };
  } else {
    throw new Error("Expected species payload");
  }
  const roleConcept = "bodyPlan" in species ? conceptLink("body-plan", species.bodyPlan) : null;
  const ecologyKindConcept = conceptLink("ecology-status", planet.ecology.status);
  return makeArticle(
    entity,
    lead(entity, [
      "{name} is a {role} species recorded in the ecology of {planet}.",
      "The {name} species is classified as {role} on {planet}.",
    ], { name: entity.title, role: details.role, planet: planet.name }),
    [
      { label: "Trophic role", value: details.role },
      { label: "Planet", value: planet.name, link: parent },
      { label: "Ecology status", value: planet.ecology.status, link: ecologyKindConcept ?? undefined },
      ...(roleConcept ? [{ label: "Body plan", value: "bodyPlan" in species ? species.bodyPlan : "", link: roleConcept }] : []),
    ],
    [
      section("Overview", [details.description], [parent]),
      section("Ecology", [
        `${entity.title} is recorded on ${planet.name}, whose biosphere status is ${planet.ecology.status}.`,
      ], [parent, ecologyKindConcept]),
      section("Trophic Role", [details.description], [roleConcept]),
      section("Interaction with Civilization", [
        `${details.interaction} The parent system is ${system.name}.`,
      ], [parent, systemPage, ...preyLinks]),
    ],
    [parent, systemPage, ...preyLinks],
  );
}

export function buildSettlementArticle(entity: ResolvedEntity): Article {
  assertKind(entity, "settlement");
  const settlement = entity.payload as Settlement;
  const context = worldContext(entity);
  if (!context || context.planet.isBelt) throw new Error("Expected solid planet for settlement");
  const { system, planet } = context;
  const galaxy = entity.galaxy;
  const culture = galaxy?.cultures.find((candidate) => candidate.id === settlement.cultureId);
  const currency = culture && galaxy
    ? galaxy.currencies.find((candidate) => candidate.id === culture.currencyId)
    : undefined;
  const currencyPage = currency ? currencyLink(entity.id, currency) : null;
  const architecturePage = culture ? architectureLink(entity.id, culture) : null;
  const parentPlanet = planetLink(entity.id, system.id, planet.id, planet.name);
  const parentSystem = systemLink(entity.id, system.id, system.name);
  const biome = planet.cartography.biomes.find((candidate) => candidate.id === settlement.biomeId);
  const biomePage = biome
    ? link({ ...worldAddress(entity.id), kind: "biome", biomeId: biome.id }, biome.name)
    : null;
  const buildingLinks = settlement.buildings.map((building) =>
    link(
      { ...worldAddress(entity.id), kind: "building", settlementId: settlement.id, buildingId: building.id },
      building.name,
    ),
  );
  const roleConcept = conceptLink("settlement-role", settlement.role);
  const planConcept = conceptLink("urban-plan", settlement.urbanPlan);
  return makeArticle(
    entity,
    lead(entity, [
      "{name} is a {role} settlement on {planet}, organized around a {plan} plan.",
      "The {role} settlement of {name} lies on {planet} and follows a {plan} urban plan.",
    ], { name: settlement.name, role: settlement.role, planet: planet.name, plan: settlement.urbanPlan }),
    [
      conceptRow("Role", "settlement-role", settlement.role),
      conceptRow("Urban plan", "urban-plan", settlement.urbanPlan),
      { label: "Population estimate", value: `~${settlement.population.toLocaleString("en-US")} residents` },
      { label: "Planet", value: planet.name, link: parentPlanet },
      { label: "Buildings", value: String(settlement.buildings.length) },
      ...(culture ? [{
        label: "Architecture",
        value: culture.architecture.name,
        link: architectureLink(entity.id, culture),
      }] : []),
      ...(currency && culture ? [{
        label: "Currency",
        value: `${currency.symbol} ${currency.name}`,
        link: currencyLink(entity.id, currency),
      }] : []),
    ],
    [
      section("Overview", [
        `${settlement.name} is a ${settlement.role.toLowerCase()} with a recorded population of ${settlement.population.toLocaleString("en-US")}.`,
      ], [parentPlanet, parentSystem]),
      section("Geography", [
        biome
          ? `${settlement.name} is located in the ${biome.name} biome on ${planet.name} at ${settlement.lat}° latitude and ${settlement.lon}° longitude.`
          : `${settlement.name} is mapped on ${planet.name} at ${settlement.lat}° latitude and ${settlement.lon}° longitude.`,
      ], [parentPlanet, parentSystem, biomePage]),
      section("Districts and Buildings", [
        `The settlement uses a ${settlement.urbanPlan} plan and contains ${settlement.buildings.length} catalogued buildings.`,
      ], [planConcept, architecturePage, ...buildingLinks]),
      section("Economy", [
        `${settlement.role} operations support a population of ${settlement.population.toLocaleString("en-US")}${currency ? ` using ${currency.name} (${currency.symbol})` : ""}.`,
      ], [roleConcept, parentPlanet, currencyPage]),
    ],
    [parentPlanet, parentSystem, biomePage, architecturePage, currencyPage, ...buildingLinks.slice(0, 3)],
  );
}

export function buildBuildingArticle(entity: ResolvedEntity): Article {
  assertKind(entity, "building");
  const building = entity.payload as Building;
  const context = worldContext(entity);
  if (!context || context.planet.isBelt) throw new Error("Expected solid planet for building");
  const { system, planet } = context;
  const settlement = planet.cartography.settlements.find(
    (candidate) => candidate.id === entity.id.settlementId,
  );
  if (!settlement) throw new Error("Expected parent settlement for building");
  const settlementPage = link(
    { ...worldAddress(entity.id), kind: "settlement", settlementId: settlement.id },
    settlement.name,
  );
  const parentPlanet = planetLink(entity.id, system.id, planet.id, planet.name);
  const roleConcept = conceptLink("building-role", building.role);
  const shapeConcept = conceptLink("building-shape", building.shape);
  const culture = entity.galaxy?.cultures.find((candidate) => candidate.id === building.cultureId);
  const currency = culture && entity.galaxy
    ? entity.galaxy.currencies.find((candidate) => candidate.id === culture.currencyId)
    : undefined;
  const architecturePage = culture ? architectureLink(entity.id, culture) : null;
  const currencyPage = currency ? currencyLink(entity.id, currency) : null;
  const isExchangeBuilding = /exchange|trade|market/i.test(building.role);
  const estimatedOccupants = estimateBuildingPopulations(settlement).get(building.id) ?? 0;
  return makeArticle(
    entity,
    lead(entity, [
      "{name} is a {role} building in the settlement of {settlement}.",
      "The {role} structure {name} serves the settlement of {settlement}.",
    ], { name: building.name, role: building.role, settlement: settlement.name }),
    [
      conceptRow("Role", "building-role", building.role),
      conceptRow("Shape", "building-shape", building.shape),
      ...(culture ? [{
        label: "Architecture",
        value: culture.architecture.name,
        link: architectureLink(entity.id, culture),
      }] : []),
      ...(isExchangeBuilding && currency ? [{
        label: "Currency",
        value: `${currency.symbol} ${currency.name}`,
        link: currencyLink(entity.id, currency),
      }] : []),
      { label: "Settlement", value: settlement.name, link: settlementPage },
      { label: "Planet", value: planet.name, link: parentPlanet },
      { label: "Estimated occupants", value: `~${estimatedOccupants.toLocaleString("en-US")} residents` },
    ],
    [
      section("Overview", [
        `${building.desc}${isExchangeBuilding && currency ? ` It handles ${currency.name} (${currency.symbol}) exchange.` : ""}`,
      ], [settlementPage, architecturePage, isExchangeBuilding ? currencyPage : null]),
      section("Function", [
        `${building.role} is the recorded function of this ${building.shape}-form building on ${planet.name}${culture ? `, following the ${culture.architecture.name} architectural tradition` : ""}.`,
      ], [roleConcept, shapeConcept, architecturePage, parentPlanet]),
      section("District", [
        `${building.name} is part of ${settlement.name}, a ${settlement.role.toLowerCase()} using the ${settlement.urbanPlan} urban plan in ${system.name}.`,
      ], [
        settlementPage,
        conceptLink("settlement-role", settlement.role),
        conceptLink("urban-plan", settlement.urbanPlan),
      ]),
    ],
    [settlementPage, parentPlanet, roleConcept, shapeConcept, architecturePage, isExchangeBuilding ? currencyPage : null],
  );
}

export function buildIndustryArticle(entity: ResolvedEntity): Article {
  assertKind(entity, "industry");
  const industry = entity.payload as DerivedIndustry;
  const galaxy = entity.galaxy;
  if (!galaxy) throw new Error("Expected galaxy data for industry");
  const cultures = industry.cultureIds.map((cultureId) => cultureLink(entity.id, galaxy, cultureId));
  const currencyIds = Array.from(new Set(industry.cultureIds
    .map((cultureId) => galaxy.cultures.find((culture) => culture.id === cultureId)?.currencyId)
    .filter((currencyId): currencyId is number => currencyId !== undefined)));
  const currencies = currencyIds
    .map((currencyId) => galaxy.currencies.find((currency) => currency.id === currencyId))
    .filter((currency): currency is Currency => currency !== undefined);
  const currencyLinks = currencies.map((currency) => currencyLink(entity.id, currency));
  const settlements = industry.settlements.map((settlement) => settlementLink(entity.id, settlement));
  const catalog = getSystemCatalog(galaxy);
  const systems = industry.systemIds.map((systemId) => {
    const system = catalog.resolveSystem(systemId);
    return system ? systemLink(entity.id, system.id, system.name) : null;
  });
  const linkedPlanets = industry.settlements.map((settlement) => {
    const system = catalog.resolveSystem(settlement.systemId);
    const planet = system?.planets.find((candidate) => candidate.id === settlement.planetId);
    return system && planet
      ? planetLink(entity.id, system.id, planet.id, planet.name)
      : null;
  });
  const mineralNames = new Set(industry.mineralNames);
  const speciesNames = new Set(industry.speciesNames);
  const resourceLinks = industry.systemIds.flatMap((systemId) => {
    const system = catalog.resolveSystem(systemId);
    if (!system) return [];
    return system.planets.flatMap((planet) => {
      if (planet.isBelt) return [];
      const address = {
        ...galaxyAddress(entity.id),
        systemId: system.id,
        planetId: planet.id,
      };
      return [
        ...planet.geology.minerals.flatMap((mineral, mineralId) =>
          mineralNames.has(mineral.vernacularName)
            ? [link({ ...address, kind: "mineral", mineralId }, mineral.vernacularName)]
            : [],
        ),
        ...planet.ecology.producers.flatMap((species, speciesId) =>
          speciesNames.has(species.name)
            ? [link({ ...address, kind: "species", speciesKind: "producer", speciesId }, species.name)]
            : [],
        ),
        ...planet.ecology.prey.flatMap((species, speciesId) =>
          speciesNames.has(species.name)
            ? [link({ ...address, kind: "species", speciesKind: "prey", speciesId }, species.name)]
            : [],
        ),
        ...planet.ecology.predators.flatMap((species, speciesId) =>
          speciesNames.has(species.name)
            ? [link({ ...address, kind: "species", speciesKind: "predator", speciesId }, species.name)]
            : [],
        ),
      ];
    });
  });
  const typeConcept = conceptLink("industry-type", industry.type);
  const facts = {
    name: industry.name,
    settlements: `${settlements.length} ${settlements.length === 1 ? "settlement" : "settlements"}`,
    systems: `${industry.systemIds.length} star ${industry.systemIds.length === 1 ? "system" : "systems"}`,
  };
  return makeArticle(
    entity,
    lead(entity, [
      "{name} operates across {systems} and supports {settlements}.",
    ], facts),
    [
      conceptRow("Industry type", "industry-type", industry.type),
      { label: "Cultures", value: String(industry.cultureIds.length) },
      { label: "Systems", value: String(industry.systemIds.length) },
      { label: "Settlements", value: String(industry.settlements.length) },
      { label: "Mineral resources", value: String(industry.mineralNames.length) },
      { label: "Species recorded", value: String(industry.speciesNames.length) },
    ],
    [
      section("Overview", [
        `${industry.name} is classified as ${industry.type.toLowerCase()} and is associated with ${industry.cultureIds.length} cultures.`,
      ], [typeConcept, ...cultures]),
      section("Operation", [
        `The operation spans ${industry.systemIds.length} systems and includes ${industry.settlements.length} settlements.`,
      ], [typeConcept, ...systems, ...cultures]),
      section("Resources", [
        `Recorded minerals include ${industry.mineralNames.length ? industry.mineralNames.join(", ") : "none"}; ${industry.speciesNames.length} species are associated with its worlds.`,
      ], [...resourceLinks, ...linkedPlanets]),
      section("Worlds and Settlements", [
        `${industry.settlements.length} settlement records are associated with ${industry.systemIds.length} star systems.`,
      ], [...settlements, ...linkedPlanets, ...systems]),
      section("Trade and Currency", [
        currencies.length > 0
          ? `Recorded trade is denominated in ${currencies.map((currency) => `${currency.name} (${currency.symbol})`).join(", ")}.`
          : "No culture-linked currency is recorded for this industry.",
      ], currencyLinks),
    ],
    [typeConcept, ...cultures, ...currencyLinks, ...settlements.slice(0, 3), ...systems.slice(0, 3)],
  );
}
