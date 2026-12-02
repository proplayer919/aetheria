import { hashSeed, pick, randFloat, randInt, randRange } from "../lib/prng";
import type {
  ArchitecturalTradition,
  BackgroundStar,
  Culture,
  Currency,
  Ethos,
  GalaxyDetail,
  GalaxyMeta,
  GovernmentStructure,
  Physiology,
  Race,
  Reckoning,
  StarCluster,
  StarSystem,
} from "../types";
import { AlienLanguage } from "../xenology/AlienLanguage";
import { RACE_PALETTES } from "./catalog";
import { generateStarSystem } from "./generateStarSystem";

const galaxyDetailCache = new Map<number, GalaxyDetail>();

interface GovernmentProfile {
  executive: string[];
  elections: string[];
  legislature: string[];
  legislativeProcess: string[];
}

const GOVERNMENT_PROFILES: Record<string, GovernmentProfile> = {
  "Clan Confederation": {
    executive: ["A rotating speaker chosen by the recognized clan councils", "A confederation warden elected for one term by clan delegates"],
    elections: ["Each clan selects its delegates locally; the confederation has no universal ballot.", "Clan councils appoint recallable delegates; no galaxy-wide popular election is held."],
    legislature: ["A council of clan delegates with seats weighted by treaty obligations", "A moot of lineage councils and allied settlement speakers"],
    legislativeProcess: ["Measures pass after each represented clan has recorded consent or a negotiated reservation.", "Delegates seek consensus first; unresolved proposals return to the clans for a binding mandate."],
  },
  "Bureaucratic Star-Hegemony": {
    executive: ["A high prefect appointed from the senior civil service", "A chancellor selected by the ministry board and confirmed by the sector chamber"],
    elections: ["Public elections are limited to local assemblies; central offices are filled by examination and appointment.", "Provincial delegates are elected, while central administrators qualify through civil examinations."],
    legislature: ["A sector chamber of appointed administrators and elected provincial delegates", "A two-tier assembly pairing elected provinces with ministry commissioners"],
    legislativeProcess: ["Bills are reviewed by technical ministries before a chamber vote and executive assent.", "A bill advances through policy review, fiscal audit, chamber debate, and prefectural assent."],
  },
  "Mercantile Void-Guild": {
    executive: ["A first factor elected by the chartered trade houses", "A convener chosen by a ballot of licensed guild members"],
    elections: ["Licensed guild members elect delegates at fixed intervals, with votes weighted by charter class.", "Port and trade-house members elect rotating delegates; unchartered residents have local representation only."],
    legislature: ["A congress of trade houses, port authorities, and bonded settlements", "A charter congress with seats for guilds, ports, and interstellar carriers"],
    legislativeProcess: ["Proposals require a majority of delegates and ratification by affected trade districts.", "Commercial measures need a delegate majority and a separate vote from each affected port authority."],
  },
  "Eusocial Consensus Hive": {
    executive: ["A coordinating node selected by the consensus synod", "A convening voice appointed for each deliberative cycle by the synod"],
    elections: ["There is no individual ballot; each social stratum sends a mandated voice to the synod.", "The hive holds no population-wide elections; functional castes select delegates through internal consensus."],
    legislature: ["A consensus synod representing the hive's specialized castes", "A deliberative lattice of caste delegates and habitat stewards"],
    legislativeProcess: ["Proposals circulate through deliberative cycles until objections are reconciled or the measure is withdrawn.", "Measures proceed only after every affected stratum has answered the proposal and outstanding objections are mediated."],
  },
  "Monastic Archive Technocracy": {
    executive: ["A chief archivist selected by the elected and appointed archive colleges", "A rector elected by the archive convocation from credentialed stewards"],
    elections: ["Archive colleges elect delegates, while technical offices are awarded through peer review.", "Registered scholars elect college delegates; operational posts are selected by qualification panels."],
    legislature: ["A convocation of archive colleges and scientific orders", "A scholarly synod with seats assigned to archive colleges and research orders"],
    legislativeProcess: ["Measures require a cited evidence record, review by relevant orders, and a convocation vote.", "Draft laws are archived with supporting evidence, reviewed by specialist orders, then voted on by the convocation."],
  },
  "Matriarchal Archonate": {
    executive: ["An archon chosen by the matrilineal houses and confirmed by the provincial councils", "A senior archon elected by the house compact for a fixed stewardship"],
    elections: ["Provincial councils elect delegates; the archonate is selected through a house compact rather than a popular ballot.", "Local councils elect representatives, while the archon is chosen by the recognized houses."],
    legislature: ["A chamber of matrilineal houses with elected provincial representatives", "A house chamber paired with a council of elected provincial speakers"],
    legislativeProcess: ["A proposal must receive chamber approval and confirmation from the councils of affected provinces.", "Laws require assent from the house chamber and a recorded majority among affected provincial councils."],
  },
};

const ARCHITECTURE_NAMES = [
  "Resonant Vaults",
  "Suspended Canopy",
  "Fractal Courtyards",
  "Basalt Terraces",
  "Pressure-Sealed Arcologies",
  "Tidal Causeways",
  "Luminous Membrane Halls",
  "Migratory Shellworks",
];
const ARCHITECTURE_MATERIALS = [
  ["silicate ceramic", "woven metal"],
  ["living fiber", "carbon lattice"],
  ["basalt glass", "orecrete"],
  ["ice crystal", "pressure-hardened alloy"],
  ["mineral foam", "recycled hull plate"],
  ["saltstone", "conductive resin"],
  ["light-reactive membrane", "ceramic ribs"],
  ["grown chitin", "flexible composite"],
];
const ARCHITECTURE_FORMS = [
  "interlocking vaulted chambers",
  "elevated dwellings joined by canopy bridges",
  "nested courtyards around shared commons",
  "stepped cliffside terraces",
  "sealed vertical neighborhoods around pressure cores",
  "raised causeways linking flood-safe platforms",
  "tensioned halls around daylight wells",
  "modular shells that can be dismantled and moved",
];
const ARCHITECTURE_MOTIFS = [
  ["spiral ribs", "star charts"],
  ["branching veins", "seed forms"],
  ["repeating polygons", "open courts"],
  ["layered strata", "fracture lines"],
  ["concentric rings", "airlock thresholds"],
  ["wave patterns", "tide marks"],
  ["radiating apertures", "light wells"],
  ["overlapping scales", "journey marks"],
];
const ARCHITECTURE_ADAPTATIONS = [
  "resonant cavities distribute sound through communal spaces",
  "living shade and elevated walkways limit disturbance to the biosphere",
  "courtyards channel seasonal heat and gather scarce water",
  "deep foundations anchor structures across fractured terrain",
  "pressure cells isolate districts while preserving shared transit",
  "raised routes remain usable during tidal and storm surges",
  "translucent roofs diffuse harsh stellar light",
  "movable modules follow migrating resources and seasonal hazards",
];
const ARCHITECTURE_METHODS = [
  "prefabricated ribs are assembled around a central vault",
  "living supports are cultivated around a woven structural lattice",
  "stone blocks are cut to interlock without mortar",
  "terraces are carved in stages and reinforced with local composites",
  "pressure shells are printed in replaceable modular sections",
  "floating foundations are tethered to stable bedrock",
  "membranes are tensioned over a reusable frame",
  "small units are grown, joined, and repaired by household collectives",
];
const CURRENCY_GLYPHS = ["⟐", "⟠", "⧫", "◈", "⟡", "⌬", "⎔", "⧗", "⟁", "⌑", "⌘", "⍟", "⊙", "✧", "⧉", "⧖"];
const CURRENCY_SUFFIXES = ["mark", "credit", "seal", "unit", "scrip", "standard", "crown", "bond"];

function generateGovernmentStructure(government: string, seed: number): GovernmentStructure {
  const profile = GOVERNMENT_PROFILES[government];
  if (!profile) throw new Error(`Missing government profile for ${government}`);
  return {
    executive: pick(profile.executive, seed, 10),
    elections: pick(profile.elections, seed, 11),
    legislature: pick(profile.legislature, seed, 12),
    legislativeProcess: pick(profile.legislativeProcess, seed, 13),
    relatedCultureIds: [],
  };
}

function generateArchitecture(seed: number): ArchitecturalTradition {
  const styleIndex = randInt(seed, 10, 0, ARCHITECTURE_NAMES.length - 1);
  return {
    name: ARCHITECTURE_NAMES[styleIndex],
    materials: ARCHITECTURE_MATERIALS[styleIndex],
    forms: ARCHITECTURE_FORMS[styleIndex],
    motifs: ARCHITECTURE_MOTIFS[styleIndex],
    environmentalAdaptation: ARCHITECTURE_ADAPTATIONS[styleIndex],
    constructionMethod: ARCHITECTURE_METHODS[styleIndex],
  };
}

function generateCurrencies(seed: number, cultures: Culture[]): Currency[] {
  if (cultures.length === 0) return [];
  const currencyCount = Math.max(2, Math.floor(cultures.length / 3));
  const cultureGroups = Array.from({ length: currencyCount }, () => [] as number[]);

  for (const culture of cultures) {
    const currencyId = Math.min(
      currencyCount - 1,
      Math.floor((culture.id * currencyCount) / cultures.length),
    );
    culture.currencyId = currencyId;
    cultureGroups[currencyId].push(culture.id);
  }

  const currencies: Currency[] = cultureGroups.map((cultureIds, id) => {
    const issuer = cultures[cultureIds[0]];
    const symbolCount = CURRENCY_GLYPHS.length;
    const symbol = `${CURRENCY_GLYPHS[id % symbolCount]}${CURRENCY_GLYPHS[Math.floor(id / symbolCount) % symbolCount]}`;
    return {
      id,
      name: `${issuer.language.compound("trade", "mark", 9300 + id)} ${CURRENCY_SUFFIXES[id % CURRENCY_SUFFIXES.length]}`,
      symbol,
      cultureIds,
      exchangeRates: [],
    };
  });
  const baseValues = currencies.map((currency) =>
    randRange(hashSeed(seed, 9400 + currency.id), 1, 0.2, 8),
  );

  for (const currency of currencies) {
    currency.exchangeRates = currencies
      .filter((other) => other.id !== currency.id)
      .map((other) => ({
        currencyId: other.id,
        unitsPerUnit: Math.round((baseValues[currency.id] / baseValues[other.id]) * 1_000_000) / 1_000_000,
      }));
  }
  return currencies;
}

function generateReckonings(seed: number, cultures: Culture[]): Reckoning[] {
  if (cultures.length === 0) {
    return [{
      id: 0,
      name: "Galactic Standard Reckoning",
      cultureIds: [],
      measuredBy: "a shared pulsar-synchronized standard day",
      daysPerYear: 365.25,
      epochOffsetDays: 0,
    }];
  }

  const reckoningCount = cultures.length >= 4
    ? Math.max(2, Math.floor(cultures.length / 3))
    : 1;
  const cultureGroups = Array.from({ length: reckoningCount }, () => [] as number[]);

  for (const culture of cultures) {
    const reckoningId = Math.min(
      reckoningCount - 1,
      Math.floor((culture.id * reckoningCount) / cultures.length),
    );
    culture.reckoningId = reckoningId;
    cultureGroups[reckoningId].push(culture.id);
  }

  return cultureGroups.map((cultureIds, id) => {
    const issuer = cultures[cultureIds[0]];
    const reckoningSeed = hashSeed(seed, 9500 + id);
    const daysPerYear = Math.round(randRange(reckoningSeed, 1, 320, 420) * 100) / 100;
    const epochOffsetDays = randInt(hashSeed(seed, 9600 + id), 1, -100_000, 100_000);
    const offsetDescription = epochOffsetDays < 0
      ? `${Math.abs(epochOffsetDays)} standard days before`
      : `${epochOffsetDays} standard days after`;
    return {
      id,
      name: `${issuer.language.compound("time", "cycle", 9700 + id)} Reckoning`,
      cultureIds,
      measuredBy: `a mean orbital cycle of ${daysPerYear.toFixed(2)} standard days, synchronized against pulsar timing; the year zero boundary falls ${offsetDescription} the shared galactic epoch`,
      daysPerYear,
      epochOffsetDays,
    };
  });
}

export function clearGalaxyCache(): void {
  galaxyDetailCache.clear();
}

function generateStarClusters(galaxySeed: number, systems: StarSystem[]): StarCluster[] {
  const candidates = systems
    .map((system) => ({
      system,
      density: systems.filter((other) =>
        Math.hypot(system.x - other.x, system.y - other.y) <= 48,
      ).length,
      tieBreaker: hashSeed(galaxySeed, 8100 + system.id),
    }))
    .sort((left, right) =>
      right.density - left.density || left.tieBreaker - right.tieBreaker,
    );
  const selected: StarSystem[] = [];
  const clusters: StarCluster[] = [];

  for (let clusterId = 0; clusterId < 24; clusterId++) {
    const unused = candidates.filter(({ system }) =>
      !selected.some((chosen) => chosen.id === system.id),
    );
    const candidate = unused.find(({ system }) =>
      selected.every((chosen) => Math.hypot(chosen.x - system.x, chosen.y - system.y) >= 54),
    ) ?? unused[0];
    if (!candidate) break;

    const { system } = candidate;
    selected.push(system);
    const clusterSeed = hashSeed(galaxySeed, 8000 + clusterId);
    const isGlobular = clusterId < 9;
    clusters.push({
      type: isGlobular ? "Globular Cluster" : "Open H-II Nebula Cluster",
      x: system.x,
      y: system.y,
      radius: isGlobular ? randRange(clusterSeed, 3, 22, 36) : randRange(clusterSeed, 3, 28, 48),
      seed: clusterSeed,
    });
  }

  return clusters;
}

export function generateGalaxyDetail(galaxyMeta: GalaxyMeta): GalaxyDetail {
  const cached = galaxyDetailCache.get(galaxyMeta.seed);
  if (cached) return cached;

  const gSeed = galaxyMeta.seed;
  const galWorldRadius = 620;

  const raceCount = randInt(gSeed, 20, 4, 6);
  const races: Race[] = [];
  const cultures: Culture[] = [];

  const bodyPlans = [
    "Hexapodal Carapace",
    "Bilateral Avian-Saurian",
    "Radial Cephalopoid",
    "Quadrupedal Centauroid",
    "Bipedal Litho-Derm",
    "Serpentine Finned",
  ];
  const symmetries = ["Bilateral", "Trilateral", "Pentameral", "Biradial"];
  const respirations = ["Oxygen-Hemocyanin", "Oxygen-Hemoglobin", "Methane-Sulfur", "Chlorine-Silane"];
  const sensoryModes = [
    "Tetrachromatic Vision & Electroreception",
    "Echolocation & Infrared Pits",
    "Chemoreceptive Antennae & Magnetoreception",
    "Polarized UV Vision & Seismic Lateral Line",
  ];
  const vocalTracts: Array<{ type: string; hasLips: boolean; wave: OscillatorType; pitch: number }> = [
    { type: "Syrinx & Resonant Air Sacs", hasLips: false, wave: "triangle", pitch: 230 },
    { type: "Dual Glottal Folds & Labial Velum", hasLips: true, wave: "sawtooth", pitch: 125 },
    { type: "Chitinous Stridulator & Spiracles", hasLips: false, wave: "square", pitch: 310 },
    { type: "Tympanic Mantle Membrane", hasLips: true, wave: "sine", pitch: 155 },
  ];

  const ethosTypes: Ethos[] = [
    {
      name: "Extractive",
      desc: "Prioritizes rapid heavy-metal mining, mega-engineering, and orbital smelting regardless of biosphere toll.",
      degradationMult: 1.45,
      badge: "text-rose-300 bg-rose-500/15 border-rose-500/30",
    },
    {
      name: "Symbiotic",
      desc: "Integrates living bio-architecture with native ecosystems, actively remediating toxic runoff and preserving apex predators.",
      degradationMult: 0.22,
      badge: "text-emerald-300 bg-emerald-500/15 border-emerald-500/30",
    },
    {
      name: "Agrarian-Transformative",
      desc: "Reshapes continental watersheds into vast terraced bio-farms; low chemical pollution but high habitat fragmentation.",
      degradationMult: 0.85,
      badge: "text-amber-300 bg-amber-500/15 border-amber-500/30",
    },
    {
      name: "Techno-Ascetic",
      desc: "Concentrates population in subterranean arcologies to minimize surface footprint while harvesting orbital solar energy.",
      degradationMult: 0.4,
      badge: "text-cyan-300 bg-cyan-500/15 border-cyan-500/30",
    },
  ];

  const govTypes = [
    "Clan Confederation",
    "Bureaucratic Star-Hegemony",
    "Mercantile Void-Guild",
    "Eusocial Consensus Hive",
    "Monastic Archive Technocracy",
    "Matriarchal Archonate",
  ];

  for (let rIdx = 0; rIdx < raceCount; rIdx++) {
    const rSeed = hashSeed(gSeed, 300 + rIdx);
    const palette = RACE_PALETTES[rIdx % RACE_PALETTES.length];
    const vTract = pick(vocalTracts, rSeed, 1);

    const physiology: Physiology = {
      bodyPlan: pick(bodyPlans, rSeed, 2),
      symmetry: pick(symmetries, rSeed, 3),
      respiration: pick(respirations, rSeed, 4),
      senses: pick(sensoryModes, rSeed, 5),
      vocalTract: vTract.type,
      hasLips: vTract.hasLips,
      vocalWave: vTract.wave,
      basePitchHz: vTract.pitch + randInt(rSeed, 6, -25, 35),
      lifespanYears: randInt(rSeed, 7, 55, 420),
      idealGravityG: +randRange(rSeed, 8, 0.55, 1.65).toFixed(2),
    };

    const protoLang = new AlienLanguage(hashSeed(rSeed, 99), physiology, 0, null);
    const raceName = protoLang.compound("ancestor", "star", 10);

    const angle = (rIdx / raceCount) * Math.PI * 2 + randRange(rSeed, 11, -0.32, 0.32);
    const dist = randRange(rSeed, 12, 165, 460);
    const cradleX = Math.cos(angle) * dist;
    const cradleY = Math.sin(angle) * dist * galaxyMeta.tilt;

    const raceObj: Race = {
      id: rIdx,
      seed: rSeed,
      name: raceName,
      palette,
      physiology,
      protoLanguage: protoLang,
      cradleX,
      cradleY,
      influenceRadius: randRange(rSeed, 13, 195, 310),
      cultureIds: [],
      systemCount: 0,
      homeSystemId: null,
      homePlanetId: null,
    };

    const numCultures = randInt(rSeed, 14, 1, 3);
    for (let cIdx = 0; cIdx < numCultures; cIdx++) {
      const cSeed = hashSeed(rSeed, 700 + cIdx);
      const isAncestral = cIdx === 0;
      const lang = isAncestral ? protoLang : new AlienLanguage(protoLang.seed, physiology, cSeed, protoLang);

      const ethos = pick(ethosTypes, cSeed, 1);
      const gov = pick(govTypes, cSeed, 2);
      const industrialLevel = +randRange(cSeed, 3, 0.24, 0.88).toFixed(2);
      const cultureName = lang.compound(isAncestral ? "home" : "new", isAncestral ? "clan" : "empire", 20 + cIdx);

      const cAngle = angle + (cIdx - 0.5) * 0.65;
      const cDist = dist + (isAncestral ? 0 : randRange(cSeed, 4, 65, 145));

      const cultureObj: Culture = {
        id: cultures.length,
        seed: cSeed,
        raceId: rIdx,
        raceName,
        palette,
        name: cultureName,
        isAncestral,
        government: gov,
        governmentStructure: generateGovernmentStructure(gov, cSeed),
        architecture: generateArchitecture(cSeed),
        currencyId: -1,
        reckoningId: -1,
        ethos,
        industrialLevel,
        language: lang,
        centerX: Math.cos(cAngle) * cDist,
        centerY: Math.sin(cAngle) * cDist * galaxyMeta.tilt,
        systemIds: [],
      };

      raceObj.cultureIds.push(cultureObj.id);
      cultures.push(cultureObj);
    }

    races.push(raceObj);
  }

  for (const culture of cultures) {
    const related = cultures
      .filter((candidate) => candidate.id !== culture.id)
      .sort((left, right) => {
        const score = (candidate: Culture) =>
          Number(candidate.raceId === culture.raceId) * 2 +
          Number(candidate.government === culture.government);
        return score(right) - score(left) || left.id - right.id;
      });
    culture.governmentStructure.relatedCultureIds = related.slice(0, 4).map((candidate) => candidate.id);
  }
  const currencies = generateCurrencies(gSeed, cultures);
  const reckonings = generateReckonings(gSeed, cultures);

  const starField: BackgroundStar[] = [];
  const bgStarColors = ["#9bb0ff", "#cad7ff", "#f8f7ff", "#fff4ea", "#ffd2a1", "#ffcc6f"];
  for (let i = 0; i < 4200; i++) {
    const stSeed = hashSeed(gSeed, 20000 + i);
    let sx = 0;
    let sy = 0;
    if (galaxyMeta.morphology.includes("Spiral")) {
      const isBulge = randFloat(stSeed, 1) < 0.2;
      if (isBulge) {
        const rad = Math.pow(randFloat(stSeed, 2), 1.55) * 145;
        const ang = randRange(stSeed, 3, 0, Math.PI * 2);
        sx = Math.cos(ang) * rad;
        sy = Math.sin(ang) * rad * galaxyMeta.tilt;
      } else {
        const armIdx = i % Math.max(1, galaxyMeta.armCount);
        const t = Math.pow(randFloat(stSeed, 2), 0.72);
        const r = 45 + t * (galWorldRadius - 45);
        const spiralTwist = t * 4.1 + armIdx * ((Math.PI * 2) / Math.max(1, galaxyMeta.armCount));
        const scatter = randRange(stSeed, 3, -0.45, 0.45) * (1 - t * 0.25);
        sx = Math.cos(spiralTwist + scatter) * r;
        sy = Math.sin(spiralTwist + scatter) * r * galaxyMeta.tilt;
      }
    } else if (galaxyMeta.morphology === "Elliptical") {
      const r = Math.pow(randFloat(stSeed, 2), 1.65) * galWorldRadius;
      const ang = randRange(stSeed, 3, 0, Math.PI * 2);
      sx = Math.cos(ang) * r;
      sy = Math.sin(ang) * r * 0.78;
    } else {
      const clump = hashSeed(gSeed, i % 7);
      const cx = randRange(clump, 1, -340, 340);
      const cy = randRange(clump, 2, -260, 260);
      sx = cx + randRange(stSeed, 3, -190, 190);
      sy = cy + randRange(stSeed, 4, -190, 190);
    }

    starField.push({
      x: sx,
      y: sy,
      size: randFloat(stSeed, 5) > 0.85 ? 1.8 : 1.1,
      color: pick(bgStarColors, stSeed, 6),
      alpha: randRange(stSeed, 7, 0.25, 0.85),
    });
  }

  const systems: StarSystem[] = [];
  const totalSystems = 220;

  for (let sIdx = 0; sIdx < totalSystems; sIdx++) {
    const sSeed = hashSeed(gSeed, 5000 + sIdx);
    let sx = 0;
    let sy = 0;
    let region = "Galactic Disk";

    if (sIdx < raceCount) {
      const r = races[sIdx];
      sx = r.cradleX;
      sy = r.cradleY;
      region = "Cradle Sector";
    } else if (galaxyMeta.morphology.includes("Spiral")) {
      const isBulge = randFloat(sSeed, 1) < 0.16;
      if (isBulge) {
        const rad = Math.pow(randFloat(sSeed, 2), 1.4) * 130;
        const ang = randRange(sSeed, 3, 0, Math.PI * 2);
        sx = Math.cos(ang) * rad;
        sy = Math.sin(ang) * rad * galaxyMeta.tilt;
        region = "Galactic Bulge";
      } else {
        const armIdx = sIdx % Math.max(1, galaxyMeta.armCount);
        const t = Math.pow(randFloat(sSeed, 2), 0.72);
        const r = 55 + t * (galWorldRadius - 75);
        const spiralTwist = t * 4.1 + armIdx * ((Math.PI * 2) / Math.max(1, galaxyMeta.armCount));
        const scatter = randRange(sSeed, 3, -0.35, 0.35) * (1 - t * 0.3);
        sx = Math.cos(spiralTwist + scatter) * r;
        sy = Math.sin(spiralTwist + scatter) * r * galaxyMeta.tilt;
        region = `Spiral Arm ${armIdx + 1}`;
      }
    } else if (galaxyMeta.morphology === "Elliptical") {
      const r = Math.pow(randFloat(sSeed, 2), 1.55) * (galWorldRadius - 40);
      const ang = randRange(sSeed, 3, 0, Math.PI * 2);
      sx = Math.cos(ang) * r;
      sy = Math.sin(ang) * r * 0.78;
      region = "Spheroid Halo";
    } else {
      const clump = hashSeed(gSeed, sIdx % 6);
      const cx = randRange(clump, 1, -320, 320);
      const cy = randRange(clump, 2, -250, 250);
      sx = cx + randRange(sSeed, 3, -170, 170);
      sy = cy + randRange(sSeed, 4, -170, 170);
      region = "Starburst Knot";
    }

    let assignedCulture: Culture | null = null;
    let minDist = Infinity;
    if (sIdx < raceCount) {
      assignedCulture = cultures.find((c) => c.raceId === sIdx && c.isAncestral) || null;
    } else {
      for (const c of cultures) {
        const race = races[c.raceId];
        const d = Math.hypot(sx - c.centerX, sy - c.centerY);
        if (d <= race.influenceRadius && d < minDist) {
          minDist = d;
          assignedCulture = c;
        }
      }
    }

    const metallicity = region === "Galactic Bulge" ? randRange(sSeed, 5, 0.85, 1.35) : randRange(sSeed, 5, 0.45, 1.15);

    const sys = generateStarSystem(sIdx, sSeed, sx, sy, region, metallicity, assignedCulture, sIdx < raceCount);

    if (assignedCulture && sys.cultureId !== null) {
      assignedCulture.systemIds.push(sIdx);
      races[assignedCulture.raceId].systemCount++;
      if (sIdx < raceCount) {
        races[assignedCulture.raceId].homeSystemId = sIdx;
        const homeP =
          sys.planets.find((p) => p.hasBiosphere && !p.isBelt) || sys.planets.find((p) => !p.isBelt) || sys.planets[0];
        races[assignedCulture.raceId].homePlanetId = homeP ? homeP.id : 0;
      }
    }

    systems.push(sys);
  }

  const clusters = generateStarClusters(gSeed, systems);

  const detail: GalaxyDetail = {
    meta: galaxyMeta,
    worldRadius: galWorldRadius,
    races,
    cultures,
    currencies,
    reckonings,
    starField,
    systems,
    clusters,
  };

  if (galaxyDetailCache.size > 16) {
    const oldest = galaxyDetailCache.keys().next().value;
    if (oldest !== undefined) galaxyDetailCache.delete(oldest);
  }
  galaxyDetailCache.set(galaxyMeta.seed, detail);
  return detail;
}
