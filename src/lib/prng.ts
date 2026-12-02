export function hashSeed(...args: number[]): number {
  let h = 0x811c9dc5;
  for (let i = 0; i < args.length; i++) {
    const v = Math.floor(Number(args[i]) || 0) | 0;
    h ^= v;
    h = Math.imul(h, 0x01000193);
    h ^= h >>> 16;
    h = Math.imul(h, 0x85ebca6b);
    h ^= h >>> 13;
  }
  return h >>> 0;
}

export function randFloat(seed: number, salt = 0): number {
  return (hashSeed(seed, salt) >>> 0) / 4294967296;
}

export function randRange(seed: number, salt: number, min: number, max: number): number {
  return min + randFloat(seed, salt) * (max - min);
}

export function randInt(seed: number, salt: number, min: number, max: number): number {
  return Math.floor(randRange(seed, salt, min, max + 1));
}

export function pick<T>(arr: readonly T[], seed: number, salt = 0): T {
  return arr[hashSeed(seed, salt) % arr.length];
}

export function pickMany<T>(arr: readonly T[], count: number, seed: number, salt = 0): T[] {
  const copy = [...arr];
  const out: T[] = [];
  for (let i = 0; i < Math.min(count, copy.length); i++) {
    const idx = hashSeed(seed, salt + i) % copy.length;
    out.push(copy.splice(idx, 1)[0]);
  }
  return out;
}

export function valueNoise2D(x: number, y: number, seed: number): number {
  const xi = Math.floor(x);
  const yi = Math.floor(y);
  const xf = x - xi;
  const yf = y - yi;
  const u = xf * xf * (3 - 2 * xf);
  const v = yf * yf * (3 - 2 * yf);

  const n00 = randFloat(hashSeed(seed, xi, yi), 1);
  const n10 = randFloat(hashSeed(seed, xi + 1, yi), 1);
  const n01 = randFloat(hashSeed(seed, xi, yi + 1), 1);
  const n11 = randFloat(hashSeed(seed, xi + 1, yi + 1), 1);

  const nx0 = n00 + u * (n10 - n00);
  const nx1 = n01 + u * (n11 - n01);
  return nx0 + v * (nx1 - nx0);
}

export function fbm2D(x: number, y: number, seed: number, octaves = 4): number {
  let val = 0;
  let amp = 0.5;
  let freq = 1.0;
  let norm = 0;
  for (let i = 0; i < octaves; i++) {
    val += amp * valueNoise2D(x * freq, y * freq, seed + i * 97);
    norm += amp;
    amp *= 0.5;
    freq *= 2.05;
  }
  return val / (norm || 1);
}
