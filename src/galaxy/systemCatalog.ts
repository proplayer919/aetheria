import { hashSeed, randFloat, randRange } from "../lib/prng";
import { galaxyDensityAt, galaxyRegionAt } from "../physics/galaxy";
import { meanMultiplicity, multiplicityProbabilities, sampleStar } from "../physics/stars";
import type { Culture, GalaxyDetail, GalaxyMeta, Race, StarSystem } from "../types";
import { generateStarSystem } from "./generateStarSystem";

const MAX_CATALOG_DEPTH = 24;
const LEAF_THRESHOLD = 64;
const NODE_CACHE_LIMIT = 4096;
const SYSTEM_CACHE_LIMIT = 512;

export interface CatalogNode {
  x: number;
  y: number;
  half: number;
  count: number;
  depth: number;
  path: number[];
  startId: number;
}

// The spec's stub sketch used `starColor: number` as a palette index. The live
// `Star.color` field is a CSS hex string, so the stub carries the same string.
// This keeps the stub contract directly comparable to the resolved star.
export interface SystemStub {
  systemId: number;
  x: number;
  y: number;
  starColor: string;
  starCount: number;
  isCradleCandidate: boolean;
  isCompactCandidate: boolean;
}

export interface CatalogView {
  centreX: number;
  centreY: number;
  halfWidth: number;
  halfHeight: number;
  zoom: number;
  budget: number;
}

export interface SystemCatalog {
  readonly total: number;
  readonly root: CatalogNode;
  regionAt(x: number, y: number): string;
  cultureAt(x: number, y: number): number | null;
  countInRadius(x: number, y: number, radius: number): number;
  idsInRadius(x: number, y: number, radius: number, limit: number, seed: number): number[];
  stub(systemId: number): SystemStub | null;
  resolveSystem(systemId: number): StarSystem | null;
  systemsInView(view: CatalogView): SystemStub[];
  sample(count: number, seed?: number): number[];
  nearestSystems(
    x: number,
    y: number,
    limit: number,
    maxRadius: number,
    predicate?: (system: StarSystem) => boolean,
  ): number[];
}

const catalogRegistry = new Map<number, SystemCatalog>();

export function clearSystemCatalogCache(): void {
  catalogRegistry.clear();
}

function hashPath(path: number[]): number {
  let h = 2166136261;
  for (let i = 0; i < path.length; i++) {
    h = hashSeed(h, path[i] + 1);
  }
  return h;
}

function largestRemainderSplit(total: number, weights: number[]): number[] {
  if (total <= 0) return [0, 0, 0, 0];
  let sum = weights[0] + weights[1] + weights[2] + weights[3];
  const w = sum > 0 ? weights : [1, 1, 1, 1];
  if (sum <= 0) sum = 4;

  const exact = w.map((v) => (v / sum) * total);
  const floors = exact.map((v) => Math.floor(v));
  let remainder = total - (floors[0] + floors[1] + floors[2] + floors[3]);

  const order = [0, 1, 2, 3].sort((a, b) => (exact[b] - floors[b]) - (exact[a] - floors[a]));
  for (let i = 0; i < remainder; i++) {
    floors[order[i % 4]]++;
  }
  return floors;
}

function circleRectOverlapFraction(
  cx: number,
  cy: number,
  r: number,
  rx: number,
  ry: number,
  half: number,
): number {
  const minX = rx - half;
  const maxX = rx + half;
  const minY = ry - half;
  const maxY = ry + half;

  const closestX = Math.max(minX, Math.min(cx, maxX));
  const closestY = Math.max(minY, Math.min(cy, maxY));
  const minDistSq = (cx - closestX) ** 2 + (cy - closestY) ** 2;
  if (minDistSq > r * r) return 0; // completely outside

  const farX = Math.abs(cx - rx) + half;
  const farY = Math.abs(cy - ry) + half;
  if (farX * farX + farY * farY <= r * r) return 1; // completely inside

  return 0.5; // straddles boundary
}

export function createSystemCatalog(input: {
  meta: GalaxyMeta;
  worldRadius: number;
  races: Race[];
  cultures: Culture[];
}): SystemCatalog {
  const { meta, worldRadius, races, cultures } = input;
  const meanMult = meanMultiplicity({
    morphology: meta.morphology,
    ageGyr: meta.ageGyr,
    metallicity: meta.metallicity,
  });
  const total = Math.max(1, Math.round((meta.starCountBillions * 1_000_000_000) / meanMult));
  const root: CatalogNode = {
    x: 0,
    y: 0,
    half: worldRadius * 1.05,
    count: total,
    depth: 0,
    path: [],
    startId: 0,
  };

  const nodeCache = new Map<string, CatalogNode>();
  const systemCache = new Map<number, StarSystem>();

  const densityProfile = {
    morphology: meta.morphology,
    armCount: meta.armCount,
    tilt: meta.tilt,
    worldRadius,
  };

  function cacheNode(key: string, node: CatalogNode): void {
    if (nodeCache.size >= NODE_CACHE_LIMIT) {
      const oldest = nodeCache.keys().next().value;
      if (oldest !== undefined) nodeCache.delete(oldest);
    }
    nodeCache.set(key, node);
  }

  function childrenOf(node: CatalogNode): CatalogNode[] {
    const qHalf = node.half * 0.5;
    const offsets: Array<[number, number]> = [
      [-qHalf, -qHalf],
      [qHalf, -qHalf],
      [-qHalf, qHalf],
      [qHalf, qHalf],
    ];
    const weights = offsets.map(([dx, dy]) => galaxyDensityAt(densityProfile, node.x + dx, node.y + dy));
    const counts = largestRemainderSplit(node.count, weights);

    const children: CatalogNode[] = [];
    let runningStart = node.startId;
    for (let q = 0; q < 4; q++) {
      const childPath = [...node.path, q];
      const key = childPath.join(".");
      let child = nodeCache.get(key);
      if (!child) {
        child = {
          x: node.x + offsets[q][0],
          y: node.y + offsets[q][1],
          half: qHalf,
          count: counts[q],
          depth: node.depth + 1,
          path: childPath,
          startId: runningStart,
        };
        cacheNode(key, child);
      }
      children.push(child);
      runningStart += counts[q];
    }
    return children;
  }

  function isLeaf(node: CatalogNode): boolean {
    return node.count <= LEAF_THRESHOLD || node.depth >= MAX_CATALOG_DEPTH;
  }

  function findLeaf(systemId: number): CatalogNode | null {
    if (systemId < 0 || systemId >= total || !Number.isInteger(systemId)) return null;
    let node = root;
    while (!isLeaf(node)) {
      const children = childrenOf(node);
      let next: CatalogNode | null = null;
      for (const child of children) {
        if (systemId >= child.startId && systemId < child.startId + child.count) {
          next = child;
          break;
        }
      }
      if (!next) return null;
      node = next;
    }
    return node;
  }

  function slotCoordsAndSeed(leaf: CatalogNode, systemId: number): { x: number; y: number; seed: number } {
    const pathHash = hashPath(leaf.path);
    const localIndex = systemId - leaf.startId;
    const seed = hashSeed(meta.seed, hashSeed(pathHash, localIndex));

    if (leaf.count <= LEAF_THRESHOLD && localIndex > 0) {
      const minSep = (leaf.half * 2) / Math.max(4, Math.sqrt(leaf.count) * 2.5);
      for (let attempt = 0; attempt < 4; attempt++) {
        const ax = leaf.x + randRange(seed, 10 + attempt * 2, -leaf.half * 0.94, leaf.half * 0.94);
        const ay = leaf.y + randRange(seed, 11 + attempt * 2, -leaf.half * 0.94, leaf.half * 0.94);
        let tooClose = false;
        for (let prev = 0; prev < localIndex; prev++) {
          const pSeed = hashSeed(meta.seed, hashSeed(pathHash, prev));
          const px = leaf.x + randRange(pSeed, 10, -leaf.half * 0.94, leaf.half * 0.94);
          const py = leaf.y + randRange(pSeed, 11, -leaf.half * 0.94, leaf.half * 0.94);
          if (Math.hypot(ax - px, ay - py) < minSep) {
            tooClose = true;
            break;
          }
        }
        if (!tooClose || attempt === 3) {
          return { x: ax, y: ay, seed };
        }
      }
    }

    const x = leaf.x + randRange(seed, 10, -leaf.half * 0.94, leaf.half * 0.94);
    const y = leaf.y + randRange(seed, 11, -leaf.half * 0.94, leaf.half * 0.94);
    return { x, y, seed };
  }

  function regionAt(x: number, y: number): string {
    return galaxyRegionAt(densityProfile, x, y);
  }

  function cultureAt(x: number, y: number): number | null {
    let bestId: number | null = null;
    let bestDist = Infinity;
    for (const c of cultures) {
      const race = races[c.raceId];
      if (!race) continue;
      const d = Math.hypot(x - c.centerX, y - c.centerY);
      if (d <= race.influenceRadius) {
        if (d < bestDist || (d === bestDist && (bestId === null || c.id < bestId))) {
          bestDist = d;
          bestId = c.id;
        }
      }
    }
    return bestId;
  }

  function systemMetallicity(region: string): number {
    const factor = region === "Galactic Bulge" ? 1.18 : region === "Spheroid Halo" ? 0.85 : 1.0;
    return Math.max(0.1, Math.min(2.5, +(meta.metallicity * factor).toFixed(3)));
  }

  function stub(systemId: number): SystemStub | null {
    const leaf = findLeaf(systemId);
    if (!leaf) return null;
    const { x, y, seed } = slotCoordsAndSeed(leaf, systemId);
    const region = regionAt(x, y);
    const met = systemMetallicity(region);
    const systemAgeGyr = +(region === "Galactic Bulge" ? randRange(seed, 11, 8.5, 12.6) : randRange(seed, 11, 1.4, 9.2)).toFixed(2);
    const multProbs = multiplicityProbabilities(
      meanMultiplicity({
        morphology: region === "Spheroid Halo" ? "Elliptical" : "Spiral",
        ageGyr: systemAgeGyr,
        metallicity: met,
      }),
    );
    const multRoll = randFloat(seed, 10);
    const starCount = multRoll < multProbs.single ? 1 : multRoll < multProbs.single + multProbs.binary ? 2 : 3;
    const primary = sampleStar(hashSeed(seed, 20), met, systemAgeGyr);
    const isCradleCandidate = races.some((r) => r.homeSystemId === systemId);
    const isCompactCandidate = primary.massSolar >= 8 || primary.luminosityClass === "D";

    return {
      systemId,
      x,
      y,
      starColor: primary.color,
      starCount,
      isCradleCandidate,
      isCompactCandidate,
    };
  }

  function resolveSystem(systemId: number): StarSystem | null {
    const cached = systemCache.get(systemId);
    if (cached) {
      systemCache.delete(systemId);
      systemCache.set(systemId, cached);
      return cached;
    }

    const leaf = findLeaf(systemId);
    if (!leaf) return null;
    const { x, y, seed } = slotCoordsAndSeed(leaf, systemId);
    const region = regionAt(x, y);
    const cultureId = cultureAt(x, y);
    const culture = cultureId !== null ? cultures[cultureId] ?? null : null;
    const met = systemMetallicity(region);
    const sys = generateStarSystem(systemId, seed, x, y, region, met, culture, false);

    if (systemCache.size >= SYSTEM_CACHE_LIMIT) {
      const oldest = systemCache.keys().next().value;
      if (oldest !== undefined) systemCache.delete(oldest);
    }
    systemCache.set(systemId, sys);
    return sys;
  }

  function pickNodeRepresentatives(node: CatalogNode, maxCount: number): SystemStub[] {
    if (node.count <= 0) return [];
    const candidates: SystemStub[] = [];
    const step = Math.max(1, Math.floor(node.count / 9));
    for (let offset = 0; offset < node.count && candidates.length < 9; offset += step) {
      const s = stub(node.startId + offset);
      if (s) candidates.push(s);
    }
    candidates.sort((a, b) => {
      const score = (s: SystemStub) => (s.isCradleCandidate ? 4 : 0) + (s.isCompactCandidate ? 2 : 0);
      return score(b) - score(a) || a.systemId - b.systemId;
    });
    return candidates.slice(0, maxCount);
  }

  function systemsInView(view: CatalogView): SystemStub[] {
    const depthTarget = Math.min(
      MAX_CATALOG_DEPTH,
      Math.max(0, Math.floor(Math.log2(Math.max(1, view.zoom))) + 2),
    );
    const minX = view.centreX - view.halfWidth;
    const maxX = view.centreX + view.halfWidth;
    const minY = view.centreY - view.halfHeight;
    const maxY = view.centreY + view.halfHeight;
    const pxPerUnit = 400 / Math.max(1, view.halfWidth);

    const result: SystemStub[] = [];
    const seen = new Set<number>();
    const stack: CatalogNode[] = [root];

    while (stack.length > 0 && result.length < view.budget) {
      const node = stack.pop()!;
      if (node.count <= 0) continue;
      if (
        node.x + node.half < minX ||
        node.x - node.half > maxX ||
        node.y + node.half < minY ||
        node.y - node.half > maxY
      ) {
        continue;
      }

      const projectedHalfPx = node.half * pxPerUnit;
      if (isLeaf(node)) {
        for (let i = 0; i < node.count && result.length < view.budget; i++) {
          const s = stub(node.startId + i);
          if (s && !seen.has(s.systemId)) {
            if (s.x >= minX && s.x <= maxX && s.y >= minY && s.y <= maxY) {
              seen.add(s.systemId);
              result.push(s);
            }
          }
        }
      } else if (node.depth >= depthTarget || projectedHalfPx < 6) {
        const reps = pickNodeRepresentatives(node, 3);
        for (const s of reps) {
          if (!seen.has(s.systemId) && result.length < view.budget) {
            seen.add(s.systemId);
            result.push(s);
          }
        }
      } else {
        // Include the parent's representatives so a representative visible at a
        // coarser zoom stays visible when the same node is subdivided.
        if (node.depth > 0 && result.length < view.budget) {
          for (const anchor of pickNodeRepresentatives(node, 3)) {
            if (seen.has(anchor.systemId) || result.length >= view.budget) continue;
            if (anchor.x < minX || anchor.x > maxX || anchor.y < minY || anchor.y > maxY) continue;
            seen.add(anchor.systemId);
            result.push(anchor);
          }
        }
        const children = childrenOf(node);
        for (let q = children.length - 1; q >= 0; q--) {
          stack.push(children[q]);
        }
      }
    }

    return result;
  }

  function sample(count: number, seed = meta.seed): number[] {
    const n = Math.max(0, Math.min(total, count));
    if (n === 0) return [];
    const ids: number[] = [];
    const used = new Set<number>();
    for (let i = 0; i < n; i++) {
      const start = Math.floor((i * total) / n);
      const end = Math.max(start + 1, Math.floor(((i + 1) * total) / n));
      const span = end - start;
      let id = start + Math.floor(randFloat(hashSeed(seed, i + 1), 1) * span);
      if (used.has(id)) {
        id = start;
        while (used.has(id) && id < total - 1) id++;
      }
      used.add(id);
      ids.push(id);
    }
    return ids;
  }

  function countInRadius(cx: number, cy: number, radius: number): number {
    let sum = 0;
    const stack: CatalogNode[] = [root];
    while (stack.length > 0) {
      const node = stack.pop()!;
      if (node.count <= 0) continue;
      const frac = circleRectOverlapFraction(cx, cy, radius, node.x, node.y, node.half);
      if (frac === 0) continue;
      if (frac === 1) {
        sum += node.count;
      } else if (isLeaf(node) || node.depth >= 12) {
        sum += Math.round(node.count * frac);
      } else {
        for (const child of childrenOf(node)) stack.push(child);
      }
    }
    return sum;
  }

  function idsInRadius(cx: number, cy: number, radius: number, limit: number, seed: number): number[] {
    const found: number[] = [];
    const rSq = radius * radius;
    const stack: CatalogNode[] = [root];
    while (stack.length > 0 && found.length < limit) {
      const node = stack.pop()!;
      if (node.count <= 0) continue;
      const frac = circleRectOverlapFraction(cx, cy, radius, node.x, node.y, node.half);
      if (frac === 0) continue;
      if (isLeaf(node)) {
        const stride = Math.max(1, Math.floor(node.count / Math.max(1, limit - found.length)));
        const startOff = Math.floor(randFloat(hashSeed(seed, node.startId), 1) * stride);
        for (let i = startOff; i < node.count && found.length < limit; i += stride) {
          const s = stub(node.startId + i);
          if (s && (s.x - cx) ** 2 + (s.y - cy) ** 2 <= rSq) {
            found.push(s.systemId);
          }
        }
      } else {
        const children = childrenOf(node);
        for (let q = children.length - 1; q >= 0; q--) {
          stack.push(children[q]);
        }
      }
    }
    return found;
  }

  function nearestSystems(
    cx: number,
    cy: number,
    limit: number,
    maxRadius: number,
    predicate?: (system: StarSystem) => boolean,
  ): number[] {
    const queue: Array<{ node: CatalogNode; distSq: number }> = [{ node: root, distSq: 0 }];
    const found: Array<{ id: number; distSq: number }> = [];
    const maxRSq = maxRadius * maxRadius;
    let inspected = 0;

    while (queue.length > 0 && inspected < 512) {
      queue.sort((a, b) => a.distSq - b.distSq);
      const { node, distSq } = queue.shift()!;
      if (node.count <= 0 || distSq > maxRSq) continue;
      if (found.length >= limit && distSq > found[found.length - 1].distSq) continue;

      if (isLeaf(node)) {
        for (let i = 0; i < node.count; i++) {
          const id = node.startId + i;
          const s = stub(id);
          if (!s) continue;
          const d2 = (s.x - cx) ** 2 + (s.y - cy) ** 2;
          if (d2 > maxRSq) continue;
          if (found.length >= limit && d2 > found[found.length - 1].distSq) continue;
          inspected++;
          if (predicate) {
            const sys = resolveSystem(id);
            if (!sys || !predicate(sys)) continue;
          }
          found.push({ id, distSq: d2 });
          found.sort((a, b) => a.distSq - b.distSq);
          if (found.length > limit) found.length = limit;
        }
      } else {
        for (const child of childrenOf(node)) {
          const dx = Math.max(0, Math.abs(cx - child.x) - child.half);
          const dy = Math.max(0, Math.abs(cy - child.y) - child.half);
          const cDistSq = dx * dx + dy * dy;
          if (cDistSq <= maxRSq) {
            queue.push({ node: child, distSq: cDistSq });
          }
        }
      }
    }

    return found.slice(0, limit).map((item) => item.id);
  }

  return {
    total,
    root,
    regionAt,
    cultureAt,
    countInRadius,
    idsInRadius,
    stub,
    resolveSystem,
    systemsInView,
    sample,
    nearestSystems,
  };
}

export function getSystemCatalog(detail: GalaxyDetail): SystemCatalog {
  const existing = catalogRegistry.get(detail.meta.seed);
  if (existing) return existing;
  const catalog = createSystemCatalog({
    meta: detail.meta,
    worldRadius: detail.worldRadius,
    races: detail.races,
    cultures: detail.cultures,
  });
  if (catalogRegistry.size > 16) {
    const oldest = catalogRegistry.keys().next().value;
    if (oldest !== undefined) catalogRegistry.delete(oldest);
  }
  catalogRegistry.set(detail.meta.seed, catalog);
  return catalog;
}
