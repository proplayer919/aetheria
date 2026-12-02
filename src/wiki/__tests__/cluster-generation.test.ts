import { describe, expect, it } from "vitest";
import { generateGalaxyDetail } from "../../galaxy/generateGalaxy";
import { getUniverseSector } from "../../universe/sectors";

describe("star cluster placement", () => {
  it("anchors cluster centers on generated systems and includes members", () => {
    const meta = getUniverseSector(0, 0, 42077).galaxies[0];
    if (!meta) throw new Error("expected a generated galaxy");
    const galaxy = generateGalaxyDetail(meta);

    expect(galaxy.clusters).toHaveLength(24);
    for (const cluster of galaxy.clusters) {
      expect(galaxy.systems.some((system) => system.x === cluster.x && system.y === cluster.y)).toBe(true);
      expect(galaxy.systems.some((system) =>
        Math.hypot(system.x - cluster.x, system.y - cluster.y) <= cluster.radius,
      )).toBe(true);
    }
  });
});
