import { describe, expect, it } from "vitest";
import { buildAiPrompt, estimateImpact, generationSize, impactPositionLabel, validatePrompt } from "../ai";
import { sampleCrackPattern } from "../wallpaper";

describe("ai prompt builder", () => {
  it("includes scene, touch point, glowing cracks, clock space, no text", () => {
    const p = buildAiPrompt("a warrior with a sword", { x: 0.62, y: 0.34 });
    expect(p).toContain("a warrior with a sword");
    expect(p).toContain("glowing cracks radiate");
    expect(p).toContain("phone clock");
    expect(p).toContain("no text");
  });
  it("labels impact positions", () => {
    expect(impactPositionLabel({ x: 0.5, y: 0.5 })).toBe("the center");
    expect(impactPositionLabel({ x: 0.1, y: 0.1 })).toBe("the upper-left");
    expect(impactPositionLabel({ x: 0.9, y: 0.9 })).toBe("the lower-right");
  });
  it("estimates impact near sample crack centre", () => {
    const p = estimateImpact(sampleCrackPattern());
    expect(Math.hypot(p.x - 0.62, p.y - 0.34)).toBeLessThan(0.2);
  });
});

describe("validatePrompt", () => {
  it("accepts normal scene, rejects empty/long/blocked", () => {
    expect(validatePrompt("galaxy nebula").ok).toBe(true);
    expect(validatePrompt("").ok).toBe(false);
    expect(validatePrompt("x".repeat(401)).ok).toBe(false);
    expect(validatePrompt("nude portrait").ok).toBe(false);
  });
});

describe("generationSize", () => {
  it("portrait capped size", () => {
    const s = generationSize(1170, 2532);
    expect(s.width).toBe(768);
    expect(s.height).toBeGreaterThan(1200);
    expect(s.height).toBeLessThanOrEqual(1600);
    expect(generationSize(0, 0).height).toBeGreaterThan(768);
  });
});
