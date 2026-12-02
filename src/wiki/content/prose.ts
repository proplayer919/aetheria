import { pick } from "../../lib/prng";
import type { Prose } from "./types";

export function createProse(seed: number): Prose {
  return {
    pick<T>(values: readonly T[], salt: number): T {
      if (values.length === 0) throw new RangeError("Cannot pick from an empty list");
      return pick(values, seed, salt);
    },
    fill(template: string, facts: Record<string, string | number>, _salt: number): string {
      return template.replace(/\{([^{}]+)\}/g, (_match, key: string) => {
        if (!(key in facts)) throw new Error(`Missing fact: ${key}`);
        return String(facts[key]);
      });
    },
  };
}

export function sentenceBank(
  prose: Prose,
  templates: readonly string[],
  facts: Record<string, string | number>,
  salt: number,
  count = 3,
): string[] {
  const remaining = [...templates];
  const sentences: string[] = [];
  const limit = Math.max(0, Math.floor(count));

  while (remaining.length > 0 && sentences.length < limit) {
    const template = prose.pick(remaining, salt + sentences.length);
    sentences.push(prose.fill(template, facts, salt + sentences.length));
    remaining.splice(remaining.indexOf(template), 1);
  }

  return sentences;
}
