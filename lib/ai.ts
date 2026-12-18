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
  /** The role the crack itself plays in the story of the image. */
  crackRole: string;
  /** Glow colour for compositing the exact traced crack into the scene. */
  glow: { r: number; g: number; b: number };
}

export const CRACK_MEANINGS: CrackMeaning[] = [
  {
    id: "sword",
    name: "⚔️ Sword strike",
    blurb: "A warrior's sword just struck your glass",
    prompt:
      "a brave ancient warrior in dramatic armour lunging toward the viewer, the tip of a glowing sword striking the glass screen",
    crackRole:
      "the crack is the fracture caused by the sword strike: the sword tip touches the glass exactly at the impact point and bright cracks burst outward from the blade, sparks flying, the warrior reacting to the strike",
    glow: { r: 255, g: 205, b: 110 },
  },
  {
    id: "lightning",
    name: "⚡ Lightning bolt",
    blurb: "Your crack is the lightning splitting the sky",
    prompt:
      "a violent thunderstorm over dark mountains at night, rain and dramatic clouds",
    crackRole:
      "the crack itself is the lightning bolt: a branching electric bolt splits the storm sky along the crack's exact path, striking down to the impact point, lighting the clouds from within",
    glow: { r: 170, g: 205, b: 255 },
  },
  {
    id: "river",
    name: "🌋 Glowing river / lava",
    blurb: "A river of light flows through the crack",
    prompt:
      "a dark volcanic landscape at dusk with black rock plains and distant mountains",
    crackRole:
      "the crack is a glowing river of lava flowing through the dark rock along the crack's exact path, brightest at the impact point where it bursts from the ground, molten light reflecting on the surrounding stone",
    glow: { r: 255, g: 140, b: 60 },
  },
  {
    id: "roots",
    name: "🌿 Tree roots / vines",
    blurb: "Life grows out of the crack",
    prompt:
      "an ancient magical forest with a great tree, soft morning light through leaves, moss and small flowers",
    crackRole:
      "the crack is where glowing tree roots and vines grow out of the earth and spread across the scene along the crack's exact branching path, leaves and small flowers sprouting from the lines, life emerging from the fracture",
    glow: { r: 150, g: 255, b: 170 },
  },
  {
    id: "kintsugi",
    name: "✨ Gold veins",
    blurb: "Kintsugi: broken, repaired with gold",
    prompt:
      "dark black marble and deep indigo ceramic with elegant Japanese kintsugi art, museum lighting",
    crackRole:
      "the crack is repaired with rivers of molten gold in kintsugi style, gold veins following the crack's exact path and pooling brightest at the impact point, celebrating the break instead of hiding it",
    glow: { r: 255, g: 200, b: 80 },
  },
  {
    id: "portal",
    name: "🌀 Portal / energy crack",
    blurb: "Another world shines through the crack",
    prompt:
      "a cosmic galaxy with purple nebula clouds and bright stars beyond a torn opening in reality",
    crackRole:
      "the crack is a tear in reality itself: a glowing portal fracture along the crack's exact path, cosmic light and stars spilling through the opening into the dark foreground, energy radiating from the impact point",
    glow: { r: 200, g: 150, b: 255 },
  },
  {
    id: "spider",
    name: "🕷️ Spider web",
    blurb: "A spider sits at the centre of your crack",
    prompt:
      "a moonlit gothic garden at night with dew, mist and silvery light",
    crackRole:
      "the crack is a giant spider web stretched across the scene along the crack's exact branching lines, dew drops sparkling on the threads, a small elegant spider sitting exactly at the impact point at the centre of its web",
    glow: { r: 220, g: 235, b: 255 },
  },
  {
    id: "dragon",
    name: "🐉 Dragon emerging",
    blurb: "A dragon breaks through the crack",
    prompt:
      "a majestic dragon with glowing scales and wings emerging toward the viewer, embers and dramatic cinematic light",
    crackRole:
      "the crack is the opening the dragon is breaking through: the dragon's claw and head push through the fractured glass at the impact point, glowing cracks spreading outward from where it forces its way into our world",
    glow: { r: 255, g: 170, b: 90 },
  },
  {
    id: "custom",
    name: "✍️ Custom description",
    blurb: "Your own imagination, crack at the centre",
    prompt: "",
    crackRole:
      "the crack is the central subject and turning point of the scene: whatever is described interacts with, emerges from, flows through or is caused by the glowing fracture, which follows the crack's exact path and shines brightest at the impact point",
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

/** Build the AI prompt so the crack has MEANING in the scene: it is the
 * central subject/action (sword fracture, lightning, river, roots…),
 * the composition is built around its real shape/position, and light
 * emanates from it — not a generic static background with lines on top. */
export function buildAiPrompt(userPrompt: string, impact: Point, opts: AiPromptOptions = {}): string {
  const meaning = getMeaning(opts.meaningId);
  const summary =
    sanitizeCrackSummary(opts.crackSummary) ??
    (opts.strokes ? crackGeometry(opts.strokes, impact).summary : null) ??
    `a glowing fracture spreading from ${impactPositionLabel(impact)} of the image`;
  return [
    userPrompt,
    `vertical phone wallpaper composition, portrait orientation, full-bleed artwork`,
    `the most important element of the whole image is ${summary}`,
    meaning.crackRole,
    `compose the entire scene around this fracture: the subject, action and lighting are all built around the crack's shape and position, the crack is the story and focal point of the image, not a decoration on a background`,
    `light emanates from the crack itself, illuminating the scene around it, brightest at the impact point at ${impactPositionLabel(impact)} of the image and fading along the branches`,
    `leave a darker calmer area along the crack's path so the glowing fracture stands out clearly, dramatic cinematic lighting, highly detailed digital art`,
    `leave calm darker space at the top for a phone clock`,
    `no text, no letters, no watermark, no logo, no phone frame`,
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
