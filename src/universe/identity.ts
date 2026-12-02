export function universeName(seed: number): string {
  return `U${String(seed).padStart(6, "0")} Universe`;
}
