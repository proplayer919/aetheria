import type { ExplorerSnapshot } from "../engine/ExplorerEngine";
import type { Scale } from "../types";

interface HeaderProps {
  snapshot: ExplorerSnapshot;
  seedInput: string;
  onSeedInput: (value: string) => void;
  onApplySeed: () => void;
  onRandomSeed: () => void;
  onJumpScale: (scale: Scale) => void;
}

export function Header({ snapshot, seedInput, onSeedInput, onApplySeed, onRandomSeed, onJumpScale }: HeaderProps) {
  const gal = snapshot.galaxy;
  const sys = gal?.systems[snapshot.selectedSystemId];
  const planet = sys?.planets[snapshot.selectedPlanetId];
  const solid = planet && !planet.isBelt ? planet : null;
  const biome = solid?.cartography.biomes[snapshot.selectedBiomeId];
  const settlement = solid?.cartography.settlements[snapshot.selectedSettlementId];

  const items: Array<{ label: string; scale: Scale }> = [{ label: "Infinite Universe", scale: "universe" }];
  if (gal) items.push({ label: gal.meta.name, scale: "galaxy" });
  if (sys) items.push({ label: sys.name, scale: "system" });
  if (solid) items.push({ label: solid.name, scale: "planet" });
  if (solid && biome) items.push({ label: biome.name, scale: "biome" });
  if (solid && settlement) items.push({ label: `⌂ ${settlement.name}`, scale: "settlement" });

  return (
    <header className="shrink-0 border-b border-slate-800/90 bg-[#060a14]/95 backdrop-blur-md px-3 py-2 flex flex-wrap items-center justify-between gap-2 z-20">
      <div className="flex items-center gap-3 min-w-0">
        <div className="flex items-center gap-2 shrink-0">
          <div className="w-8 h-8 rounded-lg bg-gradient-to-br from-cyan-500 via-indigo-500 to-fuchsia-600 flex items-center justify-center shadow-lg shadow-cyan-500/20">
            <svg className="w-5 h-5 text-white" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="2">
              <circle cx="12" cy="12" r="3" />
              <ellipse cx="12" cy="12" rx="10" ry="4" transform="rotate(-25 12 12)" />
              <ellipse cx="12" cy="12" rx="10" ry="4" transform="rotate(35 12 12)" />
            </svg>
          </div>
          <div>
            <h1 className="text-sm font-bold tracking-wider uppercase text-slate-100 leading-none">
              Aetheria <span className="text-cyan-400 font-mono-tech text-xs">EXPLORER</span>
            </h1>
            <p className="text-[11px] text-slate-400 hidden sm:block">
              Infinite Universe • Star-Scale Galaxies • Planetary Cartography
            </p>
          </div>
        </div>

        <nav className="flex items-center gap-1 text-xs bg-slate-900/95 border border-slate-800 rounded-lg px-2 py-1 overflow-x-auto max-w-[52vw] sm:max-w-none">
          {items.map((item, idx) => (
            <span key={`${item.scale}-${idx}`} className="flex items-center gap-1 shrink-0">
              {idx > 0 && <span className="text-slate-600">/</span>}
              <button
                type="button"
                onClick={() => onJumpScale(item.scale)}
                className={`px-2 py-0.5 rounded transition-colors whitespace-nowrap ${
                  snapshot.scale === item.scale
                    ? "bg-cyan-500/20 text-cyan-300 font-semibold border border-cyan-500/40"
                    : "text-slate-400 hover:text-slate-200 hover:bg-slate-800/80"
                }`}
              >
                {item.label}
              </button>
            </span>
          ))}
        </nav>
      </div>

      <div className="flex items-center gap-2 shrink-0">
        <div className="flex items-center bg-slate-900 border border-slate-700/80 rounded-lg overflow-hidden">
          <span className="text-[10px] font-mono-tech text-slate-400 px-2 border-r border-slate-800">UNIVERSE</span>
          <input
            type="number"
            value={seedInput}
            onChange={(e) => onSeedInput(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter") onApplySeed();
            }}
            className="w-20 sm:w-24 bg-transparent text-xs font-mono-tech text-cyan-300 px-2 py-1.5 focus:outline-none"
          />
          <button
            type="button"
            onClick={onApplySeed}
            className="px-2.5 py-1.5 bg-slate-800 hover:bg-slate-700 text-xs font-medium text-slate-200 transition-colors"
          >
            Jump
          </button>
        </div>
        <button
          type="button"
          onClick={onRandomSeed}
          className="px-3 py-1.5 rounded-lg bg-gradient-to-r from-cyan-600 to-indigo-600 hover:from-cyan-500 hover:to-indigo-500 text-white text-xs font-semibold shadow-md shadow-cyan-950/50 transition-all flex items-center gap-1.5"
        >
          <svg className="w-3.5 h-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="2.2">
            <path
              strokeLinecap="round"
              strokeLinejoin="round"
              d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15"
            />
          </svg>
          <span className="hidden sm:inline">Random Seed</span>
        </button>
      </div>
    </header>
  );
}
