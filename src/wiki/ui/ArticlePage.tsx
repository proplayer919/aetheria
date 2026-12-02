import { useEffect, useMemo, useState } from "react";
import type { Article } from "../content/types";
import { buildArticle, buildConceptArticle } from "../content";
import { getConcept } from "../concepts";
import { parsePath } from "../ids";
import { resolveEntity } from "../resolve";
import { recordVisited } from "../visited";
import { LanguageTranslator } from "./LanguageTranslator";
import { ReckoningConverter } from "./ReckoningConverter";
import { UniverseMap } from "./UniverseMap";
import { ArticleView } from "./ArticleView";
import { NotFoundPage } from "./NotFoundPage";
import type { ResolvedEntity } from "../resolve";

interface ArticlePageProps {
  entityPath: string;
  universeSeed: number;
}

export function ArticlePage({ entityPath, universeSeed }: ArticlePageProps) {
  const parsedPath = useMemo(() => parsePath(entityPath), [entityPath]);
  const loadKey = `${universeSeed}:${entityPath}`;
  const [loaded, setLoaded] = useState<{
    key: string;
    article: Article | null;
    entity: ResolvedEntity | null;
  } | null>(null);

  useEffect(() => {
    let active = true;
    const timeout = window.setTimeout(() => {
      const currentPath = parsePath(entityPath);
      const entity = currentPath && "universeSeed" in currentPath ? resolveEntity(currentPath) : null;
      const article = entity
        ? buildArticle(entity)
        : currentPath && !("universeSeed" in currentPath)
          ? (() => {
              const concept = getConcept(currentPath);
              return concept ? buildConceptArticle(concept, universeSeed) : null;
            })()
          : null;
      if (active) setLoaded({ key: loadKey, article, entity });
    }, 0);

    return () => {
      active = false;
      window.clearTimeout(timeout);
    };
  }, [entityPath, loadKey, universeSeed]);

  const current = loaded?.key === loadKey ? loaded : null;
  const article = current?.article ?? null;

  useEffect(() => {
    if (!current || !article) return;
    recordVisited({
      title: article.title,
      path: entityPath,
      universeSeed: parsedPath && "universeSeed" in parsedPath ? parsedPath.universeSeed : universeSeed,
      visitedAt: Date.now(),
    });
  }, [article, current, entityPath, parsedPath, universeSeed]);

  if (!current) return <ArticleSkeleton />;
  if (!article) return <NotFoundPage />;
  const languageId = current.entity?.id.kind === "language"
    ? current.entity.id.languageId
    : null;
  const mapContext = current.entity?.id.kind === "universe"
    ? { universeSeed: current.entity.id.universeSeed, sx: 0, sy: 0, scope: "universe" as const }
    : current.entity?.id.kind === "intergalactic-space"
      ? {
          universeSeed: current.entity.id.universeSeed,
          sx: current.entity.id.sx,
          sy: current.entity.id.sy,
          scope: "intergalactic-space" as const,
        }
      : null;
  return (
    <ArticleView article={article}>
      {mapContext && (
        <UniverseMap
          key={`${mapContext.universeSeed}:${mapContext.sx}:${mapContext.sy}`}
          universeSeed={mapContext.universeSeed}
          centerSx={mapContext.sx}
          centerSy={mapContext.sy}
          scope={mapContext.scope}
        />
      )}
      {languageId !== null && current.entity?.galaxy && (
        <LanguageTranslator galaxy={current.entity.galaxy} articleLanguageId={languageId} />
      )}
      {current.entity?.id.kind === "reckoning" && current.entity.galaxy && (
        <ReckoningConverter
          key={`${current.entity.id.universeSeed}:${current.entity.id.sx}:${current.entity.id.sy}:${current.entity.id.index}:${current.entity.id.reckoningId}`}
          galaxy={current.entity.galaxy}
          address={current.entity.id}
          currentReckoningId={current.entity.id.reckoningId}
        />
      )}
    </ArticleView>
  );
}

function ArticleSkeleton() {
  return (
    <article className="article-view article-skeleton" aria-label="Loading article" aria-busy="true">
      <header className="article-heading">
        <div className="article-skeleton-block article-skeleton-eyebrow" aria-hidden="true" />
        <div className="article-skeleton-block article-skeleton-title" aria-hidden="true" />
      </header>
      <div className="article-skeleton-block article-skeleton-infobox" aria-hidden="true" />
      <div className="article-skeleton-lead" aria-hidden="true">
        <div className="article-skeleton-block" />
        <div className="article-skeleton-block" />
        <div className="article-skeleton-block article-skeleton-short" />
      </div>
      <div className="article-skeleton-figure">
        <div className="article-skeleton-block" aria-hidden="true" />
      </div>
      <section className="article-skeleton-section" aria-hidden="true">
        <div className="article-skeleton-block article-skeleton-section-title" />
        <div className="article-skeleton-block" />
        <div className="article-skeleton-block article-skeleton-short" />
      </section>
    </article>
  );
}
