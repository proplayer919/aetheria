import { hashSeed, pick } from "../../lib/prng";
import type { Reckoning } from "../../types";
import type { Article, ArticleLink, ArticleSection, InfoboxRow } from "./types";
import { formatReckonedYear } from "../reckoning";

type HistoryDomain =
  | "astronomy"
  | "world"
  | "ecology"
  | "geology"
  | "society"
  | "governance"
  | "trade"
  | "language"
  | "classification"
  | "chemistry"
  | "biology"
  | "architecture";

interface HistoryProfile {
  archives: readonly string[];
  revisions: readonly string[];
  currentRecords: readonly string[];
  continuities: readonly string[];
  interpretations: readonly string[];
}

const ORIGIN_TEMPLATES = [
  "The earliest surviving {archive} entry for {title} dates to {firstYear}. It records {firstFact}, using that measure to place the subject within a wider reference system.",
  "{title} entered the record in {firstYear}, in a {archive} organized around {firstFact}. What began as a locator later became the starting point for a fuller account.",
  "A {archive} dated {firstYear} provides the first durable reference to {title}. Its emphasis on {firstFact} captures what the initial survey could reliably establish.",
];

const DEVELOPMENT_TEMPLATES = [
  "By {developmentYear}, {continuity}. That decision kept the early {primaryLabel} entry useful as the catalogue expanded.",
  "In {developmentYear}, {continuity}. The original {primaryLabel} record therefore remained a baseline, not a final explanation.",
  "At {developmentYear}, later editions did not discard the first account: {continuity}. This preserved a way to compare new evidence with the original {primaryLabel} entry.",
];

const REVISION_TEMPLATES = [
  "In {revisionYear}, {revision} changed the scope of the record. Compilers cross-referenced {title} with {related} and added {secondFact}. {interpretation}",
  "The decisive revision came in {revisionYear}, when {revision} prompted editors to compare {title} with {related}. The new account added {secondFact}; {interpretation}",
  "By {revisionYear}, evidence from {revision} had moved the entry beyond its original shorthand. Its link to {related} brought in {secondFact}. {interpretation}",
];

const LEGACY_TEMPLATES = [
  "By {currentYear}, {currentRecord} preserved both generations of evidence. Present accounts retain {primaryValue} beside {secondaryValue}, making the path from initial survey to current description traceable.",
  "Today's {currentRecord} still carry the mark of that revision: they retain {primaryValue} alongside {secondaryValue}. The record is read as a history of changing evidence, not a timeless label.",
  "The entry now appears in {currentRecord}, with {primaryValue} and {secondaryValue} kept together. That layered account explains how later knowledge grew from the first observation.",
];

const DOMAIN_BY_KIND: Record<string, HistoryDomain> = {
  sector: "astronomy",
  galaxy: "astronomy",
  cluster: "astronomy",
  region: "astronomy",
  system: "astronomy",
  star: "astronomy",
  planet: "world",
  moon: "world",
  biome: "ecology",
  species: "ecology",
  geology: "geology",
  rock: "geology",
  mineral: "geology",
  race: "society",
  culture: "society",
  polity: "governance",
  architecture: "society",
  currency: "trade",
  language: "language",
  settlement: "society",
  building: "society",
  industry: "trade",
  universe: "astronomy",
  "intergalactic-space": "astronomy",
  "galactic-cluster": "astronomy",
  filament: "astronomy",
  morphology: "astronomy",
  "spectral-class": "astronomy",
  "planet-type": "world",
  "atmosphere-gas": "chemistry",
  "biome-kind": "ecology",
  "rock-class": "geology",
  "crystal-system": "geology",
  luster: "geology",
  "cluster-type": "astronomy",
  "crust-regime": "geology",
  "tectonic-state": "geology",
  "ecology-status": "ecology",
  government: "governance",
  ethos: "society",
  "body-plan": "biology",
  symmetry: "biology",
  respiration: "biology",
  sense: "biology",
  "vocal-tract": "biology",
  "word-order": "language",
  "plural-strategy": "language",
  "settlement-role": "society",
  "urban-plan": "architecture",
  "building-role": "architecture",
  "building-shape": "architecture",
  "industry-type": "trade",
};

const PROFILES: Record<HistoryDomain, HistoryProfile> = {
  astronomy: {
    archives: ["deep-field chart", "orbital survey ledger", "stellar cartography register"],
    revisions: ["long-baseline astrometry", "repeat transit timing", "cross-catalog spectral review"],
    currentRecords: ["stellar atlases", "galactic catalogues", "navigation indexes"],
    continuities: ["successive chartmakers compared its position against repeat observations"],
    interpretations: ["This linked its measured position to the wider structure of the system."],
  },
  world: {
    archives: ["orbital transit register", "planetfall survey log", "remote-sensing atlas"],
    revisions: ["atmospheric sounding", "surface cartography", "orbital remeasurement"],
    currentRecords: ["planetary atlases", "world registers", "navigation catalogues"],
    continuities: ["orbital measurements were kept beside the first remote maps"],
    interpretations: ["This turned a distant target into a world described through measurable conditions."],
  },
  ecology: {
    archives: ["biosphere census", "field ecology notes", "species catalogue"],
    revisions: ["seasonal transects", "food-web analysis", "comparative habitat surveys"],
    currentRecords: ["ecological inventories", "habitat maps", "biosphere references"],
    continuities: ["field counts were logged by habitat, not merely as a species tally"],
    interpretations: ["This shifted the account from isolated organisms to an interacting community."],
  },
  geology: {
    archives: ["field sample register", "stratigraphic log", "mineral assay book"],
    revisions: ["radiometric analysis", "mineralogical comparison", "subsurface mapping"],
    currentRecords: ["geological atlases", "resource records", "geochemical catalogues"],
    continuities: ["sample layers were catalogued separately from surface appearance"],
    interpretations: ["This shifted the account from surface appearance toward material history."],
  },
  society: {
    archives: ["migration ledger", "community registry", "settlement charter archive"],
    revisions: ["trade-route archives", "census comparisons", "oral histories cross-referenced with shipping records"],
    currentRecords: ["cultural histories", "settlement registers", "regional chronicles"],
    continuities: ["registry entries were compared with route records and community histories"],
    interpretations: ["This tied the local account to the movements and exchanges around it."],
  },
  governance: {
    archives: ["charter archive", "council record", "electoral roll"],
    revisions: ["legislative cross-index", "constitutional review", "election records compared across administrations"],
    currentRecords: ["civic histories", "government registers", "constitutional surveys"],
    continuities: ["changes in authority were tracked through offices and formal procedures"],
    interpretations: ["This made institutional change visible instead of reducing authority to a title."],
  },
  trade: {
    archives: ["cargo ledger", "port exchange register", "commercial index"],
    revisions: ["market surveys", "trade-route records", "currency exchanges compared across ports"],
    currentRecords: ["trade histories", "economic atlases", "interstellar commerce indexes"],
    continuities: ["exchange records were preserved alongside cargo and port data"],
    interpretations: ["This allowed value to be read against actual exchange between communities."],
  },
  language: {
    archives: ["phonetic field notes", "lexical index", "speaker registry"],
    revisions: ["comparative phonology", "dialect surveys", "grammar and loan-word analysis"],
    currentRecords: ["linguistic atlases", "language registries", "comparative lexicons"],
    continuities: ["sound inventories were checked against dialect samples and everyday vocabulary"],
    interpretations: ["This revealed the relationship between spoken variation and shared grammar."],
  },
  classification: {
    archives: ["classification index", "comparative atlas", "scholarly register"],
    revisions: ["later case studies", "cross-disciplinary catalogues", "revised definitions"],
    currentRecords: ["classification references", "concept catalogues", "comparative indexes"],
    continuities: ["examples were recorded alongside the category's working definition"],
    interpretations: ["This tested the category against concrete cases rather than relying on definition alone."],
  },
  chemistry: {
    archives: ["atmospheric spectrometry log", "volatile inventory", "planetary chemistry register"],
    revisions: ["infrared absorption analysis", "isotope ratio measurements", "comparative atmospheric spectroscopy"],
    currentRecords: ["atmospheric composition tables", "planetary chemistry atlases", "volatile-cycle records"],
    continuities: ["measured abundance was kept separate from the proposed source of the gas"],
    interpretations: ["This let later analysts distinguish what was present from what might have produced it."],
  },
  biology: {
    archives: ["comparative physiology notes", "organism survey register", "field anatomy catalogue"],
    revisions: ["functional anatomy studies", "cross-habitat observation", "comparative physiology review"],
    currentRecords: ["physiology references", "organism registries", "comparative biology atlases"],
    continuities: ["observed structures were recorded alongside the conditions in which they functioned"],
    interpretations: ["This placed the trait in the context of an organism's environment and way of life."],
  },
  architecture: {
    archives: ["construction survey ledger", "settlement plan archive", "building-use register"],
    revisions: ["structural inspection", "district plan comparison", "occupancy records cross-referenced with civic maps"],
    currentRecords: ["built-environment atlases", "settlement plans", "architectural inventories"],
    continuities: ["plans were retained with records of how each structure was used"],
    interpretations: ["This connected a building's form to the needs of the community around it."],
  },
};

function lowerInitial(value: string): string {
  return value.length > 0 ? `${value[0].toLowerCase()}${value.slice(1)}` : value;
}

function interpolate(template: string, values: Record<string, string | number>): string {
  return template.replace(/\{(\w+)\}/g, (_match, key: string) => String(values[key] ?? ""));
}

function articleFacts(rows: InfoboxRow[]): InfoboxRow[] {
  return rows.filter((row) => row.label.toLowerCase() !== "universe seed");
}

function historyParagraphs(
  article: Article,
  kind: string,
  seed: number,
  reckoning: Reckoning,
): string[] {
  const domain = DOMAIN_BY_KIND[kind] ?? "classification";
  const profile = PROFILES[domain];
  const facts = articleFacts(article.infobox);
  const primary = facts[0] ?? { label: "catalogue entry", value: article.title };
  const secondary = facts[1] ?? {
    label: "description",
    value: article.sections[0]?.heading ?? "overview",
  };
  const related = [
    ...article.seeAlso,
    ...article.sections.flatMap((section) => section.links),
  ].find((link) => link.title !== article.title)?.title ?? `the wider ${domain} record`;
  const firstYear = 2140 + (hashSeed(seed, 51) % 150);
  const revisionYear = firstYear + 10 + (hashSeed(seed, 52) % 35);
  const currentYear = 2381 + (hashSeed(seed, 53) % 31);
  const archive = pick(profile.archives, seed, 54);
  const revision = pick(profile.revisions, seed, 55);
  const currentRecord = pick(profile.currentRecords, seed, 56);
  const firstFact = `${lowerInitial(primary.label)} as ${primary.value}`;
  const secondFact = `${lowerInitial(secondary.label)} as ${secondary.value}`;
  const factsForProse = {
    title: article.title,
    firstYear: formatReckonedYear(firstYear, reckoning),
    developmentYear: formatReckonedYear(firstYear + 5 + (hashSeed(seed, 63) % 5), reckoning),
    revisionYear: formatReckonedYear(revisionYear, reckoning),
    currentYear: formatReckonedYear(currentYear, reckoning),
    archive,
    revision,
    currentRecord,
    primaryLabel: lowerInitial(primary.label),
    primaryValue: primary.value,
    secondaryValue: secondary.value,
    firstFact,
    secondFact,
    related,
    continuity: pick(profile.continuities, seed, 57),
    interpretation: pick(profile.interpretations, seed, 58),
  };

  return [
    interpolate(pick(ORIGIN_TEMPLATES, seed, 59), factsForProse),
    interpolate(pick(DEVELOPMENT_TEMPLATES, seed, 60), factsForProse),
    interpolate(pick(REVISION_TEMPLATES, seed, 61), factsForProse),
    interpolate(pick(LEGACY_TEMPLATES, seed, 62), factsForProse),
  ];
}

export function withHistoricalContext(
  article: Article,
  kind: string,
  seed: number,
  reckoning: Reckoning,
  reckoningPage: ArticleLink,
): Article {
  const history: ArticleSection = {
    id: "history",
    heading: "History",
    paragraphs: historyParagraphs(article, kind, seed, reckoning),
    links: [reckoningPage],
    figures: [],
  };
  return { ...article, sections: [...article.sections, history] };
}
