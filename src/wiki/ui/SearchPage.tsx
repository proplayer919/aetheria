import { useEffect, useMemo, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { loadGazetteer } from "../gazetteer";
import { search } from "../search";
import { readVisited } from "../visited";

export function SearchPage({ universeSeed }: { universeSeed: number }) {
  const [searchParams] = useSearchParams();
  const query = searchParams.get("q") ?? "";
  const [entries, setEntries] = useState<Awaited<ReturnType<typeof loadGazetteer>>>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    if (!query.trim()) {
      setEntries([]);
      setLoading(false);
      setError(null);
      return;
    }

    let active = true;
    setLoading(true);
    setError(null);
    void loadGazetteer(universeSeed).then(
      (gazetteer) => {
        if (!active) return;
        setEntries(gazetteer);
        setLoading(false);
      },
      () => {
        if (!active) return;
        setError("Search could not load the universe index. Try again.");
        setLoading(false);
      },
    );
    return () => {
      active = false;
    };
  }, [attempt, query, universeSeed]);

  const results = useMemo(() => {
    const gParam = searchParams.get("g");
    let scope: Parameters<typeof search>[4];
    if (gParam) {
      const parts = gParam.split(",").map(Number);
      if (parts.length === 3 && parts.every(Number.isSafeInteger)) {
        scope = { kind: "galaxy", universeSeed, sx: parts[0], sy: parts[1], index: parts[2] };
      }
    }
    return search(query, universeSeed, entries, readVisited(), scope);
  }, [entries, query, searchParams, universeSeed]);

  return (
    <section className="listing-page">
      <p className="eyebrow">Search</p>
      <h1>Search Aetheria</h1>
      {query ? <p className="page-intro">Results for “{query}”</p> : (
        <p className="page-intro">Search by name, seed, coordinates, or a canonical page path.</p>
      )}
      {loading && <div className="result-skeleton" aria-label="Loading search results" />}
      {error && (
        <div className="error-state" role="status">
          <p className="inline-error">{error}</p>
          <button className="text-button" type="button" onClick={() => setAttempt((value) => value + 1)}>
            Retry search
          </button>
        </div>
      )}
      {!loading && !error && query && results.length === 0 && (
        <p className="empty-state">No matching pages. Try a galaxy name, coordinates, or a page path.</p>
      )}
      {!loading && results.length > 0 && (
        <ul className="result-list">
          {results.map((result) => (
            <li key={result.path}>
              <Link to={`/wiki/${result.path}`}>{result.title}</Link>
              <span className="result-kind">{result.kind}</span>
              <p>{result.description}</p>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
