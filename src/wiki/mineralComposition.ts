export interface MineralElementCount {
  element: string;
  count: number;
}

export interface MineralComposition {
  composition: MineralElementCount[];
  atomCount: number | null;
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
    return "()";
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

export function parseMineralComposition(formula: string): MineralComposition {
  const { counts, variableSites } = formulaCounts(formula);
  const composition = [...counts].map(([element, count]) => ({
    element,
    count,
  }));

  return {
    composition,
    atomCount: variableSites.length === 0
      ? composition.reduce((total, item) => total + item.count, 0)
      : null,
    variableSites,
  };
}
