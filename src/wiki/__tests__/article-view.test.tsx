import { describe, expect, it } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
import { MemoryRouter } from "react-router-dom";
import { ArticleView } from "../ui/ArticleView";
import { ArticlePage } from "../ui/ArticlePage";
import { Figure } from "../ui/Figure";
import type { Article, FigureSpec } from "../content/types";

const worldMap: FigureSpec = {
  entityPath: "42077/g/0/0/0/sys/0/pl/0",
  kind: "planet-map",
  width: 720,
  height: 405,
  alt: "Surface map for Test World",
  caption: "Surface map of Test World.",
};
const article: Article = {
  title: "Test World",
  subtitle: "From Aetheria, the free encyclopedia",
  lead: ["Test World is a terrestrial planet."],
  infobox: [{ label: "Type", value: "Terrestrial" }],
  sections: [
    { id: "overview", heading: "Overview", paragraphs: ["Overview text."], links: [], figures: [] },
    { id: "atmosphere", heading: "Atmosphere", paragraphs: ["Atmosphere text."], links: [], figures: [] },
    { id: "geology", heading: "Geology", paragraphs: ["Geology text."], links: [], figures: [worldMap] },
  ],
  figures: [worldMap],
  seeAlso: [{ title: "Parent", path: "42077/g/0/0/0/sys/12" }],
  categories: [{ title: "Planets by type", path: "42077/category/g/0/0/0/planets-by-type" }],
  references: ["Aetheria Deep Field Survey (2381)."],
};

describe("ArticleView", () => {
  it("renders article content and navigation", () => {
    const html = renderToStaticMarkup(
      <MemoryRouter>
        <ArticleView article={article} />
      </MemoryRouter>,
    );
    expect(html).toContain("Test World");
    expect(html).toContain("Test World is a terrestrial planet.");
    expect(html).toContain("Atmosphere");
    expect(html).toContain("See also");
    expect(html).toContain("Planets by type");
    expect(html).toContain("Aetheria Deep Field Survey");
    expect(html.match(/<figure class="article-figure"/g)).toHaveLength(1);
    expect(html.match(/class="article-figures"/g)).toHaveLength(1);
    expect(html).toContain('role="group" aria-label="Interactive figure: Surface map for Test World"');
  });

  it("links referenced names inside prose instead of listing them after the section", () => {
    const linkedArticle: Article = {
      ...article,
      lead: ["Zhozh-kou orbits Qa-zhozh every 8.74 days within Tagkaeg-oq."],
      sections: [{
        id: "orbit",
        heading: "Orbit",
        paragraphs: ["Zhozh-kou orbits Qa-zhozh every 8.74 days within Tagkaeg-oq."],
        links: [
          { title: "Qa-zhozh", path: "42077/g/0/0/0/sys/12/star/0" },
          { title: "Tagkaeg-oq", path: "42077/g/0/0/0/sys/12" },
        ],
        figures: [],
      }],
      seeAlso: [],
    };
    const html = renderToStaticMarkup(
      <MemoryRouter>
        <ArticleView article={linkedArticle} />
      </MemoryRouter>,
    );

    expect(html).toContain('href="/wiki/42077/g/0/0/0/sys/12/star/0"');
    expect(html).toContain('href="/wiki/42077/g/0/0/0/sys/12"');
    expect(html).toContain(">Qa-zhozh</a>");
    expect(html).toContain(">Tagkaeg-oq</a>");
    expect(html).not.toContain('class="article-link-list"');
  });

  it("links the reckoning that qualifies a reference year", () => {
    const linkedArticle: Article = {
      ...article,
      seeAlso: [{ title: "Orith Reckoning", path: "42077/g/0/0/0/reck/1" }],
      references: ["Aetheria Deep Field Survey (2173 Orith Reckoning)."],
    };
    const html = renderToStaticMarkup(
      <MemoryRouter>
        <ArticleView article={linkedArticle} />
      </MemoryRouter>,
    );

    expect(html).toContain('href="/wiki/42077/g/0/0/0/reck/1"');
    expect(html).toContain(">Orith Reckoning</a>");
    expect(html).toContain("2173 ");
  });

  it("renders settlement plans as interactive canvases", () => {
    const spec: FigureSpec = {
      entityPath: "42077/g/0/0/0/sys/0/pl/0/set/0",
      kind: "settlement",
      width: 720,
      height: 405,
      alt: "Settlement plan for Shaaz-xiaz",
      caption: "Settlement plan of Shaaz-xiaz.",
    };
    const html = renderToStaticMarkup(
      <MemoryRouter>
        <Figure spec={spec} />
      </MemoryRouter>,
    );
    expect(html).toContain('role="group" aria-label="Interactive figure: Settlement plan for Shaaz-xiaz"');
  });

  it("renders cluster figures as interactive canvases", () => {
    const spec: FigureSpec = {
      entityPath: "42077/g/0/0/0/cluster/0",
      kind: "cluster",
      width: 720,
      height: 405,
      alt: "Star cluster figure for Cluster 1",
      caption: "Star cluster figure of Cluster 1.",
    };
    const html = renderToStaticMarkup(
      <MemoryRouter>
        <Figure spec={spec} />
      </MemoryRouter>,
    );
    expect(html).toContain('role="group" aria-label="Interactive figure: Star cluster figure for Cluster 1"');
  });

  it("renders universe maps through the shared interactive figure controls", () => {
    const spec: FigureSpec = {
      entityPath: "42077/universe",
      kind: "universe",
      width: 960,
      height: 560,
      alt: "Interactive cosmic map of U042077 Universe",
      caption: "Generated galaxies and cosmic web in U042077 Universe.",
    };
    const html = renderToStaticMarkup(
      <MemoryRouter>
        <Figure spec={spec} className="universe-map-figure" />
      </MemoryRouter>,
    );

    expect(html).toContain('class="figure-viewport is-zoomed"');
    expect(html).toContain('aria-label="Interactive figure: Interactive cosmic map of U042077 Universe"');
    expect(html).toContain('aria-label="Zoom out"');
    expect(html).toContain('aria-label="Zoom in"');
    expect(html).toContain("New sectors generate as you move.");
  });

  it("shows an article skeleton while an article is loading", () => {
    const html = renderToStaticMarkup(
      <MemoryRouter>
        <ArticlePage entityPath="42077/g/0/0/0" universeSeed={42077} />
      </MemoryRouter>,
    );
    expect(html).toContain('aria-label="Loading article" aria-busy="true"');
    expect(html).toContain("article-skeleton-figure");
  });
});
