import type { Point, Stroke } from "./wallpaper";

export type CrackMeaningId =
  | "sword"
  | "lightning"
  | "river"
  | "roots"
  | "kintsugi"
  | "portal"
  | "spider"
  | "dragon"
  | "custom";

export interface CrackMeaning {
  id: CrackMeaningId;
  name: string;
  blurb: string;
  /** Scene the AI is asked to create (user-editable for custom). */
  prompt: string;
  /** Short directive: how the subject interacts with the crack point. */
  crackRole: string;
  /** Things the AI must NOT draw itself — the real traced crack is
   * composited afterwards, so AI-drawn cracks/lightning would compete
   * with it and break the meaning (verified by test generation). */
  avoid: string;
  /** Glow colour for compositing the exact traced crack into the scene. */
  glow: { r: number; g: number; b: number };
}

export const CRACK_MEANINGS: CrackMeaning[] = [
  {
    id: "sword",
    name: "⚔️ Sword strike",
    blurb: "A warrior's sword just struck your glass",
    prompt:
      "one ancient warrior in profile thrusting a single glowing sword forward, dark smoky battlefield, dramatic golden rim light, one sword only",
    crackRole:
      "the sword tip touches the glass at {impact}, sparks bursting from that exact point",
    avoid: "no cracks, no shattered glass, no lightning",
    glow: { r: 255, g: 205, b: 110 },
  },
  {
    id: "lightning",
    name: "⚡ Lightning bolt",
    blurb: "Your crack is the lightning splitting the sky",
    prompt:
      "dark storm clouds over mountain silhouettes at night, deep blue and black sky, moody and empty",
    crackRole:
      "one bright glowing point in the clouds at {impact} where lightning is about to strike, electric blue light glowing behind the clouds there",
    avoid: "no lightning bolts, no cracks, no electric lines",
    glow: { r: 170, g: 205, b: 255 },
  },
  {
    id: "river",
    name: "🌋 Glowing river / lava",
    blurb: "A river of light flows through the crack",
    prompt:
      "dark volcanic black rock plain at dusk, distant mountains, ember-orange glow on the horizon",
    crackRole:
      "molten lava bursting from the ground at {impact}, orange light reflecting on the black rock around it",
    avoid: "no lava rivers, no cracks, no glowing lines",
    glow: { r: 255, g: 140, b: 60 },
  },
  {
    id: "roots",
    name: "🌿 Tree roots / vines",
    blurb: "Life grows out of the crack",
    prompt:
      "ancient magical forest, one great tree, soft green morning light, moss and mist",
    crackRole:
      "glowing roots and vines growing out of the earth at {impact}, small leaves and flowers sprouting there",
    avoid: "no vines across the image, no cracks, no glowing lines",
    glow: { r: 150, g: 255, b: 170 },
  },
  {
    id: "kintsugi",
    name: "✨ Gold veins",
    blurb: "Kintsugi: broken, repaired with gold",
    prompt:
      "dark black marble and deep indigo ceramic surface, elegant Japanese kintsugi style, museum spotlight",
    crackRole:
      "molten gold pooling and glowing brightest at {impact} on the dark marble",
    avoid: "no gold veins, no cracks, no lines on the marble",
    glow: { r: 255, g: 200, b: 80 },
  },
  {
    id: "portal",
    name: "🌀 Portal / energy crack",
    blurb: "Another world shines through the crack",
    prompt:
      "cosmic galaxy, purple nebula and bright stars, deep dark space",
    crackRole:
      "a bright portal of cosmic light opening at {impact}, stars and purple energy spilling out",
    avoid: "no cracks, no glowing lines, no torn edges",
    glow: { r: 200, g: 150, b: 255 },
  },
  {
    id: "spider",
    name: "🕷️ Spider web",
    blurb: "A spider sits at the centre of your crack",
    prompt:
      "moonlit gothic garden at night, mist, dew and silvery moonlight, dark background",
    crackRole:
      "one small elegant spider sitting at {impact}, dew drops sparkling around it",
    avoid: "no spider web, no cracks, no threads",
    glow: { r: 220, g: 235, b: 255 },
  },
  {
    id: "dragon",
    name: "🐉 Dragon emerging",
    blurb: "A dragon breaks through the crack",
    prompt:
      "majestic dragon close-up pushing toward the viewer, glowing scales, wings, embers, dark cinematic background",
    crackRole:
      "the dragon's claw reaches toward the viewer and touches the glass at {impact}, embers bursting there",
    avoid: "no cracks, no shattered glass, no lightning",
    glow: { r: 255, g: 170, b: 90 },
  },
  {
    id: "custom",
    name: "✍️ Custom description",
    blurb: "Your own imagination, crack at the centre",
    prompt: "",
    crackRole:
      "the main subject interacts with a bright glowing point at {impact}, light bursting from that exact point",
    avoid: "no cracks, no shattered glass, no glowing lines",
    glow: { r: 255, g: 220, b: 150 },
  },
];

export function getMeaning(id: unknown): CrackMeaning {
  return CRACK_MEANINGS.find((m) => m.id === id) ?? CRACK_MEANINGS[0];
}

/** Back-compat: earlier presets are now meaning choices. */
export const AI_PRESETS = CRACK_MEANINGS.filter((m) => m.id !== "custom").map(
  (m) => ({ id: m.id, name: m.name, prompt: m.prompt }),
);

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

export interface CrackGeometry {
  branchCount: number;
  pointCount: number;
  /** Bounding box coverage, 0..1 of screen width/height. */
  coverageX: number;
  coverageY: number;
  shape: "branching star" | "diagonal" | "vertical" | "horizontal" | "compact cluster" | "single line";
  fromLabel: string;
  toLabel: string;
  /** Human/AI-readable description of the crack's shape and position. */
  summary: string;
}

/** Describe the traced crack's geometry in words, so the AI can build
 * the scene around the real crack's shape and position (the free image
 * model cannot see the traced lines themselves). */
export function crackGeometry(strokes: Stroke[], impact: Point): CrackGeometry {
  const pts = strokes.flatMap((s) => s.points);
  if (!pts.length) {
    return {
      branchCount: 0, pointCount: 0, coverageX: 0, coverageY: 0,
      shape: "single line", fromLabel: impactPositionLabel(impact),
      toLabel: impactPositionLabel(impact),
      summary: `a single glowing fracture starting at ${impactPositionLabel(impact)} of the image`,
    };
  }
  const xs = pts.map((p) => p.x), ys = pts.map((p) => p.y);
  const coverageX = Math.max(...xs) - Math.min(...xs);
  const coverageY = Math.max(...ys) - Math.min(...ys);
  // Farthest point from impact = where the crack mainly travels to.
  let far = pts[0], farD = -1;
  for (const p of pts) {
    const d = Math.hypot(p.x - impact.x, p.y - impact.y);
    if (d > farD) { farD = d; far = p; }
  }
  const branchCount = strokes.length;
  let shape: CrackGeometry["shape"];
  if (branchCount >= 5) shape = "branching star";
  else if (coverageX < 0.18 && coverageY < 0.18) shape = "compact cluster";
  else if (coverageY > coverageX * 1.8) shape = "vertical";
  else if (coverageX > coverageY * 1.8) shape = "horizontal";
  else if (coverageX > 0.25 && coverageY > 0.25) shape = "diagonal";
  else shape = "single line";
  const fromLabel = impactPositionLabel(impact);
  const toLabel = impactPositionLabel(far);
  const pct = (v: number) => `${Math.round(v * 100)}%`;
  const travel =
    toLabel === fromLabel
      ? `centred at ${fromLabel}`
      : `spreading from ${fromLabel} toward ${toLabel}`;
  const summary =
    `a ${shape} crack ${travel}, spanning about ${pct(coverageX)} of the image width ` +
    `and ${pct(coverageY)} of its height, with ${branchCount} branch${branchCount === 1 ? "" : "es"}`;
  return { branchCount, pointCount: pts.length, coverageX, coverageY, shape, fromLabel, toLabel, summary };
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

/** Sanitise a client-supplied crack geometry summary before it enters
 * the AI prompt: plain words/numbers only, capped length. */
export function sanitizeCrackSummary(value: unknown): string | null {
  if (typeof value !== "string") return null;
  const s = value.replace(/[^a-zA-Z0-9 ,.\-%/]/g, " ").replace(/\s+/g, " ").trim().slice(0, 240);
  return s.length >= 10 ? s : null;
}

export interface AiPromptOptions {
  meaningId?: unknown;
  /** Geometry summary text from crackGeometry(); computed client-side. */
  crackSummary?: string | null;
  strokes?: Stroke[];
}

/** Build the AI prompt. Lessons from real test generations with the
 * free Sana model: long geometry descriptions confuse it, and if asked
 * for cracks/lightning it draws its OWN in the wrong place, competing
 * with the real traced crack composited afterwards. So: short vivid
 * scene, subject interacting at the impact point, dark simple
 * background, and explicitly NO cracks/lines from the AI — the user's
 * exact crack becomes the glowing fracture on top. */
export function buildAiPrompt(userPrompt: string, impact: Point, opts: AiPromptOptions = {}): string {
  const meaning = getMeaning(opts.meaningId);
  const where = impactPositionLabel(impact);
  const role = meaning.crackRole.replace("{impact}", where);
  return [
    userPrompt,
    role,
    `dark simple background, strong contrast, cinematic digital art, vertical portrait wallpaper, subject large and close`,
    `empty dark space around ${where} for a glowing fracture to be added later`,
    `${meaning.avoid}, no text, no watermark, no logo, no phone frame`,
  ].join(", ");
}

/** Generation size: portrait, capped for free provider speed/cost. */
export function generationSize(exportW: number, exportH: number): { width: number; height: number } {
  const w = Number.isFinite(exportW) && exportW > 0 ? exportW : 1080;
  const h = Number.isFinite(exportH) && exportH > 0 ? exportH : 2400;
  // Free model returns ~0.6MP and extreme tall aspects give empty
  // middles; ~1:2 portrait composes better and cover-crops to screen.
  const aspect = Math.min(2.0, Math.max(1.5, h / w));
  const width = 576;
  const height = Math.round((width * aspect) / 16) * 16;
  return { width, height };
}
