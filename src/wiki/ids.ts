import type { SpeciesKind } from "../types";

export interface GalaxyId {
  universeSeed: number;
  sx: number;
  sy: number;
  index: number;
}

export type WikiEntityId =
  | { kind: "universe"; universeSeed: number }
  | {
      kind: "intergalactic-space";
      universeSeed: number;
      sx: number;
      sy: number;
    }
  | {
      kind: "galactic-cluster";
      universeSeed: number;
      sx: number;
      sy: number;
    }
  | {
      kind: "filament";
      universeSeed: number;
      sx: number;
      sy: number;
      axis: "east" | "north";
    }
  | { kind: "sector"; universeSeed: number; sx: number; sy: number }
  | { kind: "galaxy"; universeSeed: number; sx: number; sy: number; index: number }
  | {
      kind: "cluster";
      universeSeed: number;
      sx: number;
      sy: number;
      index: number;
      clusterId: number;
    }
  | {
      kind: "region";
      universeSeed: number;
      sx: number;
      sy: number;
      index: number;
      slug: string;
    }
  | {
      kind: "system";
      universeSeed: number;
      sx: number;
      sy: number;
      index: number;
      systemId: number;
    }
  | {
      kind: "star";
      universeSeed: number;
      sx: number;
      sy: number;
      index: number;
      systemId: number;
      starId: number;
    }
  | {
      kind: "planet";
      universeSeed: number;
      sx: number;
      sy: number;
      index: number;
      systemId: number;
      planetId: number;
    }
  | {
      kind: "moon";
      universeSeed: number;
      sx: number;
      sy: number;
      index: number;
      systemId: number;
      planetId: number;
      moonId: number;
    }
  | {
      kind: "biome";
      universeSeed: number;
      sx: number;
      sy: number;
      index: number;
      systemId: number;
      planetId: number;
      biomeId: number;
    }
  | {
      kind: "settlement";
      universeSeed: number;
      sx: number;
      sy: number;
      index: number;
      systemId: number;
      planetId: number;
      settlementId: number;
    }
  | {
      kind: "building";
      universeSeed: number;
      sx: number;
      sy: number;
      index: number;
      systemId: number;
      planetId: number;
      settlementId: number;
      buildingId: number;
    }
  | {
      kind: "geology";
      universeSeed: number;
      sx: number;
      sy: number;
      index: number;
      systemId: number;
      planetId: number;
    }
  | {
      kind: "rock";
      universeSeed: number;
      sx: number;
      sy: number;
      index: number;
      systemId: number;
      planetId: number;
      moonId?: number;
      rockId: number;
    }
  | {
      kind: "mineral";
      universeSeed: number;
      sx: number;
      sy: number;
      index: number;
      systemId: number;
      planetId: number;
      moonId?: number;
      mineralId: number;
    }
  | {
      kind: "species";
      universeSeed: number;
      sx: number;
      sy: number;
      index: number;
      systemId: number;
      planetId: number;
      speciesKind: SpeciesKind;
      speciesId: number;
    }
  | {
      kind: "race";
      universeSeed: number;
      sx: number;
      sy: number;
      index: number;
      raceId: number;
    }
  | {
      kind: "culture";
      universeSeed: number;
      sx: number;
      sy: number;
      index: number;
      cultureId: number;
    }
  | {
      kind: "polity";
      universeSeed: number;
      sx: number;
      sy: number;
      index: number;
      cultureId: number;
    }
  | {
      kind: "architecture";
      universeSeed: number;
      sx: number;
      sy: number;
      index: number;
      cultureId: number;
    }
  | {
      kind: "currency";
      universeSeed: number;
      sx: number;
      sy: number;
      index: number;
      currencyId: number;
    }
  | {
      kind: "reckoning";
      universeSeed: number;
      sx: number;
      sy: number;
      index: number;
      reckoningId: number;
    }
  | {
      kind: "language";
      universeSeed: number;
      sx: number;
      sy: number;
      index: number;
      languageId: number;
    }
  | {
      kind: "industry";
      universeSeed: number;
      sx: number;
      sy: number;
      index: number;
      slug: string;
    };

export type ConceptKind =
  | "morphology"
  | "spectral-class"
  | "planet-type"
  | "atmosphere-gas"
  | "biome-kind"
  | "rock-class"
  | "crystal-system"
  | "luster"
  | "cluster-type"
  | "crust-regime"
  | "tectonic-state"
  | "ecology-status"
  | "government"
  | "ethos"
  | "body-plan"
  | "symmetry"
  | "respiration"
  | "sense"
  | "vocal-tract"
  | "word-order"
  | "plural-strategy"
  | "settlement-role"
  | "urban-plan"
  | "building-role"
  | "building-shape"
  | "industry-type";

export interface ConceptId {
  kind: ConceptKind;
  slug: string;
}

const CONCEPT_KINDS = new Set<ConceptKind>([
  "morphology",
  "spectral-class",
  "planet-type",
  "atmosphere-gas",
  "biome-kind",
  "rock-class",
  "crystal-system",
  "luster",
  "cluster-type",
  "crust-regime",
  "tectonic-state",
  "ecology-status",
  "government",
  "ethos",
  "body-plan",
  "symmetry",
  "respiration",
  "sense",
  "vocal-tract",
  "word-order",
  "plural-strategy",
  "settlement-role",
  "urban-plan",
  "building-role",
  "building-shape",
  "industry-type",
]);

const SPECIES_KINDS = new Set<SpeciesKind>(["producer", "prey", "predator"]);

export function slugify(value: string): string {
  return value
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
}

function parseIntSegment(value: string): number | null {
  if (!/^-?\d+$/.test(value)) return null;
  const n = Number(value);
  if (!Number.isInteger(n)) return null;
  return n;
}

function parseSeed(value: string): number | null {
  if (!/^[1-9]\d*$/.test(value)) return null;
  const n = Number(value);
  if (!Number.isInteger(n) || n < 1 || n > 999999999) return null;
  return n;
}

function parseNonNegInt(value: string): number | null {
  const n = parseIntSegment(value);
  if (n === null || n < 0) return null;
  return n;
}

function isSlug(value: string): boolean {
  return value.length > 0;
}

export function encodePath(id: WikiEntityId | ConceptId): string {
  switch (id.kind) {
    case "universe":
      return `${id.universeSeed}/universe`;
    case "intergalactic-space":
      return `${id.universeSeed}/intergalactic/${id.sx}/${id.sy}`;
    case "galactic-cluster":
      return `${id.universeSeed}/gcluster/${id.sx}/${id.sy}`;
    case "filament":
      return `${id.universeSeed}/filament/${id.sx}/${id.sy}/${id.axis}`;
    case "sector":
      return `${id.universeSeed}/sector/${id.sx}/${id.sy}`;
    case "galaxy":
      return `${id.universeSeed}/g/${id.sx}/${id.sy}/${id.index}`;
    case "cluster":
      return `${id.universeSeed}/g/${id.sx}/${id.sy}/${id.index}/cluster/${id.clusterId}`;
    case "region":
      return `${id.universeSeed}/g/${id.sx}/${id.sy}/${id.index}/region/${id.slug}`;
    case "system":
      return `${id.universeSeed}/g/${id.sx}/${id.sy}/${id.index}/sys/${id.systemId}`;
    case "star":
      return `${id.universeSeed}/g/${id.sx}/${id.sy}/${id.index}/sys/${id.systemId}/star/${id.starId}`;
    case "planet":
      return `${id.universeSeed}/g/${id.sx}/${id.sy}/${id.index}/sys/${id.systemId}/pl/${id.planetId}`;
    case "moon":
      return `${id.universeSeed}/g/${id.sx}/${id.sy}/${id.index}/sys/${id.systemId}/pl/${id.planetId}/moon/${id.moonId}`;
    case "biome":
      return `${id.universeSeed}/g/${id.sx}/${id.sy}/${id.index}/sys/${id.systemId}/pl/${id.planetId}/biome/${id.biomeId}`;
    case "settlement":
      return `${id.universeSeed}/g/${id.sx}/${id.sy}/${id.index}/sys/${id.systemId}/pl/${id.planetId}/set/${id.settlementId}`;
    case "building":
      return `${id.universeSeed}/g/${id.sx}/${id.sy}/${id.index}/sys/${id.systemId}/pl/${id.planetId}/set/${id.settlementId}/bld/${id.buildingId}`;
    case "geology":
      return `${id.universeSeed}/g/${id.sx}/${id.sy}/${id.index}/sys/${id.systemId}/pl/${id.planetId}/geo`;
    case "rock":
      return `${id.universeSeed}/g/${id.sx}/${id.sy}/${id.index}/sys/${id.systemId}/pl/${id.planetId}${id.moonId === undefined ? "" : `/moon/${id.moonId}`}/geo/rock/${id.rockId}`;
    case "mineral":
      return `${id.universeSeed}/g/${id.sx}/${id.sy}/${id.index}/sys/${id.systemId}/pl/${id.planetId}${id.moonId === undefined ? "" : `/moon/${id.moonId}`}/geo/min/${id.mineralId}`;
    case "species":
      return `${id.universeSeed}/g/${id.sx}/${id.sy}/${id.index}/sys/${id.systemId}/pl/${id.planetId}/sp/${id.speciesKind}/${id.speciesId}`;
    case "race":
      return `${id.universeSeed}/g/${id.sx}/${id.sy}/${id.index}/race/${id.raceId}`;
    case "culture":
      return `${id.universeSeed}/g/${id.sx}/${id.sy}/${id.index}/culture/${id.cultureId}`;
    case "polity":
      return `${id.universeSeed}/g/${id.sx}/${id.sy}/${id.index}/gov/${id.cultureId}`;
    case "architecture":
      return `${id.universeSeed}/g/${id.sx}/${id.sy}/${id.index}/arch/${id.cultureId}`;
    case "currency":
      return `${id.universeSeed}/g/${id.sx}/${id.sy}/${id.index}/cur/${id.currencyId}`;
    case "reckoning":
      return `${id.universeSeed}/g/${id.sx}/${id.sy}/${id.index}/reck/${id.reckoningId}`;
    case "language":
      return `${id.universeSeed}/g/${id.sx}/${id.sy}/${id.index}/lang/${id.languageId}`;
    case "industry":
      return `${id.universeSeed}/g/${id.sx}/${id.sy}/${id.index}/industry/${id.slug}`;
    default: {
      const concept = id as ConceptId;
      return `concept/${concept.kind}/${concept.slug}`;
    }
  }
}

export function parsePath(path: string): WikiEntityId | ConceptId | null {
  if (path.length === 0 || path.startsWith("/")) return null;
  const parts = path.split("/");
  if (parts.some((p) => p.length === 0)) return null;

  if (parts[0] === "concept") {
    if (parts.length !== 3) return null;
    const kind = parts[1] as ConceptKind;
    const slug = parts[2];
    if (!CONCEPT_KINDS.has(kind) || !isSlug(slug)) return null;
    return { kind, slug };
  }

  const universeSeed = parseSeed(parts[0]);
  if (universeSeed === null) return null;

  if (parts.length === 2 && parts[1] === "universe") {
    return { kind: "universe", universeSeed };
  }

  if (
    (parts.length === 4 && (parts[1] === "intergalactic" || parts[1] === "gcluster")) ||
    (parts.length === 5 && parts[1] === "filament")
  ) {
    const sx = parseIntSegment(parts[2]);
    const sy = parseIntSegment(parts[3]);
    if (sx === null || sy === null) return null;
    if (parts[1] === "intergalactic") {
      return { kind: "intergalactic-space", universeSeed, sx, sy };
    }
    if (parts[1] === "gcluster") {
      return { kind: "galactic-cluster", universeSeed, sx, sy };
    }
    const axis = parts[4];
    if (axis !== "east" && axis !== "north") return null;
    return { kind: "filament", universeSeed, sx, sy, axis };
  }

  if (parts.length === 4 && parts[1] === "sector") {
    const sx = parseIntSegment(parts[2]);
    const sy = parseIntSegment(parts[3]);
    if (sx === null || sy === null) return null;
    return { kind: "sector", universeSeed, sx, sy };
  }

  if (parts.length >= 5 && parts[1] === "g") {
    const sx = parseIntSegment(parts[2]);
    const sy = parseIntSegment(parts[3]);
    const index = parseNonNegInt(parts[4]);
    if (sx === null || sy === null || index === null) return null;

    if (parts.length === 5) {
      return { kind: "galaxy", universeSeed, sx, sy, index };
    }

    if (parts.length === 7 && parts[5] === "cluster") {
      const clusterId = parseNonNegInt(parts[6]);
      if (clusterId === null) return null;
      return { kind: "cluster", universeSeed, sx, sy, index, clusterId };
    }

    if (parts.length === 7 && parts[5] === "region") {
      const slug = parts[6];
      if (!isSlug(slug)) return null;
      return { kind: "region", universeSeed, sx, sy, index, slug };
    }

    if (parts.length === 7 && parts[5] === "race") {
      const raceId = parseNonNegInt(parts[6]);
      if (raceId === null) return null;
      return { kind: "race", universeSeed, sx, sy, index, raceId };
    }

    if (parts.length === 7 && parts[5] === "culture") {
      const cultureId = parseNonNegInt(parts[6]);
      if (cultureId === null) return null;
      return { kind: "culture", universeSeed, sx, sy, index, cultureId };
    }

    if (parts.length === 7 && (parts[5] === "gov" || parts[5] === "arch")) {
      const cultureId = parseNonNegInt(parts[6]);
      if (cultureId === null) return null;
      return {
        kind: parts[5] === "gov" ? "polity" : "architecture",
        universeSeed,
        sx,
        sy,
        index,
        cultureId,
      };
    }

    if (parts.length === 7 && parts[5] === "cur") {
      const currencyId = parseNonNegInt(parts[6]);
      if (currencyId === null) return null;
      return { kind: "currency", universeSeed, sx, sy, index, currencyId };
    }

    if (parts.length === 7 && parts[5] === "reck") {
      const reckoningId = parseNonNegInt(parts[6]);
      if (reckoningId === null) return null;
      return { kind: "reckoning", universeSeed, sx, sy, index, reckoningId };
    }

    if (parts.length === 7 && parts[5] === "lang") {
      const languageId = parseNonNegInt(parts[6]);
      if (languageId === null) return null;
      return { kind: "language", universeSeed, sx, sy, index, languageId };
    }

    if (parts.length === 7 && parts[5] === "industry") {
      const slug = parts[6];
      if (!isSlug(slug)) return null;
      return { kind: "industry", universeSeed, sx, sy, index, slug };
    }

    if (parts.length >= 7 && parts[5] === "sys") {
      const systemId = parseNonNegInt(parts[6]);
      if (systemId === null) return null;

      if (parts.length === 7) {
        return { kind: "system", universeSeed, sx, sy, index, systemId };
      }

      if (parts.length === 9 && parts[7] === "star") {
        const starId = parseNonNegInt(parts[8]);
        if (starId === null) return null;
        return { kind: "star", universeSeed, sx, sy, index, systemId, starId };
      }

      if (parts.length >= 9 && parts[7] === "pl") {
        const planetId = parseNonNegInt(parts[8]);
        if (planetId === null) return null;

        if (parts.length === 9) {
          return { kind: "planet", universeSeed, sx, sy, index, systemId, planetId };
        }

        if (parts.length === 14 && parts[9] === "moon" && parts[11] === "geo") {
          const moonId = parseNonNegInt(parts[10]);
          const resourceId = parseNonNegInt(parts[13]);
          if (moonId === null || resourceId === null) return null;
          if (parts[12] === "rock") {
            return { kind: "rock", universeSeed, sx, sy, index, systemId, planetId, moonId, rockId: resourceId };
          }
          if (parts[12] === "min") {
            return { kind: "mineral", universeSeed, sx, sy, index, systemId, planetId, moonId, mineralId: resourceId };
          }
          return null;
        }

        if (parts.length === 11 && parts[9] === "moon") {
          const moonId = parseNonNegInt(parts[10]);
          if (moonId === null) return null;
          return { kind: "moon", universeSeed, sx, sy, index, systemId, planetId, moonId };
        }

        if (parts.length === 11 && parts[9] === "biome") {
          const biomeId = parseNonNegInt(parts[10]);
          if (biomeId === null) return null;
          return { kind: "biome", universeSeed, sx, sy, index, systemId, planetId, biomeId };
        }

        if (parts.length === 11 && parts[9] === "set") {
          const settlementId = parseNonNegInt(parts[10]);
          if (settlementId === null) return null;
          return {
            kind: "settlement",
            universeSeed,
            sx,
            sy,
            index,
            systemId,
            planetId,
            settlementId,
          };
        }

        if (parts.length === 13 && parts[9] === "set" && parts[11] === "bld") {
          const settlementId = parseNonNegInt(parts[10]);
          const buildingId = parseNonNegInt(parts[12]);
          if (settlementId === null || buildingId === null) return null;
          return {
            kind: "building",
            universeSeed,
            sx,
            sy,
            index,
            systemId,
            planetId,
            settlementId,
            buildingId,
          };
        }

        if (parts.length === 10 && parts[9] === "geo") {
          return { kind: "geology", universeSeed, sx, sy, index, systemId, planetId };
        }

        if (parts.length === 12 && parts[9] === "geo" && parts[10] === "rock") {
          const rockId = parseNonNegInt(parts[11]);
          if (rockId === null) return null;
          return { kind: "rock", universeSeed, sx, sy, index, systemId, planetId, rockId };
        }

        if (parts.length === 12 && parts[9] === "geo" && parts[10] === "min") {
          const mineralId = parseNonNegInt(parts[11]);
          if (mineralId === null) return null;
          return {
            kind: "mineral",
            universeSeed,
            sx,
            sy,
            index,
            systemId,
            planetId,
            mineralId,
          };
        }

        if (parts.length === 12 && parts[9] === "sp") {
          const speciesKind = parts[10] as SpeciesKind;
          const speciesId = parseNonNegInt(parts[11]);
          if (!SPECIES_KINDS.has(speciesKind) || speciesId === null) return null;
          return {
            kind: "species",
            universeSeed,
            sx,
            sy,
            index,
            systemId,
            planetId,
            speciesKind,
            speciesId,
          };
        }
      }
    }
  }

  return null;
}
