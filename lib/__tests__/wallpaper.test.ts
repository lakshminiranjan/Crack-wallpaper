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

import { mapPadToScreen, mapScreenToPad, penTipOffsetY, smoothPoint } from "../wallpaper";

describe("pad-to-screen mapping (iPhone Safari bottom toolbar)", () => {
  // iPhone SE: screen 375x667 CSS px, Safari visual viewport ~375x570,
  // pad top sits below the 20px status bar.
  const m = { padW: 375, padH: 570, screenW: 375, screenH: 667, leftInset: 0, topInset: 20 };
  it("maps pad points to full-screen fractions, not visible-area fractions", () => {
    expect(mapPadToScreen(0, 0, m).y).toBeCloseTo(20 / 667);
    // Bottom of the visible pad is NOT the bottom of the screen:
    // the strip behind Safari's toolbar stays untraced in-browser.
    expect(mapPadToScreen(375, 570, m)).toEqual({ x: 1, y: 590 / 667 });
    expect(mapPadToScreen(187.5, 313.5, m)).toEqual({ x: 0.5, y: 0.5 });
  });
  it("round-trips screen -> pad -> screen so lines do not shift on resize", () => {
    for (const p of [{ x: 0.1, y: 0.05 }, { x: 0.62, y: 0.34 }, { x: 0.9, y: 0.85 }]) {
      const pad = mapScreenToPad(p, m);
      const back = mapPadToScreen(pad.x, pad.y, m);
      expect(back.x).toBeCloseTo(p.x);
      expect(back.y).toBeCloseTo(p.y);
    }
  });
  it("is identity when pad fills the screen (Home Screen fullscreen)", () => {
    const full = { padW: 375, padH: 667, screenW: 375, screenH: 667, leftInset: 0, topInset: 0 };
    expect(mapPadToScreen(187.5, 333.5, full)).toEqual({ x: 0.5, y: 0.5 });
    expect(mapPadToScreen(375, 667, full)).toEqual({ x: 1, y: 1 });
  });
});

describe("pen mode helpers", () => {
  it("offsets the tip above a fingertip only in pen mode with touch", () => {
    expect(penTipOffsetY("pen", "touch")).toBe(56);
    expect(penTipOffsetY("pen", "pen")).toBe(0);
    expect(penTipOffsetY("pen", "mouse")).toBe(0);
    expect(penTipOffsetY("finger", "touch")).toBe(0);
  });
  it("smooths points toward the raw point", () => {
    expect(smoothPoint({ x: 0, y: 0 }, { x: 1, y: 1 }, 0.5)).toEqual({ x: 0.5, y: 0.5 });
    expect(smoothPoint({ x: 0.2, y: 0.2 }, { x: 0.4, y: 0.6 }, 1)).toEqual({ x: 0.4, y: 0.6 });
  });
});
