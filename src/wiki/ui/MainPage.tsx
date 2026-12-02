import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { getUniverseSector } from "../../universe/sectors";
import { buildArticle } from "../content";
import { encodePath } from "../ids";
import { figureSpecsForEntity } from "../figures/specs";
import { resolveEntity } from "../resolve";
import type { FigureSpec } from "../content/types";
import { Figure } from "./Figure";

export interface FeaturedSummary {
  title: string;
  path: string;
  lead: string;
  figure: FigureSpec | null;
}

interface MainPageProps {
  universeSeed: number;
  loadFeatured?: (seed: number) => Promise<FeaturedSummary>;
  initialFeatured?: FeaturedSummary;
}

async function loadDefaultFeatured(seed: number): Promise<FeaturedSummary> {
  const meta = getUniverseSector(0, 0, seed).galaxies[0];
  if (!meta) throw new Error("No galaxy is available in the home sector");
  const resolved = resolveEntity({
    kind: "galaxy",
    universeSeed: seed,
    sx: meta.sectorX,
    sy: meta.sectorY,
    index: meta.indexInSector,
  });
  if (!resolved) throw new Error("The featured galaxy could not be resolved");
  const article = buildArticle(resolved);
  return {
    title: article.title,
    path: encodePath(resolved.id),
    lead: article.lead[0] ?? "",
    figure: figureSpecsForEntity(resolved)[0] ?? null,
  };
}

const featuredTopics = [
  { title: "Planet types", path: "concept/planet-type/terrestrial" },
  { title: "Galaxy forms", path: "concept/morphology/spiral" },
  { title: "Stars", path: "concept/spectral-class/g" },
  { title: "Biomes", path: "concept/biome-kind/deep-ocean" },
];

export function MainPage({ universeSeed, loadFeatured = loadDefaultFeatured, initialFeatured }: MainPageProps) {
  const [featured, setFeatured] = useState<FeaturedSummary | null>(initialFeatured ?? null);
  const [loadError, setLoadError] = useState<string | null>(null);

  useEffect(() => {
    if (initialFeatured) {
      setFeatured(initialFeatured);
      setLoadError(null);
      return;
    }

    let active = true;
    setFeatured(null);
    setLoadError(null);
    void loadFeatured(universeSeed).then(
      (summary) => {
        if (active) setFeatured(summary);
      },
      () => {
        if (active) setLoadError("The featured article could not be loaded. Try another seed in Settings.");
      },
    );
    return () => {
      active = false;
    };
  }, [initialFeatured, loadFeatured, universeSeed]);

  return (
    <div className="main-page">
      <section className="welcome-block">
        <p className="eyebrow">Seed {universeSeed}</p>
        <h1>A universe worth getting lost in.</h1>
        <p className="welcome-copy">
          Browse a generated cosmos, from its galaxies and worlds to the cultures that call them home.
        </p>
        <Link className="text-link settings-link" to="/settings">Change universe settings <span aria-hidden="true">↗</span></Link>
      </section>

      <section className="featured-section" aria-labelledby="featured-heading">
        <div className="section-heading">
          <p className="eyebrow" id="featured-heading">Featured article</p>
          <span className="feature-seed">Universe {universeSeed}</span>
        </div>
        {featured ? (
          <article className="featured-article">
            <div className="featured-copy">
              <h2><Link to={`/wiki/${featured.path}`}>{featured.title}</Link></h2>
              <p>{featured.lead}</p>
              <Link className="text-link" to={`/wiki/${featured.path}`}>Read article <span aria-hidden="true">↗</span></Link>
            </div>
            {featured.figure && <Figure className="featured-figure" spec={featured.figure} />}
          </article>
        ) : loadError ? (
          <p className="inline-error" role="status">{loadError}</p>
        ) : (
          <div className="featured-skeleton" aria-label="Loading featured article" />
        )}
      </section>

      <div className="home-columns">
        <section className="home-section">
          <p className="eyebrow">Did you know</p>
          <ul className="fact-list">
            <li>Every article belongs to a universe with a distinct seed.</li>
            <li>The same seed always resolves to the same generated worlds.</li>
            <li>Changing the seed opens a different universe.</li>
          </ul>
        </section>
        <section className="home-section">
          <p className="eyebrow">Explore by topic</p>
          <div className="topic-links">
            {featuredTopics.map((topic) => (
              <Link key={topic.title} to={`/wiki/${topic.path}`}>
                <span>{topic.title}</span><span aria-hidden="true">↗</span>
              </Link>
            ))}
          </div>
        </section>
      </div>

      <section className="home-search">
        <p className="eyebrow">Find something specific</p>
        <p>Search by name, seed, coordinates, or a canonical page path.</p>
        <Link className="text-link" to="/search">Open search <span aria-hidden="true">↗</span></Link>
      </section>
    </div>
  );
}
