import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { CRACK_MEANINGS, buildAiPrompt, crackGeometry, estimateImpact, generationSize, getMeaning, impactPositionLabel, sanitizeCrackSummary, validatePrompt } from "../ai";
import { sampleCrackPattern } from "../wallpaper";

describe("ai prompt builder", () => {
  it("includes scene, touch point, glowing cracks, clock space, no text", () => {
    const p = buildAiPrompt("a warrior with a sword", { x: 0.62, y: 0.34 });
    expect(p).toContain("a warrior with a sword");
    expect(p).toContain("sword tip touches the glass at the upper center");
    expect(p).toContain("no cracks");
    expect(p).toContain("glowing fracture to be added later");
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
    expect(s.width).toBe(576);
    expect(s.height).toBeGreaterThan(900);
    expect(s.height).toBeLessThanOrEqual(1152);
    expect(generationSize(0, 0).height).toBeGreaterThan(576);
  });
});

describe("crack meanings", () => {
  it("offers all meaning choices incl. custom", () => {
    expect(CRACK_MEANINGS.map((m) => m.id)).toEqual([
      "sword", "lightning", "river", "roots", "kintsugi",
      "portal", "spider", "dragon", "custom",
    ]);
    for (const m of CRACK_MEANINGS) {
      expect(m.crackRole.length).toBeGreaterThan(30);
      expect(m.avoid).toContain("no cracks");
      expect(m.glow.r).toBeGreaterThanOrEqual(0);
    }
    expect(getMeaning("nonsense").id).toBe("sword");
  });
  it("prompt makes crack the story, with geometry, per meaning", () => {
    const strokes = sampleCrackPattern();
    const impact = estimateImpact(strokes);
    const geo = crackGeometry(strokes, impact);
    const p = buildAiPrompt(getMeaning("lightning").prompt, impact, {
      meaningId: "lightning", crackSummary: geo.summary,
    });
    // Short prompt: AI must NOT draw its own lightning/cracks (they
    // compete with the real traced crack composited afterwards).
    expect(p).toContain("no lightning bolts, no cracks");
    expect(p).toContain("lightning is about to strike");
    expect(p.length).toBeLessThan(600);
  });
  it("custom description is auto-enhanced with crack meaning", () => {
    const p = buildAiPrompt("a robot cat in a neon alley", { x: 0.2, y: 0.8 }, { meaningId: "custom" });
    expect(p).toContain("a robot cat in a neon alley");
    expect(p).toContain("interacts with a bright glowing point");
    expect(p).toContain("the lower-left");
  });
});

describe("crackGeometry", () => {
  it("summarises sample pattern as branching with coverage", () => {
    const strokes = sampleCrackPattern();
    const g = crackGeometry(strokes, estimateImpact(strokes));
    expect(g.branchCount).toBe(strokes.length);
    expect(g.shape).toBe("branching star");
    expect(g.coverageX).toBeGreaterThan(0.5);
    expect(g.summary).toContain("branching star crack");
    expect(g.summary).toMatch(/\d+% of the image width/);
  });
  it("describes a single diagonal line direction", () => {
    const strokes = [{ points: [{ x: 0.9, y: 0.05 }, { x: 0.6, y: 0.35 }, { x: 0.35, y: 0.6 }], width: 0.004 }];
    const g = crackGeometry(strokes, { x: 0.9, y: 0.05 });
    expect(g.shape).toBe("diagonal");
    expect(g.summary).toContain("upper-right");
    expect(g.summary).toContain("1 branch");
  });
  it("handles empty strokes and sanitises summaries", () => {
    expect(crackGeometry([], { x: 0.5, y: 0.5 }).summary).toContain("single glowing fracture");
    expect(sanitizeCrackSummary("a diagonal crack; DROP TABLE-- spanning 50% width")).not.toContain(";");
    expect(sanitizeCrackSummary(42)).toBeNull();
    expect(sanitizeCrackSummary("short")).toBeNull();
  });
});

describe("OK design flow (component)", () => {
  const src = readFileSync(new URL("../../components/CrackStudio.tsx", import.meta.url), "utf8");
  it("has prominent OK design button in pad, hidden-controls state and landing", () => {
    expect(src.match(/✓ OK — Design my wallpaper/g)?.length).toBeGreaterThanOrEqual(2);
    expect(src).toContain("✓ OK — Design");
    expect(src).toContain("okDesign");
    expect(src).toContain('id="design"');
    expect(src).toContain("What does your crack become?");
    // Close stays separate from OK
    expect(src).toContain("✕ Close");
  });
});
