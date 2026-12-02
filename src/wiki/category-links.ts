import type { WikiEntityId } from "./ids";
import type { ArticleLink } from "./content/types";
import type { ResolvedEntity } from "./resolve";

interface CategoryLinkDefinition {
  id: string;
  title: string;
}

const CATEGORIES: Partial<Record<WikiEntityId["kind"], CategoryLinkDefinition[]>> = {
  galaxy: [
    { id: "galaxies-by-morphology", title: "Galaxies by morphology" },
    { id: "galaxies-by-age", title: "Galaxies by age" },
    { id: "galaxies-by-star-count", title: "Galaxies by star count" },
  ],
  cluster: [{ id: "clusters-by-type", title: "Clusters by type" }],
  region: [
    { id: "regions-by-system-count", title: "Regions by system count" },
    { id: "systems-by-region", title: "Systems by region" },
  ],
  system: [{ id: "systems-by-region", title: "Systems by region" }],
  planet: [{ id: "planets-by-type", title: "Planets by type" }],
  race: [{ id: "races-by-body-plan", title: "Races by body plan" }],
  culture: [{ id: "cultures-by-government", title: "Cultures by government" }],
  language: [{ id: "languages-by-word-order", title: "Languages by word order" }],
  mineral: [{ id: "minerals-by-crystal-system", title: "Minerals by crystal system" }],
  species: [{ id: "species-by-trophic-level", title: "Species by trophic level" }],
  settlement: [{ id: "settlements-by-role", title: "Settlements by role" }],
  industry: [{ id: "industries-by-type", title: "Industries by type" }],
};

export function categoriesForEntity(entity: ResolvedEntity): ArticleLink[] {
  const { id: entityId } = entity;
  if (entityId.kind === "sector") return [];
  const categories = [...(CATEGORIES[entityId.kind] ?? [])];
  if (
    entityId.kind === "planet" &&
    "hasBiosphere" in entity.payload &&
    entity.payload.hasBiosphere
  ) {
    categories.push({ id: "planets-with-biospheres", title: "Planets with biospheres" });
  }
  const categoryPrefix =
    entityId.kind === "galaxy"
      ? `${entityId.universeSeed}/category/gazetteer`
      : "sx" in entityId && "sy" in entityId && "index" in entityId
        ? `${entityId.universeSeed}/category/g/${entityId.sx}/${entityId.sy}/${entityId.index}`
        : null;
  if (!categoryPrefix) return [];
  return categories.slice(0, 4).map(({ id, title }) => ({
    title,
    path: `${categoryPrefix}/${id}`,
  }));
}
