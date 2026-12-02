import { Figure } from "./Figure";
import { universeName } from "../../universe/identity";

interface UniverseMapProps {
  universeSeed: number;
  centerSx?: number;
  centerSy?: number;
  scope?: "universe" | "intergalactic-space";
}

export function UniverseMap({
  universeSeed,
  centerSx = 0,
  centerSy = 0,
  scope = "universe",
}: UniverseMapProps) {
  const entityPath = scope === "intergalactic-space"
    ? `${universeSeed}/intergalactic/${centerSx}/${centerSy}`
    : `${universeSeed}/universe`;
  const scopeLabel = scope === "universe"
    ? universeName(universeSeed)
    : `intergalactic space near ${centerSx}, ${centerSy}`;

  return (
    <section className="universe-map" aria-labelledby="universe-map-heading">
      <header className="universe-map-header">
        <div>
          <h2 id="universe-map-heading">Interactive universe map</h2>
          <p>Hover over a galaxy, cluster, or filament for a preview. Pan to generate more sectors.</p>
        </div>
      </header>
      <Figure
        className="universe-map-figure"
        spec={{
          entityPath,
          kind: "universe",
          width: 960,
          height: 560,
          alt: `Interactive cosmic map of ${scopeLabel}`,
          caption: `Generated galaxies and cosmic web in ${scopeLabel}.`,
        }}
      />
    </section>
  );
}
