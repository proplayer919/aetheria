import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import type { GazetteerEntry } from "../gazetteer";
import { loadGazetteer } from "../gazetteer";

export function AllPagesPage({ universeSeed }: { universeSeed: number }) {
  const [entries, setEntries] = useState<GazetteerEntry[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(false);
  const [page, setPage] = useState(0);
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    let active = true;
    setLoading(true);
    setError(false);
    void loadGazetteer(universeSeed).then(
      (gazetteer) => {
        if (!active) return;
        setEntries(gazetteer);
        setPage(0);
        setLoading(false);
      },
      () => {
        if (!active) return;
        setError(true);
        setLoading(false);
      },
    );
    return () => {
      active = false;
    };
  }, [attempt, universeSeed]);

  const pageSize = 100;
  const pageCount = Math.ceil(entries.length / pageSize);
  const pageEntries = entries.slice(page * pageSize, (page + 1) * pageSize);
  const sectors = new Map<string, GazetteerEntry[]>();
  for (const entry of pageEntries) {
    const key = `${entry.sx}, ${entry.sy}`;
    const group = sectors.get(key);
    if (group) group.push(entry);
    else sectors.set(key, [entry]);
  }

  return (
    <section className="listing-page all-pages">
      <p className="eyebrow">Directory</p>
      <h1>All pages</h1>
      <p className="page-intro">Galaxy pages indexed for universe seed {universeSeed}.</p>
      {loading && <div className="result-skeleton" aria-label="Loading page directory" />}
      {error && (
        <div className="error-state" role="status">
          <p className="inline-error">The page directory could not be loaded.</p>
          <button className="text-button" type="button" onClick={() => setAttempt((value) => value + 1)}>
            Retry directory
          </button>
        </div>
      )}
      {!loading && !error && entries.length === 0 && <p className="empty-state">No pages are indexed for this universe.</p>}
      {!loading && !error && entries.length > 0 && (
        <div className="directory-pagination" aria-label="Page directory pagination">
          <span>{page * pageSize + 1} to {Math.min((page + 1) * pageSize, entries.length)} of {entries.length} galaxies</span>
          <div>
            <button type="button" className="button-secondary" disabled={page === 0} onClick={() => setPage(page - 1)}>
              Previous
            </button>
            <button
              type="button"
              className="button-secondary"
              disabled={page + 1 >= pageCount}
              onClick={() => setPage(page + 1)}
            >
              Next
            </button>
          </div>
        </div>
      )}
      {!loading && !error && Array.from(sectors, ([coordinates, galaxies]) => (
        <section className="sector-group" key={coordinates}>
          <h2>Sector {coordinates}</h2>
          <ul className="result-list">
            {galaxies.map((galaxy) => (
              <li key={galaxy.path}>
                <Link to={`/wiki/${galaxy.path}`}>{galaxy.name}</Link>
                <span className="result-kind">{galaxy.morphology}</span>
              </li>
            ))}
          </ul>
        </section>
      ))}
    </section>
  );
}
