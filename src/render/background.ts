import { hashSeed } from "../lib/prng";

export function drawBackgroundStars(ctx: CanvasRenderingContext2D, w: number, h: number, masterSeed: number): void {
  ctx.fillStyle = "#020409";
  ctx.fillRect(0, 0, w, h);

  const grad = ctx.createRadialGradient(w * 0.5, h * 0.5, 20, w * 0.5, h * 0.5, Math.max(w, h) * 0.75);
  grad.addColorStop(0, "rgba(15, 23, 52, 0.45)");
  grad.addColorStop(0.55, "rgba(7, 11, 24, 0.22)");
  grad.addColorStop(1, "rgba(2, 4, 9, 0)");
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, w, h);

  for (let i = 0; i < 140; i++) {
    const sx = ((hashSeed(masterSeed, i * 3) % 10000) / 10000) * w;
    const sy = ((hashSeed(masterSeed, i * 3 + 1) % 10000) / 10000) * h;
    const alpha = 0.16 + ((hashSeed(masterSeed, i * 3 + 2) % 100) / 100) * 0.45;
    ctx.fillStyle = `rgba(203, 213, 225, ${alpha.toFixed(2)})`;
    ctx.fillRect(sx, sy, i % 5 === 0 ? 1.6 : 1.1, i % 5 === 0 ? 1.6 : 1.1);
  }
}
