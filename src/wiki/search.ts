import { getConcept } from "./concepts";
import { encodePath, parsePath } from "./ids";
import { resolveEntity } from "./resolve";
import type { GazetteerEntry } from "./gazetteer";
import type { VisitedEntry } from "./visited";

export interface SearchResult {
  title: string;
  path: string;
  kind: string;
  description: string;
}

export function parseCoordinateQuery(query: string): { sx: number; sy: number } | null {
  const match = /^(?:sector\s+)?(-?\d+)\s*,\s*(-?\d+)$/i.exec(query.trim());
  if (!match) return null;
  const sx = Number(match[1]);
  const sy = Number(match[2]);
  if (!Number.isSafeInteger(sx) || !Number.isSafeInteger(sy)) return null;
  return { sx, sy };
}

function canonicalPathQuery(query: string): string {
  return query.trim().replace(/^\/wiki\//i, "").replace(/^\/+/, "");
}

function resultFromGazetteer(entry: GazetteerEntry): SearchResult {
  return {
    title: entry.name,
    path: entry.path,
    kind: "galaxy",
    description: entry.morphology,
  };
}

function resultFromVisited(entry: VisitedEntry): SearchResult {
  const parsed = parsePath(entry.path);
  return {
    title: entry.title,
    path: entry.path,
    kind: parsed?.kind ?? "visited",
    description: "Recently visited wiki page",
  };
}

export function search(
  query: string,
  universeSeed: number,
  gazetteer: GazetteerEntry[],
  visited: VisitedEntry[],
): SearchResult[] {
  const normalized = query.trim();
  if (!normalized) return [];

  const lowerQuery = normalized.toLocaleLowerCase();
  const results: SearchResult[] = [];
  const seen = new Set<string>();
  const add = (result: SearchResult): void => {
    if (seen.has(result.path) || results.length >= 40) return;
    seen.add(result.path);
    results.push(result);
  };

  const pathQuery = canonicalPathQuery(normalized);
  const parsed = parsePath(pathQuery);
  if (parsed && encodePath(parsed) === pathQuery) {
    const knownGalaxy = gazetteer.find((entry) => entry.path === pathQuery);
    const knownVisited = visited.find((entry) => entry.path === pathQuery);
    if (knownGalaxy) {
      add(resultFromGazetteer(knownGalaxy));
    } else if (knownVisited) {
      add(resultFromVisited(knownVisited));
    } else if ("universeSeed" in parsed) {
      const entity = resolveEntity(parsed);
      if (entity) {
        add({
          title: entity.title,
          path: pathQuery,
          kind: entity.id.kind,
          description: `Open the ${entity.id.kind} page.`,
        });
      }
    } else {
      const concept = getConcept(parsed);
      if (concept) {
        add({
          title: concept.title,
          path: pathQuery,
          kind: "concept",
          description: concept.description,
        });
      }
    }
  }

  const coordinates = parseCoordinateQuery(normalized);
  if (coordinates) {
    add({
      title: `Sector ${coordinates.sx}, ${coordinates.sy}`,
      path: `${universeSeed}/sector/${coordinates.sx}/${coordinates.sy}`,
      kind: "sector",
      description: "Universe sector coordinates",
    });
    for (const entry of gazetteer) {
      if (entry.sx === coordinates.sx && entry.sy === coordinates.sy) {
        add(resultFromGazetteer(entry));
      }
    }
  }

  if (/^\d+$/.test(normalized)) {
    for (const entry of gazetteer) {
      if (String(entry.seed) === normalized) add(resultFromGazetteer(entry));
    }
  }

  for (const entry of gazetteer) {
    if (entry.name.toLocaleLowerCase().includes(lowerQuery)) add(resultFromGazetteer(entry));
  }

  for (const entry of visited) {
    if (entry.title.toLocaleLowerCase().includes(lowerQuery)) add(resultFromVisited(entry));
  }

  return results;
}
