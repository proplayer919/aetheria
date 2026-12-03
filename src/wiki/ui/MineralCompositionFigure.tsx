import { useId, useMemo } from "react";
import {
  forceCenter,
  forceCollide,
  forceLink,
  forceManyBody,
  forceSimulation,
  forceX,
  forceY,
  type SimulationLinkDatum,
  type SimulationNodeDatum,
} from "d3-force";
import type { Mineral } from "../../types";
import { randFloat } from "../../lib/prng";
import { createMineralAtomModel, type MineralAtom } from "../mineralComposition";
import type { FigureSpec } from "../content/types";
import { parsePath } from "../ids";
import { resolveEntity } from "../resolve";

interface MineralCompositionFigureProps {
  spec: FigureSpec;
  className: string;
}

const DIAGRAM_WIDTH = 720;
const DIAGRAM_HEIGHT = 420;
const ATOM_RADIUS = 16;

interface AtomNode extends SimulationNodeDatum {
  element: string;
  color: string;
  index: number;
}

type AtomLink = SimulationLinkDatum<AtomNode>;

interface AtomDiagram {
  nodes: Array<{ element: string; color: string; x: number; y: number }>;
  links: Array<[number, number]>;
}

function layoutAtoms(atoms: MineralAtom[]): AtomDiagram {
  const nodes: AtomNode[] = atoms.map((atom, index) => ({
    element: atom.element,
    color: atom.color,
    index,
  }));
  const links: Array<[number, number]> = [];
  for (let index = 1; index < nodes.length; index++) links.push([index - 1, index]);

  const simulationLinks: AtomLink[] = links.map(([source, target]) => ({ source, target }));
  let randomIndex = 0;
  forceSimulation(nodes)
    .randomSource(() => randFloat(1, randomIndex++))
    .force("links", forceLink<AtomNode, AtomLink>(simulationLinks)
      .id((node) => node.index)
      .distance(48)
      .strength(0.38))
    .force("charge", forceManyBody<AtomNode>().strength(-260))
    .force("center", forceCenter(460, 254))
    .force("collision", forceCollide<AtomNode>(ATOM_RADIUS * 2.4))
    .force("x", forceX<AtomNode>(460).strength(0.045))
    .force("y", forceY<AtomNode>(254).strength(0.045))
    .stop()
    .tick(180);

  const minX = Math.min(...nodes.map((node) => node.x ?? 0));
  const maxX = Math.max(...nodes.map((node) => node.x ?? 0));
  const minY = Math.min(...nodes.map((node) => node.y ?? 0));
  const maxY = Math.max(...nodes.map((node) => node.y ?? 0));
  const scale = Math.min(
    1,
    420 / Math.max(1, maxX - minX + ATOM_RADIUS * 2),
    310 / Math.max(1, maxY - minY + ATOM_RADIUS * 2),
  );
  const centerX = (minX + maxX) / 2;
  const centerY = (minY + maxY) / 2;

  return {
    nodes: nodes.map((node) => ({
      element: node.element,
      color: node.color,
      x: 460 + ((node.x ?? centerX) - centerX) * scale,
      y: 254 + ((node.y ?? centerY) - centerY) * scale,
    })),
    links,
  };
}

function mineralForFigure(spec: FigureSpec): Mineral | null {
  const id = parsePath(spec.entityPath);
  if (!id || !("universeSeed" in id) || id.kind !== "mineral") return null;
  const entity = resolveEntity(id);
  return entity && "formula" in entity.payload ? entity.payload : null;
}

export function MineralCompositionFigure({ spec, className }: MineralCompositionFigureProps) {
  const titleId = useId();
  const mineral = mineralForFigure(spec);
  const result = useMemo(() => {
    if (!mineral) return { model: null, issue: "This mineral's composition could not be loaded." };
    try {
      const model = createMineralAtomModel(mineral.formula, mineral.crystalSystem);
      return {
        model,
        diagram: layoutAtoms(model.atoms),
        issue: null,
      };
    } catch (error) {
      return {
        model: null,
        issue: error instanceof Error ? error.message : "The mineral formula could not be parsed.",
      };
    }
  }, [mineral?.formula, mineral?.crystalSystem]);

  if (!mineral) return null;

  const rows = result.model?.composition ?? [];
  const atomCount = result.model?.atoms.length ?? 0;

  return (
    <figure className={`${className} mineral-composition-figure`}>
      {result.model && result.diagram ? (
        <div className="mineral-composition-stage">
          <svg
            className="mineral-composition-diagram"
            viewBox={`0 0 ${DIAGRAM_WIDTH} ${DIAGRAM_HEIGHT}`}
            role="img"
            aria-labelledby={titleId}
          >
            <title id={titleId}>
              {mineral.speciesName} formula unit, {mineral.formula}, containing {atomCount} atoms
            </title>
            <text className="mineral-composition-title" x="24" y="30">
              {mineral.speciesName}
            </text>
            <text className="mineral-composition-subtitle" x="24" y="58">
              {mineral.formula} · {mineral.crystalSystem}
            </text>
            <text className="mineral-composition-key" x="24" y="88">
              Formula-unit atom diagram
            </text>
            {rows.map((item, index) => (
              <g key={item.element}>
                <text
                  className="mineral-composition-element"
                  x="24"
                  y={132 + index * 26}
                  fill={item.color}
                >
                  {item.element}
                </text>
                <text className="mineral-composition-count" x="76" y={132 + index * 26}>
                  × {item.count}
                </text>
              </g>
            ))}
            {result.diagram.links.map(([source, target]) => {
              const from = result.diagram.nodes[source];
              const to = result.diagram.nodes[target];
              return (
                <line
                  className="mineral-composition-connection"
                  key={`${source}-${target}`}
                  x1={from.x}
                  y1={from.y}
                  x2={to.x}
                  y2={to.y}
                />
              );
            })}
            {result.diagram.nodes.map((atom, index) => (
              <g key={`${atom.element}-${index}`}>
                <circle
                  className="mineral-composition-atom"
                  cx={atom.x}
                  cy={atom.y}
                  r={ATOM_RADIUS}
                  fill="var(--surface-raised)"
                  stroke={atom.color}
                />
                <text
                  className="mineral-composition-atom-label"
                  x={atom.x}
                  y={atom.y + 5}
                  fill={atom.color}
                >
                  {atom.element}
                </text>
              </g>
            ))}
          </svg>
          {result.model.variableSites.map((site) => (
            <p className="mineral-composition-note" key={site.join("/")}>
              Variable site; the diagram uses {site[0]} as the endmember (also {site.slice(1).join(", ")} are possible).
            </p>
          ))}
          <p className="mineral-composition-note">
            Connections and spacing are illustrative; the catalogue does not contain refined mineral bond geometry.
          </p>
        </div>
      ) : (
        <p className="mineral-composition-error" role="status">{result.issue}</p>
      )}
      <figcaption>
        {spec.caption} Atom groups are schematic; spacing does not indicate bonds or refined crystal coordinates.
      </figcaption>
    </figure>
  );
}
