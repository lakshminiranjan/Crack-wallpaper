import type { Point, Stroke } from "./wallpaper";

export const AI_PRESETS = [
  { id: "warrior", name: "⚔️ Warrior sword", prompt: "a brave ancient warrior touching the glass screen with the tip of a glowing sword, dramatic cinematic light" },
  { id: "galaxy", name: "🌌 Galaxy", prompt: "a deep purple galaxy with nebula clouds and bright stars, cosmic and dreamy" },
  { id: "shiva", name: "🕉️ Shiva silhouette", prompt: "a respectful silhouette of Lord Shiva meditating at sunset over calm mountains, serene golden sky" },
  { id: "neon", name: "🌃 Neon city", prompt: "a rainy neon cyberpunk city street at night with pink and cyan reflections" },
  { id: "nature", name: "🌿 Nature vines", prompt: "lush green vines and small flowers growing across dark stone, soft morning light" },
  { id: "kintsugi", name: "✨ Kintsugi scene", prompt: "dark marble with rivers of molten gold, elegant Japanese kintsugi art" },
] as const;

export function impactPositionLabel(p: Point): string {
  const col = p.x < 0.36 ? "left" : p.x > 0.64 ? "right" : "center";
  const row = p.y < 0.36 ? "upper" : p.y > 0.64 ? "lower" : "middle";
  if (col === "center" && row === "middle") return "the center";
  if (col === "center") return `the ${row} center`;
  if (row === "middle") return `the middle ${col}`;
  return `the ${row}-${col}`;
}

/** Estimate impact as point with most nearby stroke starts/points density. */
export function estimateImpact(strokes: Stroke[]): Point {
  const pts = strokes.flatMap((s) => s.points);
  if (!pts.length) return { x: 0.5, y: 0.4 };
  let best = pts[0]; let bestScore = -1;
  for (const p of pts) {
    let score = 0;
    for (const q of pts) { const d = Math.hypot(p.x - q.x, p.y - q.y); if (d < 0.18) score += 1 - d / 0.18; }
    if (score > bestScore) { bestScore = score; best = p; }
  }
  return { x: best.x, y: best.y };
}

const BLOCKED = [
  /\b(nude|naked|porn|sexual|erotic|nsfw)\b/i,
  /\b(child|children|minor|underage|teenager|schoolgirl|schoolboy)\b/i,
  /\b(hate|racist|nazi|terrorist|extremist propaganda)\b/i,
  /\b(deepfake|impersonate|celebrity likeness|famous actor|famous actress|politician face)\b/i,
  /\b(gore|dismember|torture)\b/i,
];

export function validatePrompt(prompt: unknown): { ok: true; prompt: string } | { ok: false; error: string } {
  if (typeof prompt !== "string") return { ok: false, error: "Describe the image you imagine first." };
  const p = prompt.trim().replace(/\s+/g, " ");
  if (p.length < 3) return { ok: false, error: "Describe the image you imagine first." };
  if (p.length > 400) return { ok: false, error: "Keep the description under 400 characters." };
  if (BLOCKED.some((r) => r.test(p))) return { ok: false, error: "That description isn't allowed. Try a different scene." };
  return { ok: true, prompt: p };
}

export function buildAiPrompt(userPrompt: string, impact: Point): string {
  return [
    userPrompt,
    `vertical phone wallpaper composition, portrait orientation`,
    `the main subject interacts with and touches the glass screen at ${impactPositionLabel(impact)} of the image`,
    `bright glowing cracks radiate outward from that exact touch point across the glass`,
    `dramatic light bursting from the crack impact point, highly detailed digital art`,
    `leave calm darker space at the top for a phone clock`,
    `no text, no letters, no watermark, no logo, no phone frame, full-bleed artwork`,
  ].join(", ");
}

/** Generation size: portrait, capped for free provider speed/cost. */
export function generationSize(exportW: number, exportH: number): { width: number; height: number } {
  const w = Number.isFinite(exportW) && exportW > 0 ? exportW : 1080;
  const h = Number.isFinite(exportH) && exportH > 0 ? exportH : 2400;
  const aspect = Math.min(2.6, Math.max(1.4, h / w));
  const width = 768;
  const height = Math.min(1600, Math.round((width * aspect) / 16) * 16);
  return { width, height };
}
