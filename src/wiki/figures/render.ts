import { getSystemCatalog } from "../../galaxy/systemCatalog";
import { renderBiomeScale } from "../../render/scales/biome";
import { renderGalaxyScale } from "../../render/scales/galaxy";
import { renderPlanetScale } from "../../render/scales/planet";
import { renderSettlementScale } from "../../render/scales/settlement";
import { renderSystemScale } from "../../render/scales/system";
import { renderUniverseScale } from "../../render/scales/universe";
import type { Geology, Mineral, SolidPlanet } from "../../types";
import type { FigureSpec } from "../content/types";
import { parsePath } from "../ids";
import { resolveEntity, type ResolvedEntity } from "../resolve";
import { buildFigureStateForSpec, figureDataUrlForSvg, figureSpecsForEntity } from "./specs";

function escapeXml(value: string): string {
  return value.replace(/[&<>"']/g, (character) => {
    switch (character) {
      case "&": return "&amp;";
      case "<": return "&lt;";
      case ">": return "&gt;";
      case '"': return "&quot;";
      default: return "&apos;";
    }
  });
}

function svgDocument(title: string, contents: string): string {
  return `<svg xmlns="http://www.w3.org/2000/svg" width="640" height="360" viewBox="0 0 640 360"><rect width="640" height="360" fill="#181818"/><text x="32" y="36" font-family="Poppins, sans-serif" font-size="18" font-weight="600" fill="#ffffff">${escapeXml(title)}</text>${contents}</svg>`;
}

function geologySvg(geology: Geology): string {
  const rocks = geology.rocks.length > 0 ? geology.rocks : [{ name: "Unclassified strata", class: "Unknown" }];
  const bandHeight = 250 / rocks.length;
  const contents = rocks.map((rock, index) => {
    const y = 62 + index * bandHeight;
    const shade = 55 + index * Math.floor(125 / Math.max(1, rocks.length));
    return `<rect x="36" y="${y}" width="568" height="${bandHeight}" fill="rgb(${shade}, ${shade + 12}, ${shade + 22})" stroke="#313131"/><text x="52" y="${y + bandHeight / 2 + 5}" font-family="Poppins, sans-serif" font-size="14" fill="#ffffff">${escapeXml(rock.name)} — ${escapeXml(rock.class)}</text>`;
  }).join("");
  return svgDocument("Geological strata", contents);
}

function mineralSvg(mineral: Mineral): string {
  const formula = escapeXml(mineral.formula);
  const value = escapeXml(`${mineral.mohsHardness} Mohs`);
  const color = /^#[0-9a-f]{6}$/i.test(mineral.color) ? mineral.color : "#64748b";
  const contents = `<polygon points="320,76 414,132 414,238 320,294 226,238 226,132" fill="${color}" fill-opacity="0.35" stroke="${color}" stroke-width="8"/><path d="M320 76v218M226 132l188 106M414 132 226 238" fill="none" stroke="#313131" stroke-width="3"/><text x="320" y="326" text-anchor="middle" font-family="Poppins, sans-serif" font-size="18" fill="#ffffff">${formula} · ${value}</text>`;
  return svgDocument(mineral.vernacularName, contents);
}

function solidPlanet(entity: ResolvedEntity): SolidPlanet | null {
  const { id } = entity;
  if (!entity.galaxy || !("systemId" in id) || !("planetId" in id)) return null;
  const system = getSystemCatalog(entity.galaxy).resolveSystem(id.systemId);
  const planet = system?.planets.find((candidate) => candidate.id === id.planetId);
  return planet && !planet.isBelt ? planet : null;
}

function speciesSvg(entity: ResolvedEntity): string {
  const planet = solidPlanet(entity);
  const names = planet
    ? [
        ...planet.ecology.producers.map((species) => species.name),
        ...planet.ecology.prey.map((species) => species.name),
        ...planet.ecology.predators.map((species) => species.name),
      ]
    : [entity.title];
  const groups = [
    { label: "Producers", names: names.slice(0, 2), color: "#1f1f1f" },
    { label: "Prey", names: names.slice(2, 4), color: "#272727" },
    { label: "Predators", names: names.slice(4, 6), color: "#1f1f1f" },
  ];
  const contents = groups.map((group, index) => {
    const y = 66 + index * 88;
    const labels = group.names.length > 0 ? group.names.join(", ") : "No recorded species";
    return `<rect x="42" y="${y}" width="556" height="64" rx="8" fill="${group.color}" stroke="#313131"/><text x="58" y="${y + 24}" font-family="Poppins, sans-serif" font-size="14" font-weight="600" fill="#ffffff">${group.label}</text><text x="188" y="${y + 24}" font-family="Poppins, sans-serif" font-size="14" fill="#ffffff">${escapeXml(labels)}</text>${index < 2 ? `<path d="M320 ${y + 65}v18m-6-6 6 6 6-6" fill="none" stroke="#9b9b9b" stroke-width="2"/>` : ""}`;
  }).join("");
  return svgDocument("Trophic levels", contents);
}

function languageSvg(language: { consonants: string[]; vowels: string[]; wordOrder: string }): string {
  const consonants = escapeXml(language.consonants.join(" · "));
  const vowels = escapeXml(language.vowels.join(" · "));
  const wordOrder = escapeXml(language.wordOrder);
  const contents = `<rect x="36" y="66" width="568" height="88" rx="8" fill="#1f1f1f" stroke="#313131"/><text x="54" y="94" font-family="Poppins, sans-serif" font-size="14" font-weight="600" fill="#ffffff">Consonants</text><text x="54" y="128" font-family="Poppins, sans-serif" font-size="14" fill="#ffffff">${consonants}</text><rect x="36" y="170" width="568" height="72" rx="8" fill="#272727" stroke="#313131"/><text x="54" y="198" font-family="Poppins, sans-serif" font-size="14" font-weight="600" fill="#ffffff">Vowels</text><text x="54" y="224" font-family="Poppins, sans-serif" font-size="14" fill="#ffffff">${vowels}</text><rect x="36" y="258" width="568" height="58" rx="8" fill="#1f1f1f" stroke="#313131"/><text x="54" y="294" font-family="Poppins, sans-serif" font-size="14" font-weight="600" fill="#ffffff">Word order</text><text x="568" y="294" text-anchor="end" font-family="Poppins, sans-serif" font-size="18" font-weight="600" fill="#ffffff">${wordOrder}</text>`;
  return svgDocument("Phoneme inventory", contents);
}

function renderSvgFigure(spec: FigureSpec, entity: ResolvedEntity): string | null {
  switch (spec.kind) {
    case "geology":
      return "rocks" in entity.payload ? geologySvg(entity.payload) : null;
    case "mineral":
      return "formula" in entity.payload ? mineralSvg(entity.payload) : null;
    case "species":
      return speciesSvg(entity);
    case "language":
      return "consonants" in entity.payload ? languageSvg(entity.payload) : null;
    default:
      return null;
  }
}

function renderCanvasFigure(spec: FigureSpec, entity: ResolvedEntity): string | null {
  if (typeof document === "undefined") return null;
  const canvas = document.createElement("canvas");
  canvas.width = spec.width * 2;
  canvas.height = spec.height * 2;
  const context = canvas.getContext("2d");
  if (!context) return null;

  const state = buildFigureStateForSpec(entity, spec);
  if (!state) return null;
  context.scale(2, 2);

  if (!drawFigure(context, spec, state)) return null;
  return canvas.toDataURL("image/png");
}

export function drawFigure(
  context: CanvasRenderingContext2D,
  spec: FigureSpec,
  state: NonNullable<ReturnType<typeof buildFigureStateForSpec>>,
): boolean {
  switch (spec.kind) {
    case "universe":
      renderUniverseScale(context, spec.width, spec.height, state);
      return true;
    case "galaxy":
      renderGalaxyScale(context, spec.width, spec.height, state);
      return true;
    case "cluster":
      renderGalaxyScale(context, spec.width, spec.height, state, true);
      return true;
    case "system":
      renderSystemScale(context, spec.width, spec.height, state);
      return true;
    case "planet-map":
    case "planet-globe":
      renderPlanetScale(context, spec.width, spec.height, state);
      return true;
    case "biome":
      renderBiomeScale(context, spec.width, spec.height, state);
      return true;
    case "settlement":
      renderSettlementScale(context, spec.width, spec.height, state);
      return true;
    default:
      return false;
  }
}

export function renderFigure(spec: FigureSpec): string | null {
  const id = parsePath(spec.entityPath);
  if (!id || !("universeSeed" in id)) return null;
  const entity = resolveEntity(id);
  if (!entity) return null;
  const matchingSpec = figureSpecsForEntity(entity).some(
    (candidate) =>
      candidate.kind === spec.kind &&
      candidate.width === spec.width &&
      candidate.height === spec.height,
  );
  if (!matchingSpec) return null;
  const svg = renderSvgFigure(spec, entity);
  if (svg) return figureDataUrlForSvg(svg);
  return renderCanvasFigure(spec, entity);
}
