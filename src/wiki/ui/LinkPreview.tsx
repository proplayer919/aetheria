import { getSystemCatalog } from "../../galaxy/systemCatalog";
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
  type FocusEvent,
  type PointerEvent,
  type ReactNode,
} from "react";
import { buildArticle } from "../content";
import { getConcept } from "../concepts";
import { parsePath, type GalaxyId } from "../ids";
import { listCategory } from "../categories";
import { resolveEntity, type ResolvedEntity } from "../resolve";
import type { Article } from "../content/types";
import { useLocation } from "react-router-dom";
import {
  estimateBuildingPopulations,
  estimateGalaxyPopulation,
  estimatePlanetPopulation,
  estimateSettlementPopulation,
  estimateSystemPopulation,
} from "../../planet/population";

interface PreviewContent {
  title: string;
  type: string;
  excerpt: string;
  facts: string[];
}

interface PreviewPosition {
  left: number;
  top: number;
  above: boolean;
}

interface PreviewRequest {
  path: string;
  title: string;
  position: PreviewPosition;
  content: PreviewContent;
}

interface LinkPreviewContextValue {
  show: (path: string, title: string, x: number, y: number) => void;
  hide: () => void;
}

const LinkPreviewContext = createContext<LinkPreviewContextValue>({
  show: () => {},
  hide: () => {},
});

const previewCache = new Map<string, PreviewContent>();

function articlePreview(article: Article, type: string, population?: string): PreviewContent {
  return {
    title: article.title,
    type,
    excerpt: article.lead[0] ?? article.sections[0]?.paragraphs[0] ?? "Open this page for more details.",
    facts: [
      ...article.infobox.slice(0, 2).map((row) => `${row.label}: ${row.value}`),
      ...(population ? [population] : []),
    ],
  };
}

function populationFact(entity: ResolvedEntity): string | null {
  const { id, galaxy } = entity;
  if (id.kind === "galaxy") {
    return galaxy
      ? `Population estimate: ~${estimateGalaxyPopulation(galaxy).toLocaleString("en-US")} residents`
      : null;
  }
  if (!galaxy || !("systemId" in id)) return null;

  const system = getSystemCatalog(galaxy).resolveSystem(id.systemId);
  if (!system) return null;
  if (id.kind === "system") {
    return `Population estimate: ~${estimateSystemPopulation(system).toLocaleString("en-US")} residents`;
  }

  if (!("planetId" in id)) return null;
  const planet = system.planets.find((candidate) => candidate.id === id.planetId);
  if (!planet) return null;
  if (id.kind === "planet") {
    return `Population estimate: ~${estimatePlanetPopulation(planet).toLocaleString("en-US")} residents`;
  }
  if (id.kind !== "settlement" && id.kind !== "building") return null;
  if (planet.isBelt) return null;

  const settlement = planet.cartography.settlements.find(
    (candidate) => candidate.id === id.settlementId,
  );
  if (!settlement) return null;
  if (id.kind === "settlement") {
    return `Population estimate: ~${estimateSettlementPopulation([settlement]).toLocaleString("en-US")} residents`;
  }

  const building = settlement.buildings.find((candidate) => candidate.id === id.buildingId);
  if (!building) return null;
  const estimate = estimateBuildingPopulations(settlement).get(building.id) ?? 0;
  return `Estimated occupants: ~${estimate.toLocaleString("en-US")} residents`;
}

function categoryPreview(path: string): PreviewContent | null {
  const parts = path.split("/");
  const universeSeed = Number(parts[0]);
  if (!Number.isSafeInteger(universeSeed) || parts[1] !== "category") return null;

  let category = null;
  if (parts.length === 4 && parts[2] === "gazetteer") {
    category = listCategory(universeSeed, "gazetteer", parts[3]);
  } else if (parts.length === 7 && parts[2] === "g") {
    const galaxyId = parsePath(`${universeSeed}/g/${parts[3]}/${parts[4]}/${parts[5]}`);
    if (galaxyId?.kind === "galaxy") {
      const scope: GalaxyId = {
        universeSeed,
        sx: galaxyId.sx,
        sy: galaxyId.sy,
        index: galaxyId.index,
      };
      category = listCategory(universeSeed, scope, parts[6]);
    }
  }
  if (!category) return null;

  return {
    title: category.title,
    type: "Category",
    excerpt: category.description,
    facts: [`${category.entries.length} listed pages`],
  };
}

function createPreview(path: string, title: string, universeSeed: number): PreviewContent {
  const cacheKey = `${universeSeed}:${path}`;
  const cached = previewCache.get(cacheKey);
  if (cached) return cached;

  let content = categoryPreview(path);
  if (!content) {
    const id = parsePath(path);
    if (id && "universeSeed" in id) {
      const entity = resolveEntity(id);
      if (entity) content = articlePreview(buildArticle(entity), id.kind, populationFact(entity) ?? undefined);
    } else if (id) {
      const concept = getConcept(id);
      if (concept) {
        content = {
          title: concept.title,
          type: "Concept",
          excerpt: concept.description,
          facts: [],
        };
      }
    }
  }

  const preview = content ?? {
    title,
    type: "Aetheria page",
    excerpt: "Open this page to explore its generated details.",
    facts: [],
  };
  if (previewCache.size >= 100) {
    const oldestKey = previewCache.keys().next().value;
    if (oldestKey !== undefined) previewCache.delete(oldestKey);
  }
  previewCache.set(cacheKey, preview);
  return preview;
}

function wikiAnchor(target: EventTarget | null): HTMLAnchorElement | null {
  if (!(target instanceof Element)) return null;
  const anchor = target.closest("a");
  return anchor instanceof HTMLAnchorElement && anchor.pathname.startsWith("/wiki/")
    ? anchor
    : null;
}

function positionPreview(x: number, y: number): PreviewPosition {
  const width = Math.min(320, window.innerWidth - 24);
  const left = Math.max(12, Math.min(x + 12, window.innerWidth - width - 12));
  const above = y > window.innerHeight * 0.68;
  return {
    left,
    top: above ? y - 8 : y + 8,
    above,
  };
}

export function useLinkPreview(): LinkPreviewContextValue {
  return useContext(LinkPreviewContext);
}

export function LinkPreviewProvider({
  children,
  universeSeed,
}: {
  children: ReactNode;
  universeSeed: number;
}) {
  const [preview, setPreview] = useState<PreviewRequest | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const pendingPath = useRef<string | null>(null);
  const location = useLocation();

  const hide = useCallback(() => {
    if (timer.current) clearTimeout(timer.current);
    timer.current = null;
    pendingPath.current = null;
    setPreview(null);
  }, []);

  const show = useCallback((path: string, title: string, x: number, y: number) => {
    if (pendingPath.current === path) return;
    if (timer.current) clearTimeout(timer.current);
    pendingPath.current = path;
    const position = positionPreview(x, y);
    timer.current = setTimeout(() => {
      setPreview({
        path,
        title,
        position,
        content: createPreview(path, title, universeSeed),
      });
    }, 350);
  }, [universeSeed]);

  useEffect(() => {
    hide();
  }, [hide, location.key]);

  useEffect(() => () => {
    if (timer.current) clearTimeout(timer.current);
  }, []);

  function showAnchor(anchor: HTMLAnchorElement) {
    const path = anchor.pathname.slice("/wiki/".length);
    const rect = anchor.getBoundingClientRect();
    show(path, anchor.textContent?.trim() || path, rect.left, rect.bottom);
  }

  function handlePointerOver(event: PointerEvent<HTMLDivElement>) {
    if (event.pointerType !== "mouse") return;
    const anchor = wikiAnchor(event.target);
      if (anchor?.closest(".article-toc")) {
        hide();
        return;
      }
    if (!anchor || anchor.contains(event.relatedTarget as Node | null)) return;
    showAnchor(anchor);
  }

  function handlePointerOut(event: PointerEvent<HTMLDivElement>) {
    const anchor = wikiAnchor(event.target);
    if (!anchor || anchor.contains(event.relatedTarget as Node | null)) return;
    hide();
  }

  function handleFocus(event: FocusEvent<HTMLDivElement>) {
    const anchor = wikiAnchor(event.target);
    if (!anchor || anchor.closest(".article-toc")) {
      hide();
      return;
    }
    showAnchor(anchor);
  }

  function handleBlur(event: FocusEvent<HTMLDivElement>) {
    const anchor = wikiAnchor(event.target);
    if (!anchor || anchor.contains(event.relatedTarget as Node | null)) return;
    hide();
  }

  return (
    <LinkPreviewContext.Provider value={{ show, hide }}>
      <div
        className="wiki-link-preview-scope"
        onPointerOver={handlePointerOver}
        onPointerOut={handlePointerOut}
        onFocusCapture={handleFocus}
        onBlurCapture={handleBlur}
      >
        {children}
        {preview && (
          <aside
            id="wiki-link-preview"
            className={`wiki-link-preview${preview.position.above ? " is-above" : ""}`}
            style={{ left: preview.position.left, top: preview.position.top }}
            role="tooltip"
            aria-live="polite"
          >
            <p className="wiki-link-preview-type">{preview.content.type}</p>
            <h2>{preview.content.title}</h2>
            <p className="wiki-link-preview-excerpt">{preview.content.excerpt}</p>
            {preview.content.facts.length > 0 && (
              <p className="wiki-link-preview-facts">{preview.content.facts.join(" · ")}</p>
            )}
          </aside>
        )}
      </div>
    </LinkPreviewContext.Provider>
  );
}
