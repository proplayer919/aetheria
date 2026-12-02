import { useEffect, useState } from "react";
import { Navigate, Link } from "react-router-dom";
import { parsePath } from "../ids";
import { resolveEntity } from "../resolve";
import { pickRandomArticlePath, pickRandomUniverseGalaxyPath, randomArticleGroups } from "../random";

export function RandomPage({ universeSeed }: { universeSeed: number }) {
  const [target, setTarget] = useState<string | null>(null);
  const [error, setError] = useState(false);

  useEffect(() => {
    let active = true;
    const galaxyPath = pickRandomUniverseGalaxyPath(universeSeed);
    const id = parsePath(galaxyPath);
    const entity = id && "universeSeed" in id ? resolveEntity(id) : null;
    const path = entity ? pickRandomArticlePath(randomArticleGroups(entity)) : null;
    if (active && path) setTarget(`/wiki/${path}`);
    else if (active) setError(true);
    return () => {
      active = false;
    };
  }, [universeSeed]);

  if (target) return <Navigate to={target} replace />;
  if (error) {
    return (
      <section className="listing-page">
        <p className="eyebrow">Random article</p>
        <h1>No article found</h1>
        <p className="page-intro">The universe index could not provide an article.</p>
        <Link className="text-link" to="/">Return to the main page</Link>
      </section>
    );
  }
  return <div className="result-skeleton" aria-label="Finding a random article" />;
}
