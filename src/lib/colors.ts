export function hexToRgb(hex: string): [number, number, number] {
  const clean = (hex || "#334155").replace("#", "");
  if (clean.length === 3) {
    return [
      parseInt(clean[0] + clean[0], 16) || 51,
      parseInt(clean[1] + clean[1], 16) || 65,
      parseInt(clean[2] + clean[2], 16) || 85,
    ];
  }
  const num = parseInt(clean.slice(0, 6), 16);
  if (Number.isNaN(num)) return [51, 65, 85];
  return [(num >> 16) & 255, (num >> 8) & 255, num & 255];
}
