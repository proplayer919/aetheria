import { hashSeed, randFloat, randRange } from "../lib/prng";
import { galaxyDensityAt, galaxyRegionAt } from "../physics/galaxy";
import { meanMultiplicity, multiplicityProbabilities, sampleStarAppearance } from "../physics/stars";
import type { Culture, GalaxyDetail, GalaxyMeta, Race, StarSystem } from "../types";
import { generateStarSystem } from "./generateStarSystem";

const MAX_CATALOG_DEPTH = 24;
const LEAF_THRESHOLD = 64;
const NODE_CACHE_LIMIT = 4096;
const SYSTEM_CACHE_LIMIT = 512;
const STUB_CACHE_LIMIT = 12000;
const LOCAL_VIEW_BUDGET = 900;
const FIT_VIEW_BUDGET = 1400;
const MAX_VIEW_BUDGET = 3000;
const MAX_VIEW_NODE_VISITS = 8192;
const VIEW_BUDGET_PER_ZOOM_DOUBLING = 250;
const VIEW_BUDGET_ZOOM_RAMP_START = 1;
const LOD_FADE_IN_START_PX = 4;
const LOD_FADE_IN_END_PX = 8;
const LOD_FADE_OUT_START_PX = 8;
const LOD_FADE_OUT_END_PX = 16;
const LOD_TRAVERSAL_MIN_PX = 4;
const LOD_LEAF_DETAIL_START_PX = 8;
const LOD_LEAF_DETAIL_END_PX = 16;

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
  lodOpacity?: number;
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

function smoothstep(edge0: number, edge1: number, value: number): number {
  const t = Math.max(0, Math.min(1, (value - edge0) / (edge1 - edge0)));
  return t * t * (3 - 2 * t);
}

function lodRepresentativeOpacity(projectedHalfPx: number): number {
  return smoothstep(LOD_FADE_IN_START_PX, LOD_FADE_IN_END_PX, projectedHalfPx) *
    (1 - smoothstep(LOD_FADE_OUT_START_PX, LOD_FADE_OUT_END_PX, projectedHalfPx));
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
  const childrenCache = new Map<string, CatalogNode[]>();
  const systemCache = new Map<number, StarSystem>();
  const stubCache = new Map<number, SystemStub>();
  const leafPathHashes = new WeakMap<CatalogNode, number>();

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
    const parentKey = node.path.join(".");
    const cachedChildren = childrenCache.get(parentKey);
    if (cachedChildren) {
      childrenCache.delete(parentKey);
      childrenCache.set(parentKey, cachedChildren);
      return cachedChildren;
    }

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
    if (childrenCache.size >= NODE_CACHE_LIMIT) {
      const oldest = childrenCache.keys().next().value;
      if (oldest !== undefined) childrenCache.delete(oldest);
    }
    childrenCache.set(parentKey, children);
    return children;
  }

  function isLeaf(node: CatalogNode): boolean {
    return node.count <= LEAF_THRESHOLD || node.depth >= MAX_CATALOG_DEPTH;
  }

  function findLeaf(systemId: number): CatalogNode | null {
    if (systemId < 0 || systemId >= total || !Number.isInteger(systemId)) return null;
    return leafFromNode(root, systemId);
  }

  function leafFromNode(startNode: CatalogNode, systemId: number): CatalogNode | null {
    let node = startNode;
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
    let pathHash = leafPathHashes.get(leaf);
    if (pathHash === undefined) {
      pathHash = hashPath(leaf.path);
      leafPathHashes.set(leaf, pathHash);
    }
    const localIndex = systemId - leaf.startId;
    const seed = hashSeed(meta.seed, hashSeed(pathHash, localIndex));

    const side = Math.ceil(Math.sqrt(leaf.count));
    const spacing = (leaf.half * 1.88) / side;
    const column = localIndex % side;
    const row = Math.floor(localIndex / side);
    const x = leaf.x - leaf.half * 0.94 + (column + 0.05 + randFloat(seed, 10) * 0.9) * spacing;
    const y = leaf.y - leaf.half * 0.94 + (row + 0.05 + randFloat(seed, 11) * 0.9) * spacing;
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

  function stubFromNode(startNode: CatalogNode, systemId: number): SystemStub | null {
    if (systemId < 0 || systemId >= total || !Number.isInteger(systemId)) return null;
    const cached = stubCache.get(systemId);
    if (cached) {
      stubCache.delete(systemId);
      stubCache.set(systemId, cached);
      return cached;
    }

    const leaf = leafFromNode(startNode, systemId);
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
    const primary = sampleStarAppearance(hashSeed(seed, 20), met, systemAgeGyr);
    const isCradleCandidate = races.some((r) => r.homeSystemId === systemId);
    const isCompactCandidate = primary.massSolar >= 8 || primary.luminosityClass === "D";

    const result = {
      systemId,
      x,
      y,
      starColor: primary.color,
      starCount,
      isCradleCandidate,
      isCompactCandidate,
    };
    if (stubCache.size >= STUB_CACHE_LIMIT) {
      const oldest = stubCache.keys().next().value;
      if (oldest !== undefined) stubCache.delete(oldest);
    }
    stubCache.set(systemId, result);
    return result;
  }

  function stub(systemId: number): SystemStub | null {
    return stubFromNode(root, systemId);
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
    const sampleCount = Math.min(maxCount, node.count);
    const seed = hashSeed(meta.seed, hashPath(node.path), sampleCount);
    for (let i = 0; i < sampleCount; i++) {
      const start = Math.floor((i * node.count) / sampleCount);
      const end = Math.max(start + 1, Math.floor(((i + 1) * node.count) / sampleCount));
      const offset = start + Math.floor(randFloat(seed, i + 31) * (end - start));
      const s = stubFromNode(node, node.startId + offset);
      if (s) candidates.push(s);
    }
    candidates.sort((a, b) => {
      const score = (s: SystemStub) => (s.isCradleCandidate ? 4 : 0) + (s.isCompactCandidate ? 2 : 0);
      return score(b) - score(a) || a.systemId - b.systemId;
    });
    return candidates.slice(0, maxCount);
  }

  function systemsInView(view: CatalogView): SystemStub[] {
    if (view.budget <= 0) return [];
    const halfSpan = Math.max(1e-12, Math.min(view.halfWidth, view.halfHeight));
    const fitCoverage = Math.min(1, halfSpan / root.half);
    const fitBudget = LOCAL_VIEW_BUDGET +
      (FIT_VIEW_BUDGET - LOCAL_VIEW_BUDGET) * smoothstep(0.25, 0.9, fitCoverage);
    const relativeZoom = root.half / halfSpan;
    const zoomedBudget = VIEW_BUDGET_PER_ZOOM_DOUBLING *
      Math.max(0, Math.log2(relativeZoom) - VIEW_BUDGET_ZOOM_RAMP_START);
    const budget = Math.min(
      view.budget,
      MAX_VIEW_BUDGET,
      Math.floor(fitBudget + zoomedBudget),
    );
    const minX = view.centreX - view.halfWidth;
    const maxX = view.centreX + view.halfWidth;
    const minY = view.centreY - view.halfHeight;
    const maxY = view.centreY + view.halfHeight;
    const pxPerUnit = 200 / Math.max(1e-12, Math.min(view.halfWidth, view.halfHeight));

    const anchors: SystemStub[] = [];
    const details: SystemStub[] = [];
    const emitted = new Map<number, SystemStub>();
    function appendStub(target: SystemStub[], stub: SystemStub, opacity: number): void {
      if (opacity <= 0) return;
      const existing = emitted.get(stub.systemId);
      if (existing) {
        existing.lodOpacity = Math.min(1, (existing.lodOpacity ?? 0) + opacity);
        return;
      }
      const rendered = { ...stub, lodOpacity: opacity };
      emitted.set(stub.systemId, rendered);
      target.push(rendered);
    }

    function isInView(stub: SystemStub): boolean {
      return stub.x >= minX && stub.x <= maxX && stub.y >= minY && stub.y <= maxY;
    }

    const stack: CatalogNode[] = [root];
    let cursor = 0;
    const anchorLimit = Math.floor(budget / 2);

    while (cursor < stack.length && cursor < MAX_VIEW_NODE_VISITS) {
      const node = stack[cursor++];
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
      const representativeOpacity = lodRepresentativeOpacity(projectedHalfPx);
      if (representativeOpacity > 0) {
        for (const representative of pickNodeRepresentatives(node, 1)) {
          if (isInView(representative)) {
            appendStub(anchors, representative, representativeOpacity);
          }
        }
      }

      if (isLeaf(node)) {
        const detailOpacity = smoothstep(
          LOD_LEAF_DETAIL_START_PX,
          LOD_LEAF_DETAIL_END_PX,
          projectedHalfPx,
        );
        if (detailOpacity > 0) {
          const sampleLimit = projectedHalfPx >= 32
            ? node.count
            : projectedHalfPx >= 16
              ? Math.min(node.count, 12)
              : Math.min(node.count, 4);
          for (const stub of pickNodeRepresentatives(node, sampleLimit)) {
            if (stub && isInView(stub)) appendStub(details, stub, detailOpacity);
          }
        }
      } else if (projectedHalfPx > LOD_TRAVERSAL_MIN_PX) {
        stack.push(...childrenOf(node));
      }
    }

    function evenlySample(stubs: SystemStub[], limit: number): SystemStub[] {
      if (stubs.length <= limit) return stubs;
      return Array.from({ length: limit }, (_, index) =>
        stubs[Math.floor((index * stubs.length) / limit)],
      );
    }

    const visibleAnchors = evenlySample(anchors, anchorLimit);
    return [
      ...visibleAnchors,
      ...evenlySample(details, budget - visibleAnchors.length),
    ];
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
