import { Link, useParams } from "react-router-dom";
import type { GalaxyId } from "../ids";
import { parsePath } from "../ids";
import { listCategory } from "../categories";
import { NotFoundPage } from "./NotFoundPage";

function categoryFromPath(universeSeed: number, path: string) {
  const segments = path.split("/");
  if (segments[0] === "gazetteer" && segments.length === 2) {
    return listCategory(universeSeed, "gazetteer", segments[1]);
  }
  if (segments[0] !== "g" || segments.length !== 5) return null;

  const galaxy = parsePath(`${universeSeed}/${segments.slice(0, 4).join("/")}`);
  if (!galaxy || galaxy.kind !== "galaxy") return null;
  const scope: GalaxyId = {
    universeSeed,
    sx: galaxy.sx,
    sy: galaxy.sy,
    index: galaxy.index,
  };
  return listCategory(universeSeed, scope, segments[4]);
}

export function CategoryPage() {
  const { universeSeed: seedParam, "*": categoryPath = "" } = useParams();
  const universeSeed = Number(seedParam);
  if (!Number.isSafeInteger(universeSeed) || universeSeed < 1 || universeSeed > 999999999) {
    return <NotFoundPage message="This category has an invalid universe seed." />;
  }
  const category = categoryFromPath(universeSeed, categoryPath);
  if (!category) return <NotFoundPage message="This category does not exist in this universe." />;

  return (
    <section className="listing-page">
      <p className="eyebrow">Category</p>
      <h1>{category.title}</h1>
      <p className="page-intro">
        {category.description}{" "}
        <span className="muted">
          (showing {category.entries.length}
          {category.totalEstimate !== null ? ` of ~${category.totalEstimate.toLocaleString()}` : ""})
        </span>
      </p>
      {category.entries.length === 0 ? (
        <p className="empty-state">No pages are listed in this category.</p>
      ) : (
        <ul className="result-list">
          {category.entries.map((entry) => (
            <li key={entry.path}><Link to={`/wiki/${entry.path}`}>{entry.title}</Link></li>
          ))}
        </ul>
      )}
    </section>
  );
}
