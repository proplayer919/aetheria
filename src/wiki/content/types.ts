export interface FigureSpec {
  entityPath: string;
  kind:
    | "universe"
    | "galaxy"
    | "cluster"
    | "system"
    | "planet-map"
    | "planet-globe"
    | "biome"
    | "settlement"
    | "geology"
    | "mineral"
    | "species"
    | "language"
    | "compact-object"
    | "nebula"
    | "small-body";
  width: number;
  height: number;
  alt: string;
  caption: string;
}

export interface ArticleLink {
  title: string;
  path: string;
}

export interface InfoboxRow {
  label: string;
  value: string;
  link?: ArticleLink;
}

export interface ArticleSection {
  id: string;
  heading: string;
  paragraphs: string[];
  links: ArticleLink[];
  figures: FigureSpec[];
}

export interface Article {
  title: string;
  subtitle: string;
  lead: string[];
  infobox: InfoboxRow[];
  sections: ArticleSection[];
  figures: FigureSpec[];
  seeAlso: ArticleLink[];
  categories: ArticleLink[];
  references: string[];
}

export interface Prose {
  pick<T>(values: readonly T[], salt: number): T;
  fill(template: string, facts: Record<string, string | number>, salt: number): string;
}
