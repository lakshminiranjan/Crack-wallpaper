export type Point = { x: number; y: number }; // normalised 0..1
export type Stroke = { points: Point[]; width: number }; // width relative to canvas width
export type StyleId = "kintsugi" | "lightning" | "neon" | "stained" | "camouflage";

export const STYLES: { id: StyleId; name: string; blurb: string }[] = [
  { id: "kintsugi", name: "Kintsugi Gold", blurb: "Cracks glow like gold veins on dark marble" },
  { id: "lightning", name: "Lightning", blurb: "Cracks become electric bolts in a storm sky" },
  { id: "neon", name: "Neon Circuit", blurb: "Glowing circuit traces on near-black" },
  { id: "stained", name: "Stained Glass", blurb: "Coloured glass segments with dark leading" },
  { id: "camouflage", name: "Camouflage", blurb: "Busy texture that hides the cracks instead" },
];

export function clampDimension(v: number): number {
  if (!Number.isFinite(v)) return 1080;
  return Math.min(4320, Math.max(320, Math.round(v)));
}

export function exportDimensions(
  screenW: number,
  screenH: number,
  dpr: number,
): { width: number; height: number } {
  const ratio = Number.isFinite(dpr) && dpr > 0 ? Math.min(dpr, 4) : 1;
  return {
    width: clampDimension(screenW * ratio),
    height: clampDimension(screenH * ratio),
  };
}

// Deterministic pseudo-random so preview and export match exactly.
export function seededRandom(seed: number): () => number {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

export function sampleCrackPattern(): Stroke[] {
  const rand = seededRandom(42);
  const cx = 0.62;
  const cy = 0.34;
  const strokes: Stroke[] = [];
  // Radial cracks from impact point
  for (let i = 0; i < 8; i++) {
    const angle = (i / 8) * Math.PI * 2 + rand() * 0.5;
    const len = 0.22 + rand() * 0.45;
    const pts: Point[] = [{ x: cx, y: cy }];
    let x = cx;
    let y = cy;
    let a = angle;
    const steps = 7;
    for (let sIdx = 0; sIdx < steps; sIdx++) {
      a += (rand() - 0.5) * 0.7;
      x += Math.cos(a) * (len / steps);
      y += Math.sin(a) * (len / steps) * 0.55;
      pts.push({ x: clamp01(x), y: clamp01(y) });
    }
    strokes.push({ points: pts, width: 0.004 });
  }
  // A long corner crack
  strokes.push({
    points: [
      { x: 0.02, y: 0.98 },
      { x: 0.14, y: 0.86 },
      { x: 0.2, y: 0.78 },
      { x: 0.34, y: 0.7 },
      { x: 0.42, y: 0.6 },
    ],
    width: 0.0035,
  });
  return strokes;
}

function clamp01(v: number): number {
  return Math.min(1, Math.max(0, v));
}

type Ctx = CanvasRenderingContext2D;

function traceStroke(ctx: Ctx, stroke: Stroke, w: number, h: number) {
  if (stroke.points.length === 0) return;
  ctx.beginPath();
  ctx.moveTo(stroke.points[0].x * w, stroke.points[0].y * h);
  for (const p of stroke.points.slice(1)) ctx.lineTo(p.x * w, p.y * h);
  if (stroke.points.length === 1) {
    ctx.lineTo(stroke.points[0].x * w + 0.1, stroke.points[0].y * h + 0.1);
  }
}

function strokeAll(
  ctx: Ctx,
  strokes: Stroke[],
  w: number,
  h: number,
  opts: {
    color: string | ((i: number) => string);
    widthScale: number;
    alpha?: number;
    glow?: string;
    glowBlur?: number;
    composite?: GlobalCompositeOperation;
  },
) {
  ctx.save();
  ctx.lineCap = "round";
  ctx.lineJoin = "round";
  if (opts.composite) ctx.globalCompositeOperation = opts.composite;
  if (opts.alpha !== undefined) ctx.globalAlpha = opts.alpha;
  if (opts.glow) {
    ctx.shadowColor = opts.glow;
    ctx.shadowBlur = (opts.glowBlur ?? 0.02) * w;
  }
  strokes.forEach((s, i) => {
    ctx.strokeStyle = typeof opts.color === "function" ? opts.color(i) : opts.color;
    ctx.lineWidth = Math.max(1, s.width * w * opts.widthScale);
    traceStroke(ctx, s, w, h);
    ctx.stroke();
  });
  ctx.restore();
}

function bgGradient(ctx: Ctx, w: number, h: number, stops: [number, string][]) {
  const g = ctx.createLinearGradient(0, 0, w * 0.3, h);
  for (const [o, c] of stops) g.addColorStop(o, c);
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, w, h);
}

function blobs(
  ctx: Ctx,
  w: number,
  h: number,
  rand: () => number,
  count: number,
  colors: string[],
  alpha: number,
  maxR: number,
) {
  ctx.save();
  ctx.globalAlpha = alpha;
  for (let i = 0; i < count; i++) {
    ctx.fillStyle = colors[Math.floor(rand() * colors.length)];
    ctx.beginPath();
    ctx.ellipse(
      rand() * w,
      rand() * h,
      (0.03 + rand() * maxR) * w,
      (0.02 + rand() * maxR * 0.7) * w,
      rand() * Math.PI,
      0,
      Math.PI * 2,
    );
    ctx.fill();
  }
  ctx.restore();
}

export function drawWallpaper(
  ctx: Ctx,
  w: number,
  h: number,
  strokes: Stroke[],
  style: StyleId,
) {
  const rand = seededRandom(style.length * 1000 + 7);
  switch (style) {
    case "kintsugi": {
      bgGradient(ctx, w, h, [
        [0, "#17130e"],
        [0.55, "#0d0b09"],
        [1, "#050404"],
      ]);
      blobs(ctx, w, h, rand, 26, ["#241c12", "#1a1510", "#2b2114"], 0.5, 0.35);
      strokeAll(ctx, strokes, w, h, {
        color: "#8a5a12",
        widthScale: 3.2,
        alpha: 0.55,
        glow: "#d99a26",
        glowBlur: 0.035,
      });
      strokeAll(ctx, strokes, w, h, {
        color: "#f2c14e",
        widthScale: 1.5,
        glow: "#ffcf5e",
        glowBlur: 0.02,
      });
      strokeAll(ctx, strokes, w, h, { color: "#fff3cf", widthScale: 0.55 });
      break;
    }
    case "lightning": {
      bgGradient(ctx, w, h, [
        [0, "#0b1026"],
        [0.6, "#131a3a"],
        [1, "#05070f"],
      ]);
      blobs(ctx, w, h, rand, 34, ["#1d2748", "#232f57", "#151d38"], 0.55, 0.4);
      // rain specks
      ctx.save();
      ctx.fillStyle = "#aebfff";
      ctx.globalAlpha = 0.35;
      for (let i = 0; i < 260; i++) {
        ctx.fillRect(rand() * w, rand() * h, Math.max(1, w * 0.0016), h * 0.008);
      }
      ctx.restore();
      strokeAll(ctx, strokes, w, h, {
        color: "#3d6bff",
        widthScale: 3.4,
        alpha: 0.5,
        glow: "#6ea8ff",
        glowBlur: 0.04,
      });
      strokeAll(ctx, strokes, w, h, {
        color: "#bcd6ff",
        widthScale: 1.4,
        glow: "#dbe9ff",
        glowBlur: 0.022,
      });
      strokeAll(ctx, strokes, w, h, { color: "#ffffff", widthScale: 0.5 });
      break;
    }
    case "neon": {
      bgGradient(ctx, w, h, [
        [0, "#05060a"],
        [1, "#0a0614"],
      ]);
      // dot grid
      ctx.save();
      ctx.fillStyle = "#23283d";
      const step = w / 18;
      for (let x = step / 2; x < w; x += step)
        for (let y = step / 2; y < h; y += step) {
          ctx.beginPath();
          ctx.arc(x, y, Math.max(1, w * 0.0022), 0, Math.PI * 2);
          ctx.fill();
        }
      ctx.restore();
      const palette = ["#ff2ea6", "#00e5ff", "#7c4dff", "#00ffa3"];
      strokeAll(ctx, strokes, w, h, {
        color: (i) => palette[i % palette.length],
        widthScale: 2.6,
        alpha: 0.45,
        glow: "#ff2ea6",
        glowBlur: 0.03,
      });
      strokeAll(ctx, strokes, w, h, {
        color: (i) => palette[i % palette.length],
        widthScale: 1.1,
        glow: "#00e5ff",
        glowBlur: 0.016,
      });
      // nodes
      ctx.save();
      strokes.forEach((s, i) => {
        ctx.fillStyle = palette[i % palette.length];
        for (const p of s.points.filter((_, j) => j % 4 === 0)) {
          ctx.beginPath();
          ctx.arc(p.x * w, p.y * h, Math.max(1.6, w * 0.006), 0, Math.PI * 2);
          ctx.fill();
        }
      });
      ctx.restore();
      break;
    }
    case "stained": {
      bgGradient(ctx, w, h, [
        [0, "#1b1440"],
        [0.6, "#241257"],
        [1, "#0d0a26"],
      ]);
      blobs(
        ctx,
        w,
        h,
        rand,
        42,
        ["#3b2a8f", "#7a1f5c", "#14507a", "#8f6a1f", "#1f7a5c", "#5c1f7a"],
        0.5,
        0.34,
      );
      const glass = ["#ffb300", "#ff4081", "#40c4ff", "#69f0ae", "#b388ff", "#ff7043"];
      strokeAll(ctx, strokes, w, h, {
        color: (i) => glass[i % glass.length],
        widthScale: 4.6,
        alpha: 0.85,
        glow: "#ffffff",
        glowBlur: 0.012,
      });
      strokeAll(ctx, strokes, w, h, { color: "#0a0a12", widthScale: 1.15 });
      strokeAll(ctx, strokes, w, h, {
        color: "rgba(255,255,255,0.75)",
        widthScale: 0.35,
      });
      break;
    }
    case "camouflage": {
      bgGradient(ctx, w, h, [
        [0, "#20242c"],
        [1, "#14171d"],
      ]);
      blobs(
        ctx,
        w,
        h,
        rand,
        320,
        ["#2c313c", "#3a3f4a", "#232833", "#454b58", "#1c2029", "#565e6d"],
        0.75,
        0.16,
      );
      // fine speckle noise to break up crack visibility
      ctx.save();
      for (let i = 0; i < 2600; i++) {
        ctx.fillStyle = rand() > 0.5 ? "#4a5160" : "#171b22";
        ctx.globalAlpha = 0.5;
        ctx.fillRect(rand() * w, rand() * h, Math.max(1, w * 0.003), Math.max(1, w * 0.003));
      }
      ctx.restore();
      strokeAll(ctx, strokes, w, h, {
        color: "#39404d",
        widthScale: 1.2,
        alpha: 0.5,
      });
      break;
    }
  }
}

export function drawAlignmentPattern(ctx: Ctx, w: number, h: number) {
  ctx.fillStyle = "#101014";
  ctx.fillRect(0, 0, w, h);
  ctx.strokeStyle = "#3a3a44";
  ctx.lineWidth = Math.max(1, w * 0.002);
  for (let i = 1; i < 4; i++) {
    ctx.beginPath();
    ctx.moveTo((w / 4) * i, 0);
    ctx.lineTo((w / 4) * i, h);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(0, (h / 4) * i);
    ctx.lineTo(w, (h / 4) * i);
    ctx.stroke();
  }
  // corner markers
  const m = w * 0.06;
  const L = w * 0.16;
  ctx.strokeStyle = "#ffd54f";
  ctx.lineWidth = Math.max(2, w * 0.008);
  const corners: [number, number, number, number][] = [
    [m, m, 1, 1],
    [w - m, m, -1, 1],
    [m, h - m, 1, -1],
    [w - m, h - m, -1, -1],
  ];
  for (const [x, y, sx, sy] of corners) {
    ctx.beginPath();
    ctx.moveTo(x + sx * L, y);
    ctx.lineTo(x, y);
    ctx.lineTo(x, y + sy * L);
    ctx.stroke();
  }
  // centre cross + circle
  ctx.strokeStyle = "#4fc3f7";
  ctx.beginPath();
  ctx.moveTo(w / 2 - L / 2, h / 2);
  ctx.lineTo(w / 2 + L / 2, h / 2);
  ctx.moveTo(w / 2, h / 2 - L / 2);
  ctx.lineTo(w / 2, h / 2 + L / 2);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(w / 2, h / 2, w * 0.18, 0, Math.PI * 2);
  ctx.stroke();
  ctx.fillStyle = "#ffffff";
  ctx.font = `600 ${Math.round(w * 0.045)}px system-ui, sans-serif`;
  ctx.textAlign = "center";
  ctx.fillText("Alignment test", w / 2, h * 0.16);
  ctx.font = `${Math.round(w * 0.032)}px system-ui, sans-serif`;
  ctx.fillStyle = "#bdbdc7";
  ctx.fillText(`${w} × ${h}`, w / 2, h * 0.16 + w * 0.07);
  ctx.fillText("Corners should sit near screen edges,", w / 2, h * 0.86);
  ctx.fillText("not cut off or floating far inside.", w / 2, h * 0.86 + w * 0.05);
}

export interface AiCompositeOptions {
  /** Glow strength multiplier, 0.3 (subtle) .. 1.6 (blazing). Default 1. */
  intensity?: number;
  /** Glow colour matching the crack's meaning (sword gold, lightning blue…). */
  glow?: { r: number; g: number; b: number };
}

/** Composite exact traced cracks over an AI-generated image so the crack
 * feels embedded in the scene, not pasted on: wide halo, light spill
 * onto the scene, sparks/particles near the impact point and along the
 * branches, blend modes, glow strongest at impact fading outward.
 * Deterministic (seeded) so preview and export match exactly. */
export function drawAiWallpaper(
  ctx: Ctx, w: number, h: number,
  image: CanvasImageSource & { width: number; height: number },
  strokes: Stroke[], impact: Point,
  opts: AiCompositeOptions = {},
) {
  const intensity = Math.min(1.6, Math.max(0.3, opts.intensity ?? 1));
  const glow = opts.glow ?? { r: 255, g: 205, b: 110 };
  const rgba = (a: number, lift = 0) =>
    `rgba(${Math.min(255, glow.r + lift)},${Math.min(255, glow.g + lift)},${Math.min(255, glow.b + lift)},${Math.max(0, Math.min(1, a))})`;
  // cover-fit AI image
  const scale = Math.max(w / image.width, h / image.height);
  const dw = image.width * scale, dh = image.height * scale;
  ctx.fillStyle = "#000"; ctx.fillRect(0, 0, w, h);
  ctx.drawImage(image, (w - dw) / 2, (h - dh) / 2, dw, dh);
  // Darken + vignette the scene so the glowing crack is the focal
  // point (test generations were bright/busy and the crack got lost),
  // and a bottom gradient softens the free provider's watermark area.
  ctx.save();
  ctx.fillStyle = "rgba(0,0,10,0.28)"; ctx.fillRect(0, 0, w, h);
  const vig = ctx.createRadialGradient(w / 2, h * 0.42, w * 0.25, w / 2, h * 0.5, h * 0.75);
  vig.addColorStop(0, "rgba(0,0,0,0)"); vig.addColorStop(1, "rgba(0,0,0,0.55)");
  ctx.fillStyle = vig; ctx.fillRect(0, 0, w, h);
  const bottom = ctx.createLinearGradient(0, h * 0.9, 0, h);
  bottom.addColorStop(0, "rgba(0,0,0,0)"); bottom.addColorStop(1, "rgba(0,0,0,0.75)");
  ctx.fillStyle = bottom; ctx.fillRect(0, h * 0.9, w, h * 0.1);
  ctx.restore();

  const ix = impact.x * w, iy = impact.y * h;
  // Light spill: the crack illuminates the scene around it.
  ctx.save();
  ctx.globalCompositeOperation = "soft-light";
  const spill = ctx.createRadialGradient(ix, iy, 0, ix, iy, w * 0.95);
  spill.addColorStop(0, rgba(0.95 * intensity));
  spill.addColorStop(0.55, rgba(0.45 * intensity));
  spill.addColorStop(1, rgba(0));
  ctx.fillStyle = spill; ctx.fillRect(0, 0, w, h);
  ctx.restore();
  // Bright burst at impact.
  ctx.save(); ctx.globalCompositeOperation = "screen";
  const burst = ctx.createRadialGradient(ix, iy, 0, ix, iy, w * 0.55);
  burst.addColorStop(0, rgba(0.6 * intensity, 45));
  burst.addColorStop(0.35, rgba(0.2 * intensity, 20));
  burst.addColorStop(1, rgba(0));
  ctx.fillStyle = burst; ctx.fillRect(0, 0, w, h);
  ctx.restore();

  const glowAt = (p: Point) => {
    const d = Math.hypot(p.x - impact.x, (p.y - impact.y) * 0.55);
    return Math.max(0.05, Math.pow(1 - Math.min(1, d / 0.8), 1.4));
  };
  // Dark underlay first: a soft shadow trench under the glow makes
  // the fracture look carved into the scene, not pasted on top.
  ctx.save(); ctx.lineCap = "round"; ctx.lineJoin = "round";
  ctx.shadowColor = "rgba(0,0,0,0.9)"; ctx.shadowBlur = 0.012 * w;
  for (const s of strokes) {
    ctx.strokeStyle = "rgba(0,0,0,0.55)";
    ctx.lineWidth = Math.max(2, s.width * w * 3.2);
    traceStroke(ctx, s, w, h); ctx.stroke();
  }
  ctx.restore();
  ctx.save(); ctx.lineCap = "round"; ctx.lineJoin = "round";
  ctx.globalCompositeOperation = "screen";
  // Halo -> body -> hot core. Wider/softer passes embed the crack in
  // the scene's lighting; the thin core keeps exact alignment readable.
  for (const pass of [
    { widthScale: 7, alpha: 0.16, blur: 0.05 },
    { widthScale: 3.4, alpha: 0.38, blur: 0.026 },
    { widthScale: 1.5, alpha: 0.85, blur: 0.012 },
    { widthScale: 0.55, alpha: 1, blur: 0.004 },
  ]) {
    ctx.shadowColor = rgba(0.9); ctx.shadowBlur = pass.blur * w * intensity;
    for (const s of strokes) {
      for (let i = 1; i < s.points.length; i++) {
        const a = s.points[i - 1], b = s.points[i];
        const g = (glowAt(a) + glowAt(b)) / 2;
        ctx.strokeStyle = rgba(pass.alpha * g * intensity, Math.round(50 * g));
        ctx.lineWidth = Math.max(1, s.width * w * pass.widthScale * (0.6 + 0.7 * g) * (0.75 + 0.35 * intensity));
        ctx.beginPath(); ctx.moveTo(a.x * w, a.y * h); ctx.lineTo(b.x * w, b.y * h); ctx.stroke();
      }
      if (s.points.length === 1) {
        const p = s.points[0];
        ctx.fillStyle = rgba(0.9 * intensity, 40);
        ctx.beginPath(); ctx.arc(p.x * w, p.y * h, Math.max(2, w * 0.006), 0, Math.PI * 2); ctx.fill();
      }
    }
  }
  ctx.restore();

  // Sparks / particles: dense at impact, scattered along branches.
  const rand = seededRandom(20261218);
  ctx.save(); ctx.globalCompositeOperation = "screen";
  const spark = (x: number, y: number, r: number, a: number) => {
    ctx.fillStyle = rgba(a * intensity, 55);
    ctx.shadowColor = rgba(0.9); ctx.shadowBlur = r * 4;
    ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fill();
  };
  const impactSparks = Math.round(70 * intensity);
  for (let i = 0; i < impactSparks; i++) {
    const ang = rand() * Math.PI * 2;
    const dist = Math.pow(rand(), 1.8) * w * 0.34;
    spark(ix + Math.cos(ang) * dist, iy + Math.sin(ang) * dist * 0.8,
      Math.max(0.8, w * (0.0012 + rand() * 0.0032)), 0.25 + rand() * 0.65);
  }
  for (const s of strokes) {
    for (const p of s.points) {
      if (rand() > 0.16 * intensity) continue;
      const g = glowAt(p);
      spark(p.x * w + (rand() - 0.5) * w * 0.035,
        p.y * h + (rand() - 0.5) * w * 0.035,
        Math.max(0.7, w * (0.001 + rand() * 0.0024)), 0.5 * g);
    }
  }
  ctx.restore();
}

/** Mapping between the visible tracing pad and the full physical screen.
 * On iPhone Safari the pad only covers the visual viewport (Safari's
 * bottom toolbar covers a strip of the screen), while the exported
 * wallpaper covers the whole screen. Traced points must therefore be
 * stored in full-screen normalised coordinates:
 *   screenX = (leftInset + padX) / screenW
 *   screenY = (topInset + padY) / screenH
 * where topInset is the physical offset of the pad's top edge from the
 * top of the screen (status bar / notch area). The inverse maps a
 * stored point back to pad pixels for rendering, so lines never shift
 * when browser chrome shows/hides or controls toggle. The strip behind
 * Safari's toolbar cannot be traced in-browser; adding the site to the
 * Home Screen (standalone/fullscreen) makes pad == screen. */
export interface PadMapping {
  padW: number; // visible pad width, CSS px
  padH: number; // visible pad height, CSS px
  screenW: number; // full screen width, CSS px
  screenH: number; // full screen height, CSS px
  leftInset: number; // pad left edge offset from screen left, CSS px
  topInset: number; // pad top edge offset from screen top, CSS px
}

export function mapPadToScreen(
  padX: number,
  padY: number,
  m: PadMapping,
): Point {
  return {
    x: clamp01((m.leftInset + padX) / Math.max(1, m.screenW)),
    y: clamp01((m.topInset + padY) / Math.max(1, m.screenH)),
  };
}

export function mapScreenToPad(p: Point, m: PadMapping): { x: number; y: number } {
  return {
    x: p.x * m.screenW - m.leftInset,
    y: p.y * m.screenH - m.topInset,
  };
}

/** Pen mode: the drawing tip sits above the fingertip so the user can
 * see the exact point (finger would hide the crack). A real stylus
 * (pointerType "pen", e.g. Apple Pencil) and mouse need no offset. */
export function penTipOffsetY(mode: "pen" | "finger", pointerType: string): number {
  return mode === "pen" && pointerType === "touch" ? 56 : 0;
}

/** Exponential smoothing for steadier pen lines. alpha 1 = raw point. */
export function smoothPoint(prev: Point, raw: Point, alpha: number): Point {
  const a = Math.min(1, Math.max(0, alpha));
  return {
    x: clamp01(prev.x + (raw.x - prev.x) * a),
    y: clamp01(prev.y + (raw.y - prev.y) * a),
  };
}
