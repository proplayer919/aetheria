import type { ResolvedEntity } from "../resolve";
import {
  buildClusterArticle,
  buildFilamentArticle,
  buildGalacticClusterArticle,
  buildGalaxyArticle,
  buildIntergalacticSpaceArticle,
  buildRegionArticle,
  buildSectorArticle,
  buildStarArticle,
  buildSystemArticle,
  buildUniverseArticle,
} from "./cosmic";
import { buildConceptArticle } from "./concepts";
import {
  buildBiomeArticle,
  buildGeologyArticle,
  buildMineralArticle,
  buildMoonArticle,
  buildPlanetArticle,
  buildRockArticle,
} from "./worlds";
import {
  buildBuildingArticle,
  buildArchitectureArticle,
  buildCultureArticle,
  buildCurrencyArticle,
  buildIndustryArticle,
  buildLanguageArticle,
  buildPolityArticle,
  buildRaceArticle,
  buildReckoningArticle,
  buildSettlementArticle,
  buildSpeciesArticle,
} from "./civilizations";
import type { Article } from "./types";

export { buildConceptArticle };

function noBuilder(entity: ResolvedEntity): never {
  throw new Error(`No article builder for ${entity.id.kind}`);
}

export function buildArticle(entity: ResolvedEntity): Article {
  switch (entity.id.kind) {
    case "universe":
      return buildUniverseArticle(entity);
    case "intergalactic-space":
      return buildIntergalacticSpaceArticle(entity);
    case "galactic-cluster":
      return buildGalacticClusterArticle(entity);
    case "filament":
      return buildFilamentArticle(entity);
    case "sector":
      return buildSectorArticle(entity);
    case "galaxy":
      return buildGalaxyArticle(entity);
    case "cluster":
      return buildClusterArticle(entity);
    case "region":
      return buildRegionArticle(entity);
    case "system":
      return buildSystemArticle(entity);
    case "star":
      return buildStarArticle(entity);
    case "planet":
      return buildPlanetArticle(entity);
    case "moon":
      return buildMoonArticle(entity);
    case "biome":
      return buildBiomeArticle(entity);
    case "geology":
      return buildGeologyArticle(entity);
    case "rock":
      return buildRockArticle(entity);
    case "mineral":
      return buildMineralArticle(entity);
    case "species":
      return buildSpeciesArticle(entity);
    case "race":
      return buildRaceArticle(entity);
    case "culture":
      return buildCultureArticle(entity);
    case "polity":
      return buildPolityArticle(entity);
    case "architecture":
      return buildArchitectureArticle(entity);
    case "currency":
      return buildCurrencyArticle(entity);
    case "reckoning":
      return buildReckoningArticle(entity);
    case "language":
      return buildLanguageArticle(entity);
    case "settlement":
      return buildSettlementArticle(entity);
    case "building":
      return buildBuildingArticle(entity);
    case "industry":
      return buildIndustryArticle(entity);
    default:
      return noBuilder(entity);
  }
}
