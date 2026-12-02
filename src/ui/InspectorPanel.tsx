import type { ReactNode } from "react";
import type { Culture, Planet, SolidPlanet, StarSystem } from "../types";
import type { ExplorerSnapshot } from "../engine/ExplorerEngine";
import type { UiActions } from "./types";
import { speakAlienPhrase } from "../xenology/speech";

interface InspectorPanelProps {
  snapshot: ExplorerSnapshot;
  actions: UiActions;
}

const TABS: Array<{ id: ExplorerSnapshot["activeTab"]; label: string }> = [
  { id: "overview", label: "🌌 Cosmos" },
  { id: "races", label: "🧬 Races" },
  { id: "cultures", label: "🏛️ Cultures" },
  { id: "language", label: "🗣️ Language" },
  { id: "planet", label: "🪐 Planet" },
];

const LEXICON_KEYS = [
  "star",
  "galaxy",
  "world",
  "moon",
  "stone",
  "crystal",
  "fire",
  "water",
  "life",
  "beast",
  "predator",
  "blood",
  "flora",
  "home",
  "empire",
  "ancient",
];

const SAMPLE_PHRASES = [
  "We seek ancient crystals under bright stars",
  "Predators hunt armored beasts in deep forests",
  "Our empire mines sacred iron from broken worlds",
];

function isSolid(planet: Planet | undefined): planet is SolidPlanet {
  return Boolean(planet && !planet.isBelt);
}

function isCulture(culture: Culture | undefined): culture is Culture {
  return Boolean(culture);
}

function isSystem(system: StarSystem | undefined): system is StarSystem {
  return Boolean(system);
}

function Card({ children, className = "" }: { children: ReactNode; className?: string }) {
  return <div className={`bg-slate-900/80 border border-slate-800 rounded-xl p-3.5 space-y-3 ${className}`}>{children}</div>;
}

export function InspectorPanel({ snapshot, actions }: InspectorPanelProps) {
  const gal = snapshot.galaxy;
  if (!gal) return null;

  const race = gal.races[snapshot.selectedRaceId] ?? gal.races[0];
  const culture = gal.cultures[snapshot.selectedCultureId] ?? gal.cultures[0];
  const sys = gal.systems[snapshot.selectedSystemId] ?? gal.systems[0];
  const planet = sys.planets[snapshot.selectedPlanetId] ?? sys.planets[0];
  const solid = isSolid(planet) ? planet : null;

  return (
    <aside className="w-full lg:w-[490px] xl:w-[560px] shrink-0 flex flex-col border-t lg:border-t-0 lg:border-l border-slate-800/90 bg-[#070b16] min-h-0 h-[52vh] lg:h-full">
      <div className="shrink-0 grid grid-cols-5 border-b border-slate-800 bg-slate-950/90 p-1 gap-1">
        {TABS.map((tab) => (
          <button
            key={tab.id}
            type="button"
            onClick={() => actions.setTab(tab.id)}
            className={`py-2 px-1 rounded-lg text-xs font-semibold transition-all text-center border ${
              snapshot.activeTab === tab.id
                ? "bg-cyan-500/20 text-cyan-300 border-cyan-500/40 shadow-sm"
                : "text-slate-400 hover:text-slate-200 hover:bg-slate-900/70 border-transparent"
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      <div className="flex-1 overflow-y-auto p-4 space-y-4 selectable-text">
        {snapshot.activeTab === "overview" && (
          <OverviewTab snapshot={snapshot} actions={actions} gal={gal} sys={sys} />
        )}
        {snapshot.activeTab === "races" && (
          <RacesTab snapshot={snapshot} actions={actions} gal={gal} race={race} sys={sys} />
        )}
        {snapshot.activeTab === "cultures" && (
          <CulturesTab snapshot={snapshot} actions={actions} gal={gal} culture={culture} race={race} />
        )}
        {snapshot.activeTab === "language" && (
          <LanguageTab snapshot={snapshot} actions={actions} gal={gal} culture={culture} race={race} />
        )}
        {snapshot.activeTab === "planet" && (
          <PlanetTab snapshot={snapshot} actions={actions} gal={gal} sys={sys} solid={solid} planet={planet} />
        )}
      </div>
    </aside>
  );
}

function OverviewTab({
  snapshot,
  actions,
  gal,
  sys,
}: {
  snapshot: ExplorerSnapshot;
  actions: UiActions;
  gal: NonNullable<ExplorerSnapshot["galaxy"]>;
  sys: StarSystem;
}) {
  return (
    <>
      <Card className="bg-slate-900/75">
        <div className="flex items-center justify-between">
          <div>
            <span className="text-[10px] font-mono-tech uppercase tracking-wider text-cyan-400">Current Galaxy</span>
            <h3 className="text-base font-bold text-white">{gal.meta.name}</h3>
          </div>
          <button
            type="button"
            onClick={actions.viewUniverse}
            className="px-2.5 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-xs text-cyan-300 border border-slate-700"
          >
            🌌 Infinite Universe View
          </button>
        </div>
        <div className="grid grid-cols-3 gap-2 text-center">
          <div className="bg-slate-950/80 rounded-lg p-2 border border-slate-800/80">
            <div className="text-[10px] text-slate-400">Morphology</div>
            <div className="text-xs font-semibold text-slate-100 mt-0.5">{gal.meta.morphology}</div>
          </div>
          <div className="bg-slate-950/80 rounded-lg p-2 border border-slate-800/80">
            <div className="text-[10px] text-slate-400">Diameter / Stars</div>
            <div className="text-xs font-mono-tech font-semibold text-slate-100 mt-0.5">
              {(gal.meta.radiusKpc * 2).toFixed(1)} kpc • {gal.meta.starCountBillions}B
            </div>
          </div>
          <div className="bg-slate-950/80 rounded-lg p-2 border border-slate-800/80">
            <div className="text-[10px] text-slate-400">Galactic Age</div>
            <div className="text-xs font-mono-tech font-semibold text-slate-100 mt-0.5">{gal.meta.ageGyr} Gyr</div>
          </div>
        </div>
      </Card>

      <Card className="bg-slate-900/75">
        <div className="flex items-center justify-between">
          <div>
            <span className="text-[10px] font-mono-tech uppercase tracking-wider text-amber-400">Selected Star System</span>
            <h4 className="text-sm font-bold text-white">
              {sys.name} <span className="text-xs font-normal text-slate-400">({sys.region})</span>
            </h4>
          </div>
          <button
            type="button"
            onClick={() => actions.jumpScale("system")}
            className="px-2.5 py-1 rounded-lg bg-cyan-600/20 hover:bg-cyan-600/30 text-cyan-300 border border-cyan-500/40 text-xs font-medium"
          >
            Focus Orbit View
          </button>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-xs">
          <div className="bg-slate-950/70 p-2 rounded-lg border border-slate-800/60">
            <span className="text-[10px] text-slate-400 block">Stars</span>
            <span className="font-mono-tech text-slate-100">
              {sys.stars.map((s) => `${s.spectral} (${s.massSolar}M☉)`).join(", ")}
            </span>
          </div>
          <div className="bg-slate-950/70 p-2 rounded-lg border border-slate-800/60">
            <span className="text-[10px] text-slate-400 block">System Age</span>
            <span className="font-mono-tech text-slate-100">{sys.ageGyr} Gyr</span>
          </div>
          <div className="bg-slate-950/70 p-2 rounded-lg border border-slate-800/60">
            <span className="text-[10px] text-slate-400 block">Metallicity [Z]</span>
            <span className="font-mono-tech text-slate-100">{sys.metallicity}× Solar</span>
          </div>
          <div className="bg-slate-950/70 p-2 rounded-lg border border-slate-800/60">
            <span className="text-[10px] text-slate-400 block">Frost Line</span>
            <span className="font-mono-tech text-cyan-300">{sys.frostLineAu} AU</span>
          </div>
        </div>

        <div>
          <div className="text-[11px] font-semibold text-slate-300 mb-1.5">
            Orbital Bodies ({sys.planets.length}) — Click to inspect map:
          </div>
          <div className="space-y-1.5">
            {sys.planets.map((pl) => (
              <button
                key={pl.id}
                type="button"
                disabled={pl.isBelt}
                onClick={() => actions.selectPlanet(pl.id, true)}
                className={`w-full flex items-center justify-between p-2 rounded-lg border text-left transition-colors ${
                  pl.isBelt
                    ? "bg-slate-950/40 border-slate-800/50 text-slate-400 cursor-default"
                    : pl.id === planetIdOf(sys, snapshot.selectedPlanetId)
                      ? "bg-cyan-950/40 border-cyan-500/50 text-white"
                      : "bg-slate-950/80 hover:bg-slate-800/80 border-slate-800 text-slate-200"
                }`}
              >
                <div className="flex items-center gap-2.5">
                  <span className="w-3 h-3 rounded-full shrink-0" style={{ background: pl.color }} />
                  <div>
                    <div className="text-xs font-semibold flex items-center gap-1.5">
                      <span>{pl.name}</span>
                      {pl.isCradleHomeworld && (
                        <span className="text-[10px] px-1.5 py-0.2 rounded bg-fuchsia-500/20 text-fuchsia-300 border border-fuchsia-500/40">
                          Homeworld
                        </span>
                      )}
                      {pl.hasBiosphere && (
                        <span className="text-[10px] px-1.5 py-0.2 rounded bg-emerald-500/20 text-emerald-300 border border-emerald-500/40">
                          Biosphere
                        </span>
                      )}
                    </div>
                    <div className="text-[11px] text-slate-400">
                      {pl.type}
                      {!pl.isBelt ? ` • ${pl.moons.length} Moon(s)` : ""}
                    </div>
                  </div>
                </div>
                <div className="text-right font-mono-tech text-[11px] text-slate-300">
                  <div>{pl.orbitAu} AU</div>
                  {!pl.isBelt && <div className="text-[10px] text-slate-400">{pl.gravityG}g</div>}
                </div>
              </button>
            ))}
          </div>
        </div>
      </Card>

      <Card className="bg-slate-900/75 space-y-2">
        <div className="text-xs font-semibold text-slate-300">Charted Inhabited Systems in {gal.meta.name}</div>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5 max-h-48 overflow-y-auto pr-1">
          {gal.systems
            .filter((s) => s.raceId !== null)
            .slice(0, 22)
            .map((s) => {
              if (s.raceId === null) return null;
              const r = gal.races[s.raceId];
              return (
                <button
                  key={s.id}
                  type="button"
                  onClick={() => actions.selectSystem(s.id)}
                  className="flex items-center justify-between p-2 rounded-lg bg-slate-950/80 hover:bg-slate-800 border border-slate-800/80 text-left text-xs"
                >
                  <span className="truncate font-medium text-slate-200">{s.name}</span>
                  <span
                    className="text-[10px] px-1.5 py-0.5 rounded border shrink-0 ml-1"
                    style={{ color: r.palette.primary, borderColor: `${r.palette.primary}44` }}
                  >
                    {r.name}
                  </span>
                </button>
              );
            })}
        </div>
      </Card>
    </>
  );
}

function planetIdOf(sys: StarSystem, selected: number): number {
  return sys.planets[selected]?.id ?? -1;
}

function RacesTab({
  snapshot,
  actions,
  gal,
  race,
  sys,
}: {
  snapshot: ExplorerSnapshot;
  actions: UiActions;
  gal: NonNullable<ExplorerSnapshot["galaxy"]>;
  race: NonNullable<ExplorerSnapshot["galaxy"]>["races"][number];
  sys: StarSystem;
}) {
  const homeSys = (race.homeSystemId !== null ? gal.systems[race.homeSystemId] : null) ?? sys;
  const raceCultures = race.cultureIds.map((cid) => gal.cultures[cid]).filter(isCulture);

  return (
    <>
      <div className="space-y-1.5">
        <div className="text-[10px] font-mono-tech uppercase tracking-wider text-slate-400">
          Sapient Races of {gal.meta.name} ({gal.races.length})
        </div>
        <div className="flex flex-wrap gap-1.5">
          {gal.races.map((r) => (
            <button
              key={r.id}
              type="button"
              onClick={() => actions.selectRace(r.id)}
              className={`px-2.5 py-1.5 rounded-lg text-xs font-semibold border transition-all flex items-center gap-1.5 ${
                r.id === race.id
                  ? "bg-slate-800 text-white shadow-md"
                  : "bg-slate-950/80 text-slate-400 hover:text-slate-200 border-slate-800"
              }`}
              style={r.id === race.id ? { borderColor: r.palette.primary } : undefined}
            >
              <span className="w-2 h-2 rounded-full" style={{ background: r.palette.primary }} />
              <span>{r.name}</span>
            </button>
          ))}
        </div>
      </div>

      <div
        className="bg-slate-900/80 border rounded-xl p-4 space-y-3.5"
        style={{ borderColor: `${race.palette.primary}55` }}
      >
        <div className="flex items-start justify-between gap-2">
          <div>
            <div className="flex items-center gap-2">
              <span
                className="w-3 h-3 rounded-full"
                style={{ background: race.palette.primary, boxShadow: `0 0 10px ${race.palette.primary}` }}
              />
              <h3 className="text-lg font-bold text-white">{race.name}</h3>
            </div>
            <p className="text-xs text-slate-400 mt-0.5">
              {race.physiology.bodyPlan} • {race.physiology.symmetry} Symmetry
            </p>
          </div>
          <button
            type="button"
            onClick={() => {
              if (race.homeSystemId !== null) actions.selectSystem(race.homeSystemId);
              if (race.homePlanetId !== null) actions.selectPlanet(race.homePlanetId, true);
            }}
            className="px-2.5 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-xs font-medium text-cyan-300 border border-slate-700 shrink-0"
          >
            🪐 Visit Homeworld ({homeSys.name})
          </button>
        </div>

        <div className="grid grid-cols-2 gap-2 text-xs">
          <div className="bg-slate-950/80 p-2.5 rounded-lg border border-slate-800/80">
            <span className="text-[10px] text-slate-400 block">Biochemistry &amp; Respiration</span>
            <span className="font-medium text-slate-100">{race.physiology.respiration}</span>
          </div>
          <div className="bg-slate-950/80 p-2.5 rounded-lg border border-slate-800/80">
            <span className="text-[10px] text-slate-400 block">Primary Sensory Modalities</span>
            <span className="font-medium text-slate-100">{race.physiology.senses}</span>
          </div>
          <div className="bg-slate-950/80 p-2.5 rounded-lg border border-slate-800/80">
            <span className="text-[10px] text-slate-400 block">Vocal Anatomy</span>
            <span className="font-medium text-slate-100">{race.physiology.vocalTract}</span>
          </div>
          <div className="bg-slate-950/80 p-2.5 rounded-lg border border-slate-800/80">
            <span className="text-[10px] text-slate-400 block">Lifespan &amp; Ideal Gravity</span>
            <span className="font-mono-tech text-slate-100">
              {race.physiology.lifespanYears} yrs • {race.physiology.idealGravityG}g
            </span>
          </div>
        </div>

        <div className="pt-1 space-y-2">
          <div className="flex items-center justify-between">
            <h4 className="text-xs font-bold uppercase tracking-wider text-slate-300">
              Cultures &amp; Polities ({raceCultures.length})
            </h4>
            <span className="text-[10px] text-slate-400">Click to explore language &amp; territories</span>
          </div>

          <div className="space-y-2">
            {raceCultures.map((c) => (
              <button
                key={c.id}
                type="button"
                onClick={() => actions.selectCulture(c.id)}
                className="w-full text-left p-3 rounded-xl bg-slate-950/90 hover:bg-slate-800/90 border border-slate-800 hover:border-cyan-500/40 transition-all space-y-1.5 group"
              >
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <span className="text-sm font-bold text-white group-hover:text-cyan-300 transition-colors">
                      {c.name}
                    </span>
                    <span className="text-[10px] px-1.5 py-0.5 rounded bg-slate-800 text-slate-300">
                      {c.isAncestral ? "Ancestral Cradle" : "Colonial Branch"}
                    </span>
                  </div>
                  <span className="text-xs text-cyan-400 font-medium">Explore →</span>
                </div>
                <div className="flex flex-wrap items-center gap-2 text-[11px]">
                  <span className="text-slate-300">{c.government}</span>
                  <span className="text-slate-600">•</span>
                  <span className={`px-1.5 py-0.5 rounded border ${c.ethos.badge}`}>{c.ethos.name} Ethos</span>
                  <span className="text-slate-600">•</span>
                  <span className="font-mono-tech text-slate-400">{c.systemIds.length} Star Systems</span>
                </div>
                <div className="text-[11px] text-slate-400">
                  Language: <span className="text-amber-300 font-semibold">{c.language.name}</span> (
                  {c.language.wordOrder}
                  {c.language.isDialect ? ", Regional Dialect" : ", Root Tongue"})
                </div>
              </button>
            ))}
          </div>
        </div>
      </div>
    </>
  );
}

function CulturesTab({
  snapshot,
  actions,
  gal,
  culture,
  race,
}: {
  snapshot: ExplorerSnapshot;
  actions: UiActions;
  gal: NonNullable<ExplorerSnapshot["galaxy"]>;
  culture: NonNullable<ExplorerSnapshot["galaxy"]>["cultures"][number];
  race: NonNullable<ExplorerSnapshot["galaxy"]>["races"][number];
}) {
  const parentRace = gal.races[culture.raceId] ?? race;
  const controlledSystems = culture.systemIds.map((sid) => gal.systems[sid]).filter(isSystem);

  return (
    <>
      <div className="space-y-1.5">
        <div className="text-[10px] font-mono-tech uppercase tracking-wider text-slate-400">
          All Cultures Across {gal.meta.name} ({gal.cultures.length})
        </div>
        <div className="flex flex-wrap gap-1.5 max-h-24 overflow-y-auto">
          {gal.cultures.map((c) => (
            <button
              key={c.id}
              type="button"
              onClick={() => actions.selectCulture(c.id)}
              className={`px-2 py-1 rounded-lg text-xs border transition-colors ${
                c.id === culture.id
                  ? "bg-slate-800 text-white font-semibold"
                  : "bg-slate-950/70 text-slate-400 hover:text-slate-200 border-slate-800"
              }`}
              style={c.id === culture.id ? { borderColor: c.palette.primary } : undefined}
            >
              {c.name}
            </button>
          ))}
        </div>
      </div>

      <Card className="bg-slate-900/80">
        <div className="flex items-start justify-between gap-2">
          <div>
            <div className="flex items-center gap-2">
              <span
                className="text-[10px] uppercase font-mono-tech px-2 py-0.5 rounded border"
                style={{ color: parentRace.palette.primary, borderColor: `${parentRace.palette.primary}55` }}
              >
                {parentRace.name} Culture
              </span>
              <span className="text-[10px] text-slate-400">
                {culture.isAncestral ? "Ancestral Origin" : "Interstellar Diaspora"}
              </span>
            </div>
            <h3 className="text-lg font-bold text-white mt-1">{culture.name}</h3>
            <p className="text-xs text-slate-300">{culture.government}</p>
          </div>
          <button
            type="button"
            onClick={() => actions.setTab("language")}
            className="px-3 py-1.5 rounded-lg bg-amber-500/20 hover:bg-amber-500/30 text-amber-200 border border-amber-500/40 text-xs font-semibold shrink-0"
          >
            🗣️ Explore Language &amp; Translator
          </button>
        </div>

        <div className="bg-slate-950/90 border border-slate-800 rounded-xl p-3 space-y-2">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-slate-200">Ecological Ethos</span>
            <span className={`text-xs px-2 py-0.5 rounded border font-semibold ${culture.ethos.badge}`}>
              {culture.ethos.name}
            </span>
          </div>
          <p className="text-xs text-slate-400 leading-relaxed">{culture.ethos.desc}</p>
          <div className="pt-1 flex items-center justify-between text-xs">
            <span className="text-slate-400">Civilization Industrial Intensity:</span>
            <span className="font-mono-tech font-semibold text-slate-200">
              {Math.round(culture.industrialLevel * 100)}% (Impact Mult: {culture.ethos.degradationMult}×)
            </span>
          </div>
        </div>

        <div className="bg-slate-950/90 border border-slate-800 rounded-xl p-3 flex items-center justify-between gap-2">
          <div>
            <div className="text-[10px] font-mono-tech uppercase text-amber-400">Spoken Language / Dialect</div>
            <div className="text-sm font-bold text-white">{culture.language.name}</div>
            <div className="text-[11px] text-slate-400">
              Syntax: {culture.language.wordOrder} • {culture.language.pluralRule}
              {culture.language.isDialect ? ` • Shifted from ${parentRace.protoLanguage.name}` : ""}
            </div>
          </div>
          <button
            type="button"
            onClick={() => actions.setTab("language")}
            className="px-2.5 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-xs text-cyan-300 border border-slate-700"
          >
            Translate →
          </button>
        </div>

        <div className="space-y-2">
          <div className="text-xs font-bold uppercase tracking-wider text-slate-300">
            Controlled Star Systems ({controlledSystems.length})
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5 max-h-56 overflow-y-auto pr-1">
            {controlledSystems.map((s) => {
              const bioPlanets = s.planets.filter((p) => p.hasBiosphere).length;
              return (
                <button
                  key={s.id}
                  type="button"
                  onClick={() => actions.selectSystem(s.id)}
                  className="p-2.5 rounded-lg bg-slate-950/80 hover:bg-slate-800 border border-slate-800 text-left transition-colors"
                >
                  <div className="text-xs font-semibold text-white flex items-center justify-between">
                    <span>{s.name}</span>
                    <span className="text-[10px] font-mono-tech text-slate-400">
                      {s.stars.map((st) => st.spectral).join("+")}
                    </span>
                  </div>
                  <div className="text-[11px] text-slate-400 mt-0.5">
                    {s.planets.length} Bodies • {bioPlanets} Biosphere(s)
                  </div>
                </button>
              );
            })}
          </div>
        </div>
      </Card>
    </>
  );
}

function LanguageTab({
  snapshot,
  actions,
  gal,
  culture,
  race,
}: {
  snapshot: ExplorerSnapshot;
  actions: UiActions;
  gal: NonNullable<ExplorerSnapshot["galaxy"]>;
  culture: NonNullable<ExplorerSnapshot["galaxy"]>["cultures"][number];
  race: NonNullable<ExplorerSnapshot["galaxy"]>["races"][number];
}) {
  const lang = culture.language;
  const parentRace = gal.races[culture.raceId] ?? race;
  const translation = lang.translateSentence(snapshot.translatorInput);
  const shiftEntries = Object.entries(lang.shiftMap);

  const copyTranslation = () => {
    const text = translation.translated || "—";
    if (navigator.clipboard?.writeText) {
      navigator.clipboard.writeText(text).catch(() => undefined);
    }
    actions.toast("Copied alien translation to clipboard");
  };

  return (
    <Card className="bg-slate-900/80 border-amber-500/30">
      <div className="flex items-start justify-between gap-2">
        <div>
          <span className="text-[10px] font-mono-tech uppercase tracking-wider text-amber-400">
            {lang.isDialect ? `Regional Dialect of ${parentRace.protoLanguage.name}` : "Ancestral Proto-Language"}
          </span>
          <h3 className="text-lg font-bold text-white">{lang.name}</h3>
          <p className="text-xs text-slate-400">
            Spoken by <span className="text-slate-200 font-medium">{culture.name}</span> ({parentRace.name}) across{" "}
            {culture.systemIds.length} star systems
          </p>
        </div>
        <select
          value={culture.id}
          onChange={(e) => actions.selectCulture(Number(e.target.value))}
          className="bg-slate-950 border border-slate-700 rounded-lg px-2 py-1.5 text-xs text-slate-200 focus:outline-none"
        >
          {gal.cultures.map((c) => (
            <option key={c.id} value={c.id}>
              {c.language.name} ({c.name})
            </option>
          ))}
        </select>
      </div>

      <div className="bg-slate-950 border border-cyan-500/40 rounded-xl p-3 space-y-2.5 shadow-inner">
        <div className="flex items-center justify-between flex-wrap gap-1">
          <label htmlFor="translatorInput" className="text-xs font-bold uppercase tracking-wider text-cyan-300">
            English → {lang.name} Translator
          </label>
          <div className="flex gap-1">
            {SAMPLE_PHRASES.map((phrase, idx) => (
              <button
                key={phrase}
                type="button"
                onClick={() => actions.setTranslatorInput(phrase)}
                className="text-[10px] px-2 py-0.5 rounded bg-slate-800 hover:bg-slate-700 text-slate-300"
                title={phrase}
              >
                Phrase {idx + 1}
              </button>
            ))}
          </div>
        </div>

        <input
          id="translatorInput"
          type="text"
          value={snapshot.translatorInput}
          onChange={(e) => actions.setTranslatorInput(e.target.value)}
          placeholder="Type an English phrase to translate..."
          className="w-full bg-slate-900 border border-slate-700 focus:border-cyan-400 rounded-lg px-3 py-2 text-xs text-white focus:outline-none"
        />

        <div className="bg-slate-900/90 border border-slate-800 rounded-lg p-3 space-y-2">
          <div className="flex items-center justify-between gap-2">
            <div className="text-base font-bold text-amber-300 tracking-wide">{translation.translated || "—"}</div>
            <div className="flex items-center gap-1.5 shrink-0">
              <button
                type="button"
                onClick={() => speakAlienPhrase(translation.translated || "—", parentRace.physiology)}
                className="px-2.5 py-1 rounded-lg bg-cyan-600/25 hover:bg-cyan-600/40 text-cyan-200 border border-cyan-500/40 text-xs font-medium"
              >
                🔊 Pronounce
              </button>
              <button
                type="button"
                onClick={copyTranslation}
                className="px-2 py-1 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-300 text-xs"
              >
                Copy
              </button>
            </div>
          </div>

          <div className="flex flex-wrap gap-1.5 pt-1 border-t border-slate-800/80">
            {translation.gloss.map((g, idx) => (
              <div key={`${g.alien}-${idx}`} className="bg-slate-950 border border-slate-800 rounded px-2 py-1 text-[10px]">
                <div className="font-bold text-amber-200">{g.alien}</div>
                <div className="text-slate-400 font-mono-tech">
                  {g.en} <span className="text-cyan-400">[{g.role}]</span>
                </div>
              </div>
            ))}
          </div>
          <div className="text-[10px] font-mono-tech text-slate-400">{translation.notes}</div>
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs">
        <div className="bg-slate-950/80 p-2.5 rounded-lg border border-slate-800">
          <span className="text-[10px] text-slate-400 block">Consonant &amp; Vowel Inventory</span>
          <div className="font-mono-tech text-slate-200 mt-0.5">C: /{lang.consonants.join(", ")}/</div>
          <div className="font-mono-tech text-cyan-300 mt-0.5">V: /{lang.vowels.join(", ")}/</div>
        </div>
        <div className="bg-slate-950/80 p-2.5 rounded-lg border border-slate-800">
          <span className="text-[10px] text-slate-400 block">Phonotactics &amp; Vocal Constraints</span>
          <div className="font-mono-tech text-slate-200 mt-0.5">Syllables: {lang.templates.join(", ")}</div>
          <div className="text-[11px] text-slate-400 mt-0.5">
            {parentRace.physiology.hasLips ? "Full labial & glottal articulation" : "No bilabials (species lacks lips)"}
          </div>
        </div>
      </div>

      {shiftEntries.length > 0 && (
        <div className="bg-amber-950/20 border border-amber-500/30 rounded-lg p-2.5 text-xs">
          <span className="font-semibold text-amber-300">Colonial Sound Shift Rules:</span>
          <span className="font-mono-tech text-slate-200 ml-1">
            {shiftEntries.map(([k, v]) => `${k} → ${v}`).join(", ")}
          </span>
          <p className="text-[11px] text-slate-400 mt-0.5">
            Star and mineral names in {culture.name} systems exhibit systematic phonetic drift from ancestral{" "}
            {parentRace.protoLanguage.name}.
          </p>
        </div>
      )}

      <div>
        <div className="text-xs font-bold uppercase tracking-wider text-slate-300 mb-1.5">Core Morpheme Lexicon</div>
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5">
          {LEXICON_KEYS.map((k) => (
            <div
              key={k}
              className="bg-slate-950/80 border border-slate-800/80 rounded-lg px-2 py-1.5 flex items-center justify-between text-xs"
            >
              <span className="text-slate-400">{k}</span>
              <span className="font-mono-tech font-semibold text-amber-300">{lang.lexicon[k]}</span>
            </div>
          ))}
        </div>
      </div>
    </Card>
  );
}

function PlanetTab({
  snapshot,
  actions,
  gal,
  sys,
  solid,
  planet,
}: {
  snapshot: ExplorerSnapshot;
  actions: UiActions;
  gal: NonNullable<ExplorerSnapshot["galaxy"]>;
  sys: StarSystem;
  solid: SolidPlanet | null;
  planet: Planet;
}) {
  if (!solid) {
    return (
      <div className="p-4 text-xs text-slate-400">
        Select a solid or gas planet from the Star System to inspect its cartography, settlements, geology, and ecology.
      </div>
    );
  }

  const eco = solid.ecology;
  const sysCulture = sys.cultureId !== null ? gal.cultures[sys.cultureId] : null;
  const activeBiome = solid.cartography.biomes[snapshot.selectedBiomeId] ?? solid.cartography.biomes[0];
  const settlements = solid.cartography.settlements || [];
  const activeSettlement = settlements[snapshot.selectedSettlementId] ?? settlements[0];

  return (
    <>
      <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
        {sys.planets
          .filter((pl) => !pl.isBelt)
          .map((pl) => (
            <button
              key={pl.id}
              type="button"
              onClick={() => actions.selectPlanet(pl.id, false)}
              className={`px-2.5 py-1 rounded-lg text-xs whitespace-nowrap border transition-colors ${
                pl.id === solid.id
                  ? "bg-cyan-500/20 text-cyan-200 border-cyan-500/50 font-semibold"
                  : "bg-slate-950 text-slate-400 hover:text-slate-200 border-slate-800"
              }`}
            >
              {pl.name}
            </button>
          ))}
      </div>

      <Card className="bg-slate-900/80">
        <div className="flex items-start justify-between gap-2">
          <div>
            <div className="flex items-center gap-2">
              <h3 className="text-base font-bold text-white">{solid.name}</h3>
              <span className="text-[10px] px-2 py-0.5 rounded bg-slate-800 text-cyan-300 border border-slate-700">
                {solid.type}
              </span>
            </div>
            <p className="text-[11px] text-slate-400 mt-0.5">
              Orbiting <span className="text-slate-200">{sys.name}</span> at {solid.orbitAu} AU (
              {solid.orbitalPeriodYears} yr period)
              {sysCulture ? ` • Named in ${sysCulture.language.name}` : ""}
            </p>
          </div>
          <button
            type="button"
            onClick={actions.focusPlanetMap}
            className="px-2.5 py-1 rounded-lg bg-cyan-600/20 hover:bg-cyan-600/30 text-xs text-cyan-300 border border-cyan-500/40 shrink-0"
          >
            🗺️ Survey Map
          </button>
        </div>

        <div className="grid grid-cols-4 gap-2 text-center">
          <div className="bg-slate-950/90 p-2 rounded-lg border border-slate-800">
            <div className="text-[10px] text-slate-400">Age</div>
            <div className="text-xs font-mono-tech font-bold text-white">{solid.ageGyr} Gyr</div>
          </div>
          <div className="bg-slate-950/90 p-2 rounded-lg border border-slate-800">
            <div className="text-[10px] text-slate-400">Mass / Gravity</div>
            <div className="text-xs font-mono-tech font-bold text-white">
              {solid.massEarth}M⊕ / {solid.gravityG}g
            </div>
          </div>
          <div className="bg-slate-950/90 p-2 rounded-lg border border-slate-800">
            <div className="text-[10px] text-slate-400">Surface Temp</div>
            <div className="text-xs font-mono-tech font-bold text-white">{solid.surfaceTempK} K</div>
          </div>
          <div className="bg-slate-950/90 p-2 rounded-lg border border-slate-800">
            <div className="text-[10px] text-slate-400">Atmosphere</div>
            <div className="text-xs font-mono-tech font-bold text-white">{solid.atmoPressureAtm} atm</div>
          </div>
        </div>

        <div className="space-y-1.5">
          <div className="flex items-center justify-between text-[11px]">
            <span className="font-semibold text-slate-300">Planetary Interior Makeup</span>
            <span className="font-mono-tech text-slate-400">
              {solid.makeup.map((m) => `${m.label.split(" ")[0]} ${m.pct}%`).join(" • ")}
            </span>
          </div>
          <div className="w-full h-2.5 rounded-full overflow-hidden flex bg-slate-950">
            {solid.makeup.map((m) => (
              <div key={m.label} style={{ width: `${m.pct}%`, background: m.color }} title={`${m.label}: ${m.pct}%`} />
            ))}
          </div>
          <div className="flex flex-wrap gap-3 text-[10px] text-slate-400">
            {solid.makeup.map((m) => (
              <span key={m.label} className="flex items-center gap-1">
                <span className="w-2 h-2 rounded-full" style={{ background: m.color }} />
                {m.label} ({m.pct}%)
              </span>
            ))}
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-1.5 pt-1 border-t border-slate-800/80 text-[11px]">
          <span className="text-slate-400 mr-1">Atmosphere:</span>
          {solid.atmosphere.map((a) => (
            <span
              key={a.gas}
              className="px-2 py-0.5 rounded bg-slate-950 border border-slate-800 font-mono-tech text-slate-200"
            >
              {a.gas} {a.pct}%
            </span>
          ))}
        </div>
      </Card>

      {settlements.length > 0 && (
        <Card className="bg-slate-900/80 border-rose-500/30">
          <div className="flex items-center justify-between">
            <h4 className="text-xs font-bold uppercase tracking-wider text-rose-300">
              Alien Settlements &amp; Cities ({settlements.length})
            </h4>
            <span className="text-[10px] text-slate-400">Click to zoom into top-down city</span>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5">
            {settlements.map((st) => (
              <button
                key={st.id}
                type="button"
                onClick={() => actions.selectSettlement(st.id)}
                className={`text-left p-2.5 rounded-lg border transition-all ${
                  activeSettlement && st.id === activeSettlement.id
                    ? "bg-rose-950/35 border-rose-500/50"
                    : "bg-slate-950/85 hover:bg-slate-800/85 border-slate-800"
                }`}
              >
                <div className="flex items-center justify-between text-xs font-bold text-white">
                  <span>⌂ {st.name}</span>
                  <span className="text-[10px] text-rose-300 font-medium">Enter City →</span>
                </div>
                <div className="text-[10px] text-slate-400 mt-0.5">
                  {st.role} • Pop ~{st.population.toLocaleString()}
                </div>
                <div className="text-[10px] font-mono-tech text-slate-500 mt-0.5">{st.urbanPlan}</div>
              </button>
            ))}
          </div>

          {activeSettlement && (
            <div className="bg-slate-950/90 border border-slate-800 rounded-lg p-2.5 space-y-1.5">
              <div className="flex items-center justify-between text-[11px]">
                <span className="font-semibold text-rose-200">
                  Key Districts &amp; Buildings in {activeSettlement.name}
                </span>
                <span className="font-mono-tech text-[10px] text-slate-400">
                  {activeSettlement.buildings.length} Structures
                </span>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5">
                {activeSettlement.buildings.map((b) => (
                  <button
                    key={b.id}
                    type="button"
                    onClick={() => actions.inspectBuilding(b.id)}
                    className={`p-2 rounded border text-left transition-colors ${
                      b.id === snapshot.selectedBuildingId && snapshot.scale === "settlement"
                        ? "bg-cyan-950/40 border-cyan-500/50"
                        : "bg-slate-900/90 hover:bg-slate-800 border-slate-800/80"
                    }`}
                  >
                    <div className="flex items-center gap-1.5 text-xs font-bold text-white">
                      <span className="w-2 h-2 rounded-full shrink-0" style={{ background: b.color }} />
                      <span className="truncate">{b.name}</span>
                    </div>
                    <div className="text-[10px] text-cyan-300 font-mono-tech mt-0.5">{b.role}</div>
                    <div className="text-[10px] text-slate-400 mt-0.5 leading-snug">{b.desc}</div>
                  </button>
                ))}
              </div>
            </div>
          )}
        </Card>
      )}

      <Card className="bg-slate-900/80">
        <div className="flex items-center justify-between">
          <h4 className="text-xs font-bold uppercase tracking-wider text-cyan-300">
            Mapped Planetary Biomes ({solid.cartography.biomes.length})
          </h4>
          <span className="text-[10px] text-slate-400">Click any biome for top-down survey</span>
        </div>
        <div className="space-y-1.5">
          {solid.cartography.biomes.map((b) => (
            <button
              key={b.id}
              type="button"
              onClick={() => actions.selectBiome(b.id)}
              className={`w-full text-left p-2.5 rounded-lg border transition-all flex items-start justify-between gap-2 ${
                b.id === activeBiome.id
                  ? "bg-cyan-950/35 border-cyan-500/50"
                  : "bg-slate-950/85 hover:bg-slate-800/85 border-slate-800"
              }`}
            >
              <div className="flex items-start gap-2.5">
                <span className="w-3 h-3 rounded-full mt-0.5 shrink-0" style={{ background: b.color }} />
                <div>
                  <div className="text-xs font-bold text-white">
                    {b.name} <span className="font-normal text-slate-400">({b.kind})</span>
                  </div>
                  <div className="text-[11px] text-slate-400 mt-0.5 leading-snug">{b.desc}</div>
                </div>
              </div>
              <div className="text-right font-mono-tech text-[10px] text-slate-300 shrink-0">
                <div>{b.elevation}</div>
                <div className="text-cyan-400 mt-0.5">Top-Down →</div>
              </div>
            </button>
          ))}
        </div>
      </Card>

      <Card className="bg-slate-900/80">
        <div>
          <h4 className="text-xs font-bold uppercase tracking-wider text-amber-400">Lithosphere, Rocks &amp; Named Minerals</h4>
          <p className="text-[11px] text-slate-400 mt-0.5">
            {solid.geology.crustRegime} • {solid.geology.tectonics}
          </p>
        </div>

        <div className="space-y-1.5">
          <div className="text-[11px] font-semibold text-slate-300">Rock Formations</div>
          {solid.geology.rocks.map((rk) => (
            <div key={rk.name} className="bg-slate-950/80 border border-slate-800/80 rounded-lg p-2.5">
              <div className="flex items-center justify-between text-xs">
                <span className="font-bold text-white">{rk.name}</span>
                <span className="text-[10px] font-mono-tech px-1.5 py-0.5 rounded bg-slate-800 text-slate-300">
                  {rk.class} • Porosity {rk.porosity}
                </span>
              </div>
              <p className="text-[11px] text-slate-400 mt-0.5">{rk.description}</p>
            </div>
          ))}
        </div>

        <div className="space-y-1.5">
          <div className="text-[11px] font-semibold text-slate-300">
            Indigenous Minerals ({solid.geology.minerals.length})
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
            {solid.geology.minerals.map((m) => (
              <div key={m.vernacularName} className="bg-slate-950/90 border border-slate-800 rounded-lg p-2.5 space-y-1">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold text-amber-300 flex items-center gap-1.5">
                    <span className="w-2.5 h-2.5 rounded-sm rotate-45 inline-block" style={{ background: m.color }} />
                    {m.vernacularName}
                  </span>
                  <span className="text-[10px] font-mono-tech text-cyan-300">{m.formula}</span>
                </div>
                <div className="text-[10px] text-slate-400">
                  {m.crystalSystem} • {m.luster} • Mohs {m.mohsHardness}
                </div>
                <div className="text-[10px] font-mono-tech text-slate-300">
                  Crustal Share: {m.abundancePct}% • Value: {m.economicValue}/100
                </div>
              </div>
            ))}
          </div>
        </div>
      </Card>

      <Card className="bg-slate-900/80">
        <div className="flex items-start justify-between gap-2">
          <div>
            <h4 className="text-xs font-bold uppercase tracking-wider text-emerald-400">Biosphere Ecology &amp; Trophic Web</h4>
            <p className="text-[11px] text-slate-400">{eco.primaryBiome}</p>
          </div>
          <span className={`text-[10px] px-2 py-0.5 rounded border font-semibold ${eco.statusBadge}`}>{eco.status}</span>
        </div>

        {eco.hasBiosphere ? (
          <>
            <div className="bg-slate-950 border border-slate-800 rounded-xl p-3 space-y-2">
              <div className="flex items-center justify-between text-xs">
                <span className="font-semibold text-slate-200">Observed Environmental Degradation Index</span>
                <span
                  className={`font-mono-tech font-bold ${
                    solid.degradation >= 0.72
                      ? "text-rose-400"
                      : solid.degradation >= 0.42
                        ? "text-amber-300"
                        : "text-emerald-300"
                  }`}
                >
                  {Math.round(solid.degradation * 100)}% {sysCulture ? `(${sysCulture.ethos.name} Impact)` : "(Uninhabited)"}
                </span>
              </div>
              <div className="w-full h-2 rounded-full bg-slate-900 overflow-hidden">
                <div
                  className="h-full rounded-full"
                  style={{
                    width: `${Math.round(solid.degradation * 100)}%`,
                    background:
                      solid.degradation >= 0.72 ? "#f43f5e" : solid.degradation >= 0.42 ? "#f59e0b" : "#10b981",
                  }}
                />
              </div>
              <div className="pt-1 border-t border-slate-800/80 space-y-1">
                {eco.events.map((ev, idx) => (
                  <p
                    key={`${ev}-${idx}`}
                    className={`text-[11px] leading-snug ${
                      solid.degradation >= 0.72
                        ? "text-rose-300"
                        : solid.degradation >= 0.42
                          ? "text-amber-200"
                          : "text-slate-300"
                    }`}
                  >
                    • {ev}
                  </p>
                ))}
              </div>
            </div>

            <div className="space-y-1.5">
              <div className="text-[10px] font-mono-tech uppercase tracking-wider text-rose-400">
                Trophic Level III–IV // Predators
              </div>
              {eco.predators.map((pred, idx) => {
                const pop = idx === 0 ? eco.pred1Pop : eco.pred2Pop;
                return (
                  <div key={`${pred.name}-${idx}`} className="bg-slate-950/90 border border-slate-800 rounded-lg p-2.5 space-y-1">
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-bold text-rose-200">
                        {pred.name} <span className="font-normal text-slate-400">({pred.style})</span>
                      </span>
                      <span className={`font-mono-tech text-[11px] ${pop === 0 ? "text-rose-500 font-bold" : "text-slate-300"}`}>
                        {pop === 0 ? "EXTINCT" : `Pop: ${pop}%`}
                      </span>
                    </div>
                    <p className="text-[11px] text-slate-300">Adaptation: {pred.adaptation}</p>
                    <p className="text-[10px] text-slate-400 font-mono-tech">Preys on: {pred.preysOn}</p>
                  </div>
                );
              })}
            </div>

            <div className="space-y-1.5">
              <div className="text-[10px] font-mono-tech uppercase tracking-wider text-amber-400">
                Trophic Level II // Prey &amp; Primary Consumers
              </div>
              {eco.prey.map((pr, idx) => {
                const pop = idx === 0 ? eco.prey1Pop : eco.prey2Pop;
                return (
                  <div key={`${pr.name}-${idx}`} className="bg-slate-950/90 border border-slate-800 rounded-lg p-2.5 space-y-1">
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-bold text-amber-200">
                        {pr.name} <span className="font-normal text-slate-400">({pr.bodyPlan})</span>
                      </span>
                      <span className={`font-mono-tech text-[11px] ${pop > 110 ? "text-amber-400 font-bold" : "text-slate-300"}`}>
                        Pop: {pop}%{pop > 115 ? " (OVERGRAZING)" : ""}
                      </span>
                    </div>
                    <p className="text-[11px] text-slate-300">Defense: {pr.defense}</p>
                    <p className="text-[10px] text-slate-400 font-mono-tech">Grazes on: {pr.diet}</p>
                  </div>
                );
              })}
            </div>

            <div className="space-y-1.5">
              <div className="text-[10px] font-mono-tech uppercase tracking-wider text-emerald-400">
                Trophic Level I // Primary Producers ({eco.producerPop}% Biomass)
              </div>
              {eco.producers.map((prod, idx) => (
                <div key={`${prod.name}-${idx}`} className="bg-slate-950/90 border border-slate-800 rounded-lg p-2.5">
                  <div className="text-xs font-bold text-emerald-200">
                    {prod.name} <span className="font-normal text-slate-400">({prod.role})</span>
                  </div>
                  <p className="text-[11px] text-slate-300 mt-0.5">{prod.adaptation}</p>
                </div>
              ))}
            </div>
          </>
        ) : (
          <div className="bg-slate-950/80 border border-slate-800 rounded-lg p-3 text-xs text-slate-400">
            This world lacks a surface or subsurface biosphere. Explore habitable worlds in the system to inspect trophic
            webs and ecological status.
          </div>
        )}
      </Card>
    </>
  );
}
