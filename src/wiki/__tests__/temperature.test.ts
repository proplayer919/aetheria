import { describe, expect, it } from "vitest";
import { formatTemperature } from "../../lib/temperature";

describe("formatTemperature", () => {
  it.each([
    [0, "0 K (-273 °C)"],
    [273.15, "273 K (0 °C)"],
    [300, "300 K (27 °C)"],
  ])("formats %s kelvin in both scales", (kelvin, expected) => {
    expect(formatTemperature(kelvin)).toBe(expected);
  });
});
