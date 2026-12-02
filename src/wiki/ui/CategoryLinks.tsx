import { Link } from "react-router-dom";
import type { ArticleLink } from "../content/types";

export function CategoryLinks({ categories }: { categories: ArticleLink[] }) {
  if (categories.length === 0) return null;

  return (
    <section className="article-categories" aria-labelledby="categories-heading">
      <h2 id="categories-heading">Categories</h2>
      <ul>
        {categories.map((category) => (
          <li key={category.path}>
            <Link to={`/wiki/${category.path}`}>{category.title}</Link>
          </li>
        ))}
      </ul>
    </section>
  );
}
