import { describe, expect, it } from "vitest";
import {
  clampDimension,
  exportDimensions,
  sampleCrackPattern,
  seededRandom,
  STYLES,
} from "../wallpaper";

describe("exportDimensions", () => {
  it("multiplies CSS pixels by devicePixelRatio", () => {
    expect(exportDimensions(390, 844, 3)).toEqual({ width: 1170, height: 2532 });
    expect(exportDimensions(412, 915, 2.625)).toEqual({ width: 1082, height: 2402 });
  });
  it("falls back to ratio 1 for bad dpr and clamps extremes", () => {
    expect(exportDimensions(1080, 2400, 0)).toEqual({ width: 1080, height: 2400 });
    expect(exportDimensions(100, 100, 1)).toEqual({ width: 320, height: 320 });
    expect(exportDimensions(5000, 5000, 2)).toEqual({ width: 4320, height: 4320 });
  });
});

describe("clampDimension", () => {
  it("handles NaN", () => {
    expect(clampDimension(Number.NaN)).toBe(1080);
  });
});

describe("sampleCrackPattern", () => {
  it("is deterministic and points stay on screen", () => {
    const a = sampleCrackPattern();
    const b = sampleCrackPattern();
    expect(a).toEqual(b);
    expect(a.length).toBeGreaterThan(10);
    for (const s of a)
      for (const p of s.points) {
        expect(p.x).toBeGreaterThanOrEqual(0);
        expect(p.x).toBeLessThanOrEqual(1);
        expect(p.y).toBeGreaterThanOrEqual(0);
        expect(p.y).toBeLessThanOrEqual(1);
      }
  });
});

describe("seededRandom", () => {
  it("repeats the same sequence for the same seed", () => {
    const r1 = seededRandom(7);
    const r2 = seededRandom(7);
    expect([r1(), r1(), r1()]).toEqual([r2(), r2(), r2()]);
  });
});

describe("STYLES", () => {
  it("offers five styles including camouflage", () => {
    expect(STYLES).toHaveLength(5);
    expect(STYLES.map((s) => s.id)).toContain("camouflage");
  });
});
