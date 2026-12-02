import { Link } from "react-router-dom";

export function NotFoundPage({ message = "No article exists with this title." }: { message?: string }) {
  return (
    <section className="listing-page">
      <p className="eyebrow">Page not found</p>
      <h1>This page is not here</h1>
      <p className="page-intro">{message}</p>
      <Link className="text-link" to="/">Return to the main page</Link>
    </section>
  );
}
