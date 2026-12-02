import type { ReactNode } from "react";
import { Link } from "react-router-dom";
import type { Article, ArticleLink, FigureSpec } from "../content/types";
import { CategoryLinks } from "./CategoryLinks";
import { Figure } from "./Figure";
import { Infobox } from "./Infobox";

interface ArticleViewProps {
  article: Article;
  onFigure?: (spec: FigureSpec) => string | null;
  children?: ReactNode;
}

function ArticleLinks({ links }: { links: Article["seeAlso"] }) {
  if (links.length === 0) return null;
  return (
    <ul className="article-link-list">
      {links.map((link) => (
        <li key={link.path}><Link to={`/wiki/${link.path}`}>{link.title}</Link></li>
      ))}
    </ul>
  );
}

function escapeRegExp(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

function InlineLinkedText({ text, links }: { text: string; links: ArticleLink[] }) {
  const linksByTitle = new Map<string, ArticleLink>();
  const normalizedText = text.toLowerCase();
  for (const link of links) {
    const key = link.title.toLowerCase();
    if (key && normalizedText.includes(key) && !linksByTitle.has(key)) linksByTitle.set(key, link);
  }
  const titles = [...linksByTitle.keys()].sort((left, right) => right.length - left.length);
  if (titles.length === 0) return text;

  const pattern = new RegExp(
    `(^|[^\\p{L}\\p{N}])(${titles.map(escapeRegExp).join("|")})(?=$|[^\\p{L}\\p{N}])`,
    "giu",
  );
  const parts: ReactNode[] = [];
  let cursor = 0;
  for (const match of text.matchAll(pattern)) {
    const matchIndex = match.index ?? 0;
    const title = match[2];
    const titleStart = matchIndex + match[1].length;
    const link = linksByTitle.get(title.toLowerCase());
    if (!link) continue;

    if (titleStart > cursor) parts.push(text.slice(cursor, titleStart));
    parts.push(<Link key={`${link.path}:${titleStart}`} to={`/wiki/${link.path}`}>{title}</Link>);
    cursor = titleStart + title.length;
  }
  if (cursor === 0) return text;
  if (cursor < text.length) parts.push(text.slice(cursor));
  return <>{parts}</>;
}

export function ArticleView({ article, onFigure, children }: ArticleViewProps) {
  const renderedFigures = new Set<string>();
  const inlineLinks = [
    ...article.infobox.flatMap((row) => row.link ? [row.link] : []),
    ...article.sections.flatMap((section) => section.links),
    ...article.seeAlso,
  ];
  const renderFigures = (specs: FigureSpec[]) => {
    const unique = specs.filter((spec) => {
      const key = `${spec.entityPath}:${spec.kind}`;
      if (renderedFigures.has(key)) return false;
      renderedFigures.add(key);
      return true;
    });
    if (unique.length === 0) return null;
    return (
      <div className="article-figures">
        {unique.map((spec) => {
          const key = `${spec.entityPath}:${spec.kind}`;
          return <Figure key={key} spec={spec} render={onFigure} />;
        })}
      </div>
    );
  };

  return (
    <article className="article-view">
      <header className="article-heading">
        <p className="eyebrow">{article.subtitle}</p>
        <h1>{article.title}</h1>
      </header>

      <Infobox rows={article.infobox} />

      <div className="article-lead">
        {article.lead.map((paragraph, index) => (
          <p key={`${index}-${paragraph}`}>
            <InlineLinkedText text={paragraph} links={inlineLinks} />
          </p>
        ))}
      </div>

      {renderFigures(article.figures)}

      {article.sections.length >= 3 && (
        <nav className="article-toc" aria-label="Contents">
          <p>Contents</p>
          <ol>
            {article.sections.map((section) => (
              <li key={section.id}><a href={`#${section.id}`}>{section.heading}</a></li>
            ))}
          </ol>
        </nav>
      )}

      <div className="article-sections">
        {article.sections.map((section) => (
          <section id={section.id} key={section.id}>
            <h2>{section.heading}</h2>
            {section.paragraphs.map((paragraph, index) => (
              <p key={`${index}-${paragraph}`}>
                <InlineLinkedText text={paragraph} links={[...section.links, ...inlineLinks]} />
              </p>
            ))}
            {renderFigures(section.figures)}
          </section>
        ))}
      </div>

      {children}

      {article.seeAlso.length > 0 && (
        <section className="article-supporting">
          <h2>See also</h2>
          <ArticleLinks links={article.seeAlso} />
        </section>
      )}

      <CategoryLinks categories={article.categories} />

      {article.references.length > 0 && (
        <section className="article-references">
          <h2>References</h2>
          <ol>
            {article.references.map((reference, index) => (
              <li key={`${index}-${reference}`}>
                <InlineLinkedText text={reference} links={inlineLinks} />
              </li>
            ))}
          </ol>
        </section>
      )}
    </article>
  );
}
