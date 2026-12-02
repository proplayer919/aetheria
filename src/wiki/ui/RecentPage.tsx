import { Link } from "react-router-dom";
import { readVisited } from "../visited";

export function RecentPage() {
  const pages = readVisited();
  return (
    <section className="listing-page">
      <p className="eyebrow">History</p>
      <h1>Recent pages</h1>
      {pages.length === 0 ? (
        <p className="empty-state">Pages you visit will appear here.</p>
      ) : (
        <ul className="result-list">
          {pages.map((page) => (
            <li key={page.path}>
              <Link to={`/wiki/${page.path}`}>{page.title}</Link>
              <span className="result-kind">Seed {page.universeSeed}</span>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
