export interface MineralElementCount {
  element: string;
  count: number;
  color: string;
  radius: number;
}

export interface MineralAtom {
  element: string;
  x: number;
  y: number;
  z: number;
  color: string;
  radius: number;
}

export interface MineralAtomModel {
  composition: MineralElementCount[];
  atoms: MineralAtom[];
  cellVectors: [[number, number, number], [number, number, number], [number, number, number]];
  variableSites: string[][];
}

const SUBSCRIPT_DIGITS: Record<string, string> = {
  "₀": "0",
  "₁": "1",
  "₂": "2",
  "₃": "3",
  "₄": "4",
  "₅": "5",
  "₆": "6",
  "₇": "7",
  "₈": "8",
  "₉": "9",
};

const ELEMENT_COLORS: Record<string, string> = {
  H: "#f4f4f4",
  Li: "#cc80ff",
  Be: "#c2ff00",
  C: "#909090",
  O: "#ff3b30",
  F: "#90e050",
  Na: "#ab5cf2",
  Al: "#bfa6a6",
  Si: "#f0c8a0",
  P: "#ff8000",
  S: "#ffff30",
  Cl: "#1ff01f",
  Ca: "#3dff00",
  Ti: "#bfc2c7",
  Mn: "#9c7ac7",
  Fe: "#e06633",
  Cu: "#c88033",
  Zn: "#7d80b0",
  As: "#bd80e3",
  Zr: "#94e0e0",
  Mo: "#54b5b5",
  Pb: "#575961",
};

const ELEMENT_RADII: Record<string, number> = {
  H: 0.18,
  C: 0.28,
  O: 0.26,
  F: 0.24,
  Cl: 0.34,
  Si: 0.32,
  Fe: 0.34,
  Ca: 0.4,
  Pb: 0.42,
};

function addCounts(target: Map<string, number>, source: Map<string, number>, multiplier: number): void {
  for (const [element, count] of source) {
    target.set(element, (target.get(element) ?? 0) + count * multiplier);
  }
}

function parseSequence(formula: string): Map<string, number> {
  let cursor = 0;

  function parseGroup(closing?: string): Map<string, number> {
    const counts = new Map<string, number>();
    while (cursor < formula.length) {
      const character = formula[cursor];
      if (character === closing) {
        cursor++;
        return counts;
      }

      if (character === "(" || character === "[" || character === "{") {
        cursor++;
        const close = character === "(" ? ")" : character === "[" ? "]" : "}";
        const group = parseGroup(close);
        const multiplier = readMultiplier();
        addCounts(counts, group, multiplier);
        continue;
      }

      if (character && /[A-Z]/.test(character)) {
        const start = cursor++;
        while (cursor < formula.length && /[a-z]/.test(formula[cursor])) cursor++;
        const element = formula.slice(start, cursor);
        counts.set(element, (counts.get(element) ?? 0) + readMultiplier());
        continue;
      }

      throw new Error(`Unsupported character "${character}" in mineral formula "${formula}"`);
    }

    if (closing) throw new Error(`Unclosed group in mineral formula "${formula}"`);
    return counts;
  }

  function readMultiplier(): number {
    const start = cursor;
    while (cursor < formula.length && /\d/.test(formula[cursor])) cursor++;
    return start === cursor ? 1 : Number(formula.slice(start, cursor));
  }

  return parseGroup();
}

function formulaCounts(formula: string): { counts: Map<string, number>; variableSites: string[][] } {
  const normalized = formula
    .replace(/[₀₁₂₃₄₅₆₇₈₉]/g, (digit) => SUBSCRIPT_DIGITS[digit])
    .replace(/\s/g, "");
  const variableSites: string[][] = [];
  const fixedEndmember = normalized.replace(/\(([^()]*)\)/g, (group, content: string) => {
    if (!content.includes(",")) return group;
    const alternatives = content.split(",").map((item) => item.trim()).filter(Boolean);
    if (alternatives.length < 2) return group;
    variableSites.push(alternatives);
    return `(${alternatives[0]})`;
  });

  const counts = new Map<string, number>();
  for (const term of fixedEndmember.split(/[·.]/)) {
    if (!term) continue;
    const match = term.match(/^(\d+)(.*)$/);
    const coefficient = match ? Number(match[1]) : 1;
    const body = match ? match[2] : term;
    if (!body) throw new Error(`Missing atoms in mineral formula "${formula}"`);
    addCounts(counts, parseSequence(body), coefficient);
  }
  if (counts.size === 0) throw new Error(`Empty mineral formula "${formula}"`);
  return { counts, variableSites };
}

function radicalInverse(index: number, base: number): number {
  let value = 0;
  let fraction = 1 / base;
  let remaining = index;
  while (remaining > 0) {
    value += (remaining % base) * fraction;
    remaining = Math.floor(remaining / base);
    fraction /= base;
  }
  return 0.12 + value * 0.76;
}

function latticeVectors(crystalSystem: string): MineralAtomModel["cellVectors"] {
  const a: [number, number, number] = [2.4, 0, 0];
  if (crystalSystem === "Tetragonal") return [a, [0, 2.4, 0], [0, 0, 3.2]];
  if (crystalSystem === "Orthorhombic") return [a, [0, 2.8, 0], [0, 0, 3.2]];
  if (crystalSystem === "Hexagonal") return [a, [1.2, 2.078, 0], [0, 0, 3.2]];
  if (crystalSystem === "Monoclinic") {
    const beta = (105 * Math.PI) / 180;
    return [a, [0, 2.8, 0], [3.2 * Math.cos(beta), 0, 3.2 * Math.sin(beta)]];
  }
  if (crystalSystem === "Trigonal") {
    return [a, [0.8, 2.2, 0], [0.8, 0.8, 2.4]];
  }
  return [a, [0, 2.4, 0], [0, 0, 2.4]];
}

export function createMineralAtomModel(formula: string, crystalSystem: string): MineralAtomModel {
  const { counts, variableSites } = formulaCounts(formula);
  const composition = [...counts].map(([element, count]) => ({
    element,
    count,
    color: ELEMENT_COLORS[element] ?? "#a8a8a8",
    radius: ELEMENT_RADII[element] ?? 0.3,
  }));

  const cellVectors = latticeVectors(crystalSystem);
  const atoms: MineralAtom[] = [];
  let index = 1;

  for (const item of composition) {
    for (let count = 0; count < item.count; count++) {
      const u = radicalInverse(index, 2);
      const v = radicalInverse(index, 3);
      const w = radicalInverse(index, 5);
      const [a, b, c] = cellVectors;
      atoms.push({
        element: item.element,
        x: (u - 0.5) * a[0] + (v - 0.5) * b[0] + (w - 0.5) * c[0],
        y: (u - 0.5) * a[1] + (v - 0.5) * b[1] + (w - 0.5) * c[1],
        z: (u - 0.5) * a[2] + (v - 0.5) * b[2] + (w - 0.5) * c[2],
        color: item.color,
        radius: item.radius,
      });
      index++;
    }
  }

  return { composition, atoms, cellVectors, variableSites };
}
