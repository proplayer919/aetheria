import { hashSeed, pick, randFloat, randInt, randRange } from "../lib/prng";
import type {
  BackgroundStar,
  Culture,
  Ethos,
  GalaxyDetail,
  GalaxyMeta,
  Physiology,
  Race,
  StarCluster,
  StarSystem,
} from "../types";
import { AlienLanguage } from "../xenology/AlienLanguage";
import { RACE_PALETTES } from "./catalog";
import { generateStarSystem } from "./generateStarSystem";

const galaxyDetailCache = new Map<number, GalaxyDetail>();

export function clearGalaxyCache(): void {
  galaxyDetailCache.clear();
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

    if (assignedCulture) {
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

  const clusters: StarCluster[] = [];
  for (let cl = 0; cl < 24; cl++) {
    const clSeed = hashSeed(gSeed, 8000 + cl);
    const isGlobular = cl < 9;
    const r = isGlobular ? randRange(clSeed, 1, 240, galWorldRadius * 0.95) : randRange(clSeed, 1, 95, galWorldRadius * 0.78);
    const ang = randRange(clSeed, 2, 0, Math.PI * 2);
    clusters.push({
      type: isGlobular ? "Globular Cluster" : "Open H-II Nebula Cluster",
      x: Math.cos(ang) * r,
      y: Math.sin(ang) * r * galaxyMeta.tilt,
      radius: isGlobular ? randRange(clSeed, 3, 22, 36) : randRange(clSeed, 3, 28, 48),
      seed: clSeed,
    });
  }

  const detail: GalaxyDetail = {
    meta: galaxyMeta,
    worldRadius: galWorldRadius,
    races,
    cultures,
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
