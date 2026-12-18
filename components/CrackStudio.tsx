"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { CRACK_MEANINGS, crackGeometry, estimateImpact, getMeaning, type CrackMeaningId } from "@/lib/ai";
import {
  STYLES,
  clampDimension,
  drawAiWallpaper,
  drawAlignmentPattern,
  drawWallpaper,
  exportDimensions,
  mapPadToScreen,
  penTipOffsetY,
  sampleCrackPattern,
  smoothPoint,
  type PadMapping,
  type Point,
  type Stroke,
  type StyleId,
} from "@/lib/wallpaper";

const PREVIEW_W = 540;

export default function CrackStudio() {
  const previewRef = useRef<HTMLCanvasElement>(null);
  const padRef = useRef<HTMLCanvasElement>(null);
  const loupeRef = useRef<HTMLCanvasElement>(null);
  const padContainerRef = useRef<HTMLDivElement>(null);
  const drawingRef = useRef<Stroke | null>(null);
  const [padOpen, setPadOpen] = useState(false);
  const [controlsOpen, setControlsOpen] = useState(true);
  const [strokes, setStrokes] = useState<Stroke[]>([]);
  const [style, setStyle] = useState<StyleId>("kintsugi");
  const [brush, setBrush] = useState(3);
  const [tool, setTool] = useState<"pen" | "finger">("pen");
  // Pen tip position in pad CSS px (offset above fingertip in pen mode)
  const [penTip, setPenTip] = useState<{ x: number; y: number } | null>(null);
  const [showGuide, setShowGuide] = useState(true);
  const [exportW, setExportW] = useState(1080);
  const [exportH, setExportH] = useState(2400);
  const [message, setMessage] = useState<string | null>(null);
  const [padSize, setPadSize] = useState({ w: 540, h: 1170 });
  const [meaningId, setMeaningId] = useState<CrackMeaningId>("sword");
  const [aiPrompt, setAiPrompt] = useState<string>(CRACK_MEANINGS[0].prompt);
  const [glowIntensity, setGlowIntensity] = useState(1);
  const designRef = useRef<HTMLDivElement>(null);
  const [impact, setImpact] = useState<Point | null>(null);
  const [aiImage, setAiImage] = useState<HTMLImageElement | null>(null);
  const [aiBusy, setAiBusy] = useState(false);
  const [aiElapsed, setAiElapsed] = useState(0);
  const [aiError, setAiError] = useState<string | null>(null);
  const [aiSeed, setAiSeed] = useState<number | null>(null);
  const effectiveImpact = impact ?? estimateImpact(strokes);
  const meaning = getMeaning(meaningId);
  const geometry = crackGeometry(strokes, effectiveImpact);
  // CSS-pixel size/offset of the visual viewport. The pad container is
  // sized from this (not layout flow) so it fills the real screen
  // edge-to-edge on iOS Safari, where 100dvh alone can leave gaps
  // when browser chrome shows/hides.
  const [padViewport, setPadViewport] = useState({ w: 0, h: 0, x: 0, y: 0 });
  // Pad-to-full-screen mapping: on iPhone Safari the pad covers only the
  // visual viewport (bottom toolbar covers a strip), but strokes are
  // stored in full-screen coordinates so export alignment is correct.
  const [padMapping, setPadMapping] = useState<PadMapping>({
    padW: 540, padH: 1170, screenW: 540, screenH: 1170, leftInset: 0, topInset: 0,
  });

  const aspect = exportH / Math.max(1, exportW);
  const previewH = Math.round(PREVIEW_W * Math.min(2.6, Math.max(1.2, aspect)));

  const paint = useCallback(
    (canvas: HTMLCanvasElement | null) => {
      if (!canvas) return;
      const ctx = canvas.getContext("2d");
      if (!ctx) return;
      if (aiImage && canvas === previewRef.current) {
        drawAiWallpaper(ctx, canvas.width, canvas.height, aiImage, strokes, effectiveImpact, { intensity: glowIntensity, glow: meaning.glow });
        return;
      }
      drawWallpaper(ctx, canvas.width, canvas.height, strokes, style);
      if (showGuide) {
        ctx.save();
        ctx.strokeStyle = "rgba(255,255,255,0.85)";
        ctx.lineCap = "round";
        ctx.lineJoin = "round";
        for (const s of strokes) {
          ctx.lineWidth = Math.max(1, s.width * canvas.width);
          ctx.beginPath();
          s.points.forEach((p, i) => {
            const x = p.x * canvas.width;
            const y = p.y * canvas.height;
            if (i === 0) ctx.moveTo(x, y);
            else ctx.lineTo(x, y);
          });
          ctx.stroke();
        }
        ctx.restore();
      }
    },
    [strokes, style, showGuide, aiImage, effectiveImpact, glowIntensity, meaning.glow],
  );

  useEffect(() => {
    paint(previewRef.current);
  }, [paint, previewH, padOpen]);

  useEffect(() => {
    if (!padOpen) return;
    const canvas = padRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    // Render the visible slice of the full-screen wallpaper: stored
    // points are full-screen fractions, the pad shows only the part
    // inside the visual viewport. Lines therefore stay glued to the
    // physical cracks when Safari chrome shows/hides.
    const m = padMapping;
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.fillStyle = "#000";
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.translate(
      (-m.leftInset / Math.max(1, m.padW)) * canvas.width,
      (-m.topInset / Math.max(1, m.padH)) * canvas.height,
    );
    ctx.scale(m.screenW / Math.max(1, m.padW), m.screenH / Math.max(1, m.padH));
    drawWallpaper(ctx, canvas.width, canvas.height, strokes, style);
    if (showGuide) {
      ctx.save();
      ctx.strokeStyle = "rgba(255,255,255,0.9)";
      ctx.lineCap = "round";
      ctx.lineJoin = "round";
      for (const st of strokes) {
        ctx.lineWidth = Math.max(1, st.width * canvas.width);
        ctx.beginPath();
        st.points.forEach((pt, i) => {
          const x = pt.x * canvas.width;
          const y = pt.y * canvas.height;
          if (i === 0) ctx.moveTo(x, y);
          else ctx.lineTo(x, y);
        });
        ctx.stroke();
      }
      ctx.restore();
    }
    ctx.setTransform(1, 0, 0, 1, 0, 0);
  }, [padOpen, padSize, padMapping, strokes, style, showGuide]);

  // Magnifier loupe: zoomed view around the pen tip while drawing.
  useEffect(() => {
    const loupe = loupeRef.current;
    const pad = padRef.current;
    if (!loupe || !pad || !penTip || padViewport.w === 0) return;
    const ctx = loupe.getContext("2d");
    if (!ctx) return;
    const zoom = 2.5;
    const srcW = (pad.width * (132 / padViewport.w)) / zoom;
    const srcH = (pad.height * (132 / padViewport.h)) / zoom;
    const cx = (penTip.x / padViewport.w) * pad.width;
    const cy = (penTip.y / padViewport.h) * pad.height;
    ctx.fillStyle = "#000";
    ctx.fillRect(0, 0, loupe.width, loupe.height);
    ctx.drawImage(pad, cx - srcW / 2, cy - srcH / 2, srcW, srcH, 0, 0, loupe.width, loupe.height);
    ctx.strokeStyle = "rgba(251,191,36,0.95)";
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(loupe.width / 2 - 14, loupe.height / 2);
    ctx.lineTo(loupe.width / 2 + 14, loupe.height / 2);
    ctx.moveTo(loupe.width / 2, loupe.height / 2 - 14);
    ctx.lineTo(loupe.width / 2, loupe.height / 2 + 14);
    ctx.stroke();
  }, [penTip, strokes, style, padViewport]);

  const detectSize = useCallback((announce = true) => {
    const dims = exportDimensions(
      window.screen.width,
      window.screen.height,
      window.devicePixelRatio || 1,
    );
    setExportW(dims.width);
    setExportH(dims.height);
    if (announce)
      setMessage(
        `Detected screen ${window.screen.width}×${window.screen.height} CSS px × ${window.devicePixelRatio || 1} = ${dims.width}×${dims.height}.`,
      );
    return dims;
  }, []);

  useEffect(() => {
    detectSize(false);
  }, [detectSize]);

  // Size the pad canvas to the real viewport (phone screen) and keep it
  // correct on resize / orientation change.
  useEffect(() => {
    if (!padOpen) return;
    const update = () => {
      const vv = window.visualViewport;
      const cssW = Math.round(vv?.width ?? window.innerWidth);
      const cssH = Math.round(vv?.height ?? window.innerHeight);
      setPadViewport({
        w: cssW,
        h: cssH,
        x: Math.round(vv?.offsetLeft ?? 0),
        y: Math.round(vv?.offsetTop ?? 0),
      });
      const dpr = Math.min(2, window.devicePixelRatio || 1);
      setPadSize({
        w: Math.round(cssW * dpr),
        h: Math.round(cssH * dpr),
      });
      // Full-screen mapping. Only when the pad spans (nearly) the whole
      // device width; on desktop windows pad == screen mapping.
      const portrait = cssH >= cssW;
      const devW = portrait
        ? Math.min(window.screen.width, window.screen.height)
        : Math.max(window.screen.width, window.screen.height);
      const devH = portrait
        ? Math.max(window.screen.width, window.screen.height)
        : Math.min(window.screen.width, window.screen.height);
      const standalone =
        window.matchMedia("(display-mode: standalone)").matches ||
        window.matchMedia("(display-mode: fullscreen)").matches ||
        (window.navigator as { standalone?: boolean }).standalone === true ||
        Boolean(document.fullscreenElement);
      if (!standalone && devW > 0 && cssW / devW > 0.92 && devH >= cssH) {
        // Probe safe-area insets: pad top sits below status bar/notch.
        const probe = document.createElement("div");
        probe.style.cssText =
          "position:fixed;visibility:hidden;padding-top:env(safe-area-inset-top);padding-left:env(safe-area-inset-left)";
        document.body.appendChild(probe);
        const cs = getComputedStyle(probe);
        const safeTop = parseFloat(cs.paddingTop) || 0;
        const safeLeft = parseFloat(cs.paddingLeft) || 0;
        probe.remove();
        setPadMapping({
          padW: cssW,
          padH: cssH,
          screenW: devW,
          screenH: devH,
          leftInset: Math.min(safeLeft, Math.max(0, devW - cssW)),
          topInset: Math.min(safeTop, Math.max(0, devH - cssH)),
        });
      } else {
        setPadMapping({
          padW: cssW, padH: cssH, screenW: cssW, screenH: cssH,
          leftInset: 0, topInset: 0,
        });
      }
    };
    update();
    window.addEventListener("resize", update);
    window.addEventListener("scroll", update, { passive: true });
    window.addEventListener("orientationchange", update);
    document.addEventListener("fullscreenchange", update);
    window.visualViewport?.addEventListener("resize", update);
    window.visualViewport?.addEventListener("scroll", update);
    return () => {
      window.removeEventListener("resize", update);
      window.removeEventListener("scroll", update);
      window.removeEventListener("orientationchange", update);
      document.removeEventListener("fullscreenchange", update);
      window.visualViewport?.removeEventListener("resize", update);
      window.visualViewport?.removeEventListener("scroll", update);
    };
  }, [padOpen]);

  // Lock page scroll only while the pad is open; landing scrolls normally.
  useEffect(() => {
    if (!padOpen) return;
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = prev;
    };
  }, [padOpen]);

  async function openPad() {
    detectSize(false);
    setPadOpen(true);
    setControlsOpen(true);
    // Fullscreen where supported (Android/desktop). iOS Safari limits
    // element fullscreen, so the fixed 100dvh overlay is the fallback.
    requestAnimationFrame(() => {
      const el = padContainerRef.current;
      if (el && document.fullscreenEnabled && !document.fullscreenElement) {
        el.requestFullscreen?.().catch(() => {
          /* overlay fallback already covers the screen */
        });
      }
    });
  }

  async function closePad() {
    setPadOpen(false);
    if (document.fullscreenElement) {
      await document.exitFullscreen().catch(() => {});
    }
  }

  // The clear next step after tracing: OK -> design section, with the
  // traced cracks carried over. Separate from ✕ Close (just exit pad).
  async function okDesign() {
    if (strokes.length === 0) {
      setMessage("Trace at least one crack line first — or tap Sample — then tap ✓ OK.");
      setControlsOpen(true);
      return;
    }
    await closePad();
    setMessage(
      `✓ ${strokes.length} crack line${strokes.length === 1 ? "" : "s"} saved. Now choose what your crack becomes below, then generate or pick a style.`,
    );
    requestAnimationFrame(() => {
      setTimeout(() => {
        designRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
      }, 60);
    });
  }

  function chooseMeaning(id: CrackMeaningId) {
    setMeaningId(id);
    const m = getMeaning(id);
    if (id !== "custom") setAiPrompt(m.prompt);
    else if (CRACK_MEANINGS.some((x) => x.prompt === aiPrompt)) setAiPrompt("");
  }

  // Pad CSS px of the drawing tip. In pen mode with a fingertip the tip
  // is offset above the finger so the exact point stays visible; a real
  // stylus (Apple Pencil) or mouse draws exactly where it touches.
  function tipFromEvent(e: React.PointerEvent<HTMLCanvasElement>) {
    const rect = e.currentTarget.getBoundingClientRect();
    const offset = penTipOffsetY(tool, e.pointerType);
    return {
      x: Math.min(rect.width, Math.max(0, e.clientX - rect.left)),
      y: Math.min(rect.height, Math.max(0, e.clientY - rect.top - offset)),
    };
  }

  function pointFromEvent(e: React.PointerEvent<HTMLCanvasElement>): Point {
    const tip = tipFromEvent(e);
    return mapPadToScreen(tip.x, tip.y, padMapping);
  }

  function onPointerDown(e: React.PointerEvent<HTMLCanvasElement>) {
    e.preventDefault();
    e.currentTarget.setPointerCapture(e.pointerId);
    setPenTip(tipFromEvent(e));
    const pressure =
      e.pointerType === "pen" && e.pressure > 0 ? 0.7 + 0.6 * e.pressure : 1;
    const stroke: Stroke = {
      points: [pointFromEvent(e)],
      width: (brush / 1000) * pressure,
    };
    drawingRef.current = stroke;
    setStrokes((prev) => [...prev, stroke]);
  }

  function onPointerMove(e: React.PointerEvent<HTMLCanvasElement>) {
    // Show the pen tip for stylus/mouse hover too.
    if (!drawingRef.current) {
      if (e.pointerType !== "touch") setPenTip(tipFromEvent(e));
      return;
    }
    e.preventDefault();
    setPenTip(tipFromEvent(e));
    const events =
      typeof e.nativeEvent.getCoalescedEvents === "function"
        ? e.nativeEvent.getCoalescedEvents()
        : [];
    const raws: Point[] =
      events.length > 0
        ? events.map((ev) => {
            const rect = e.currentTarget.getBoundingClientRect();
            const offset = penTipOffsetY(tool, ev.pointerType);
            return mapPadToScreen(
              Math.min(rect.width, Math.max(0, ev.clientX - rect.left)),
              Math.min(rect.height, Math.max(0, ev.clientY - rect.top - offset)),
              padMapping,
            );
          })
        : [pointFromEvent(e)];
    let pts = drawingRef.current.points;
    for (const raw of raws) {
      const last = pts[pts.length - 1];
      const p = smoothPoint(last, raw, tool === "pen" ? 0.55 : 0.8);
      if (Math.hypot(p.x - last.x, p.y - last.y) < (tool === "pen" ? 0.0015 : 0.004))
        continue;
      pts = [...pts, p];
    }
    if (pts === drawingRef.current.points) return;
    drawingRef.current = { ...drawingRef.current, points: pts };
    const current = drawingRef.current;
    setStrokes((prev) => [...prev.slice(0, -1), current]);
  }

  function endStroke() {
    drawingRef.current = null;
    setPenTip(null);
  }

  function download(canvas: HTMLCanvasElement, filename: string) {
    canvas.toBlob((blob) => {
      if (!blob) {
        setMessage("Download failed in this browser. Try Chrome or Safari.");
        return;
      }
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = filename;
      a.click();
      setTimeout(() => URL.revokeObjectURL(url), 4000);
    }, "image/png");
  }

  function exportWallpaper() {
    if (strokes.length === 0) {
      setMessage("Trace at least one crack first — or tap “Sample” to try it.");
      return;
    }
    const w = clampDimension(exportW);
    const h = clampDimension(exportH);
    const canvas = document.createElement("canvas");
    canvas.width = w;
    canvas.height = h;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    if (aiImage) drawAiWallpaper(ctx, w, h, aiImage, strokes, effectiveImpact, { intensity: glowIntensity, glow: meaning.glow });
    else drawWallpaper(ctx, w, h, strokes, style);
    download(canvas, `crack-wallpaper-${aiImage ? "ai" : style}-${w}x${h}.png`);
    setMessage(
      `Downloaded ${w}×${h} PNG. Set it as wallpaper with parallax/zoom OFF and no cropping, so the art lines up with your real cracks.`,
    );
  }

  function exportAlignment() {
    const w = clampDimension(exportW);
    const h = clampDimension(exportH);
    const canvas = document.createElement("canvas");
    canvas.width = w;
    canvas.height = h;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    drawAlignmentPattern(ctx, w, h);
    download(canvas, `crack-wallpaper-alignment-${w}x${h}.png`);
    setMessage(
      "Alignment test downloaded. Set it as wallpaper first: corner marks should sit near your screen edges. If they are cut off, disable parallax and fit-to-screen.",
    );
  }

  async function generateAi(newSeed = false) {
    if (strokes.length === 0) {
      setAiError("Trace your cracks first (or tap Sample in the pad), then generate.");
      return;
    }
    const today = new Date().toISOString().slice(0, 10);
    const key = `crack-ai-${today}`;
    const used = Number(localStorage.getItem(key) || 0);
    if (used >= 10) { setAiError("Daily free AI limit reached on this device (10). Free styles still work."); return; }
    setAiBusy(true); setAiError(null); setAiElapsed(0);
    const started = Date.now();
    const tick = setInterval(() => setAiElapsed(Math.round((Date.now() - started) / 1000)), 1000);
    try {
      const seed = newSeed || aiSeed === null ? Math.floor(Math.random() * 1e9) : aiSeed;
      const res = await fetch("/api/generate", {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ prompt: aiPrompt, meaningId, crackSummary: geometry.summary, impact: effectiveImpact, width: exportW, height: exportH, seed }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error || "AI generation failed. Try again.");
      const img = new Image();
      await new Promise<void>((resolve, reject) => { img.onload = () => resolve(); img.onerror = () => reject(new Error("Could not load AI image.")); img.src = data.image; });
      setAiImage(img); setAiSeed(data.seed ?? seed);
      localStorage.setItem(key, String(used + 1));
      setMessage("AI scene created with your exact cracks glowing on top. Download it below at your screen size.");
    } catch (e) {
      setAiError(e instanceof Error ? e.message : "AI generation failed.");
    } finally { clearInterval(tick); setAiBusy(false); }
  }

  const styleName = STYLES.find((s) => s.id === style)?.name ?? style;

  return (
    <section className="mx-auto w-full max-w-5xl px-4 pb-16">
      <div className="grid items-start gap-6 md:grid-cols-[minmax(0,380px)_1fr]">
        {/* Non-interactive preview: pointer-events-none so the page scrolls */}
        <div>
          <div
            className="relative mx-auto cursor-crosshair w-full max-w-[320px] overflow-hidden rounded-[2rem] border-4 border-neutral-800 bg-black shadow-2xl select-none"
            style={{ aspectRatio: `${PREVIEW_W} / ${previewH}` }}
            role="button"
            aria-label="Preview. Tap to set the AI touch point"
            onClick={(e) => {
              const r = e.currentTarget.getBoundingClientRect();
              setImpact({ x: Math.min(1, Math.max(0, (e.clientX - r.left) / r.width)), y: Math.min(1, Math.max(0, (e.clientY - r.top) / r.height)) });
            }}
          >
            <div className="pointer-events-none absolute z-10 h-5 w-5 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-amber-300 bg-amber-400/40 shadow-[0_0_18px_rgba(251,191,36,0.9)]"
              style={{ left: `${effectiveImpact.x * 100}%`, top: `${effectiveImpact.y * 100}%` }} />
            <canvas
              ref={previewRef}
              width={PREVIEW_W}
              height={previewH}
              className="block h-full w-full"
            />
            {strokes.length === 0 && (
              <div className="absolute inset-0 flex items-center justify-center p-6 text-center text-sm text-white/80">
                Your crack art preview
                <br />
                will appear here.
              </div>
            )}
          </div>
          <p className="mt-3 text-center text-xs text-neutral-500">
            Tap preview to set AI touch point. Tracing happens in the full-screen pad, sized to
            your phone screen.
          </p>
        </div>

        <div className="space-y-6">
          <div>
            <h2 className="mb-2 text-sm font-semibold tracking-wide text-neutral-300 uppercase">
              Trace your cracks
            </h2>
            <p className="mb-4 text-sm text-neutral-400">
              Open the tracing pad on the cracked phone itself and draw
              directly over the real cracks. Pen mode puts the drawing tip
              above your fingertip with a magnifier, so you can see the exact
              point. When you finish tracing, tap the green
              “✓ OK — Design my wallpaper” button in the pad.
            </p>
            <button
              onClick={openPad}
              className="w-full rounded-full bg-amber-400 px-6 py-4 text-base font-bold text-black shadow-lg transition hover:bg-amber-300 sm:w-auto"
            >
              ✏️ Open tracing pad — full screen
            </button>
            {strokes.length > 0 && (
              <button
                onClick={okDesign}
                className="mt-3 block w-full rounded-full bg-emerald-400 px-6 py-4 text-base font-bold text-black shadow-lg transition hover:bg-emerald-300 sm:w-auto"
              >
                ✓ OK — Design my wallpaper
              </button>
            )}
            <p className="mt-2 text-xs text-neutral-500">
              {strokes.length} line{strokes.length === 1 ? "" : "s"} traced ·{" "}
              {styleName} · export {exportW}×{exportH}px · nothing is uploaded
            </p>
            <p className="mt-2 text-xs text-amber-200/90">
              iPhone tip: Safari&apos;s bottom bar covers the lowest strip of
              the screen, so cracks there can&apos;t be traced in the browser.
              Tap Share → “Add to Home Screen” and open CrackWallpaper from
              there for true full screen, edge to edge.
            </p>
          </div>

          <div ref={designRef} id="design" className="scroll-mt-4 space-y-6">
          <div className="rounded-2xl border border-emerald-400/40 bg-emerald-400/10 p-4">
            <h2 className="text-base font-bold text-emerald-300">
              {strokes.length > 0
                ? "✓ Cracks saved — now design your wallpaper"
                : "Design your wallpaper"}
            </h2>
            <p className="mt-1 text-sm text-neutral-300">
              {strokes.length > 0
                ? `Your crack: ${geometry.summary}. Choose what it becomes below — the AI builds the whole scene around it — or pick an instant free style.`
                : "Trace your cracks above and tap ✓ OK in the pad, then design here."}
            </p>
          </div>
          <div>
            <h2 className="mb-2 text-sm font-semibold tracking-wide text-neutral-300 uppercase">
              Choose a style (instant, free)
            </h2>
            <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
              {STYLES.map((s) => (
                <button
                  key={s.id}
                  onClick={() => setStyle(s.id)}
                  className={`rounded-2xl border p-3 text-left transition ${
                    style === s.id
                      ? "border-amber-400 bg-amber-400/10"
                      : "border-neutral-800 bg-neutral-900 hover:border-neutral-600"
                  }`}
                >
                  <span className="block text-sm font-semibold">{s.name}</span>
                  <span className="mt-1 block text-xs text-neutral-400">{s.blurb}</span>
                </button>
              ))}
            </div>
          </div>

          <div className="rounded-3xl border border-amber-400/40 bg-amber-400/5 p-4">
            <h2 className="mb-2 text-sm font-semibold tracking-wide text-amber-300 uppercase">
              ✨ Create with AI — your crack becomes the story
            </h2>
            <p className="mb-3 text-sm text-neutral-300">
              Not a static background with lines on top: choose what your
              crack <em>becomes</em>. The AI builds the whole scene around
              your crack&apos;s real shape and position
              {strokes.length > 0 ? <> ({geometry.summary})</> : ""} — the
              subject interacts at the touch point and light emanates from
              the fracture. Your exact traced cracks are then composited
              glowing into the scene, so it still lines up with your real
              screen.
            </p>
            <h3 className="mb-2 text-sm font-semibold text-white">
              What does your crack become?
            </h3>
            <div className="mb-3 grid grid-cols-2 gap-2 sm:grid-cols-3" role="group" aria-label="What does your crack become?">
              {CRACK_MEANINGS.map((m) => (
                <button key={m.id} onClick={() => chooseMeaning(m.id)} aria-pressed={meaningId === m.id}
                  className={`rounded-2xl border p-3 text-left transition ${meaningId === m.id ? "border-amber-400 bg-amber-400/15" : "border-neutral-700 bg-neutral-900 hover:border-neutral-500"}`}>
                  <span className="block text-sm font-semibold text-white">{m.name}</span>
                  <span className="mt-1 block text-xs text-neutral-400">{m.blurb}</span>
                </button>
              ))}
            </div>
            <label className="mb-1 block text-xs font-semibold text-neutral-300" htmlFor="ai-scene">
              {meaningId === "custom" ? "Describe your scene — we automatically make your crack its centre" : "Scene description (you can edit it)"}
            </label>
            <textarea value={aiPrompt} onChange={(e) => setAiPrompt(e.target.value)} maxLength={400} rows={3}
              id="ai-scene"
              placeholder="Describe your scene… e.g. a warrior touching the screen with a glowing sword"
              className="w-full rounded-xl border border-neutral-700 bg-neutral-900 px-3 py-2 text-sm text-white"
              aria-label="Describe the AI image" />
            <p className="mt-2 text-xs text-neutral-400">
              Touch point: tap on the preview image to choose where the sword /
              finger / light touches. Currently{" "}
              {impact ? "your chosen point" : "auto-detected from your cracks"}.
              {impact && (
                <button className="ml-2 underline" onClick={() => setImpact(null)}>Reset to auto</button>
              )}
            </p>
            <label className="mt-3 flex items-center gap-3 text-sm text-neutral-300">
              Crack glow
              <input type="range" min={30} max={160} value={Math.round(glowIntensity * 100)}
                onChange={(e) => setGlowIntensity(Number(e.target.value) / 100)}
                className="w-40" aria-label="Crack glow intensity" />
              <span className="text-xs text-neutral-400">
                {glowIntensity < 0.7 ? "Subtle" : glowIntensity > 1.25 ? "Blazing" : "Bright"}
                {aiImage ? " — preview updates live" : ""}
              </span>
            </label>
            <div className="mt-3 flex flex-wrap gap-2">
              <button onClick={() => generateAi(false)} disabled={aiBusy}
                className="rounded-full bg-amber-400 px-5 py-2.5 text-sm font-bold text-black disabled:opacity-50">
                {aiBusy ? `Creating… ${aiElapsed}s (can take up to ~45s)` : aiImage ? "Generate again" : "Generate AI wallpaper"}
              </button>
              {aiImage && (
                <button onClick={() => generateAi(true)} disabled={aiBusy}
                  className="rounded-full border border-neutral-600 px-5 py-2.5 text-sm text-white disabled:opacity-50">
                  New variation
                </button>
              )}
              {aiImage && (
                <button onClick={() => setAiImage(null)} className="rounded-full border border-neutral-700 px-4 py-2.5 text-sm text-neutral-300">
                  Back to styles
                </button>
              )}
            </div>
            {aiError && <p className="mt-3 rounded-xl border border-red-900 bg-red-950/50 p-3 text-sm text-red-200">{aiError}</p>}
            <p className="mt-3 text-xs text-neutral-500">
              Honest notes: free AI service is rate-limited and may add a small
              watermark; your description and a words-only summary of your
              crack&apos;s shape are sent to the AI provider (the free model
              can&apos;t see your traced lines, so we describe them), but we
              store nothing and there is no login. Face
              likeness from a selfie is coming with a better AI model — for now
              describe the character you imagine. Daily limit: 10 generations
              per device (best-effort in this version).
            </p>
          </div>

          <div>
            <h2 className="mb-2 text-sm font-semibold tracking-wide text-neutral-300 uppercase">
              Download at your screen size
            </h2>
            <div className="flex flex-wrap items-end gap-3">
              <label className="text-sm text-neutral-300">
                Width (px)
                <input
                  type="number"
                  value={exportW}
                  min={320}
                  max={4320}
                  onChange={(e) => setExportW(Number(e.target.value))}
                  className="mt-1 block w-28 rounded-lg border border-neutral-700 bg-neutral-900 px-3 py-2 text-white"
                />
              </label>
              <label className="text-sm text-neutral-300">
                Height (px)
                <input
                  type="number"
                  value={exportH}
                  min={320}
                  max={4320}
                  onChange={(e) => setExportH(Number(e.target.value))}
                  className="mt-1 block w-28 rounded-lg border border-neutral-700 bg-neutral-900 px-3 py-2 text-white"
                />
              </label>
              <button
                className="rounded-full border border-neutral-700 px-4 py-2 text-sm"
                onClick={() => detectSize(true)}
              >
                Detect my screen
              </button>
            </div>
            <div className="mt-4 flex flex-wrap gap-2">
              <button
                className="rounded-full bg-amber-400 px-5 py-2.5 text-sm font-semibold text-black"
                onClick={exportWallpaper}
              >
                Download wallpaper PNG
              </button>
              <button
                className="rounded-full border border-neutral-700 px-5 py-2.5 text-sm"
                onClick={exportAlignment}
              >
                Download alignment test
              </button>
            </div>
            {message && !padOpen && (
              <p className="mt-3 rounded-xl border border-neutral-800 bg-neutral-900 p-3 text-sm text-neutral-200">
                {message}
              </p>
            )}
            <ol className="mt-4 list-decimal space-y-1 pl-5 text-sm text-neutral-400">
              <li>Open the tracing pad, draw over your real cracks, tap ✓ OK — Design my wallpaper.</li>
              <li>Choose what your crack becomes, generate with AI or pick a free style.</li>
              <li>Set the alignment test as wallpaper first and check the corners.</li>
              <li>Turn OFF parallax / perspective zoom and any auto-crop.</li>
              <li>Then set your crack wallpaper the same way, home and lock screen.</li>
            </ol>
          </div>
          </div>
        </div>
      </div>

      {/* Full-screen tracing pad */}
      {padOpen && (
        <div
          ref={padContainerRef}
          className="crack-pad z-50 bg-black"
          style={
            padViewport.w > 0
              ? {
                  left: `${padViewport.x}px`,
                  top: `${padViewport.y}px`,
                  width: `${padViewport.w}px`,
                  height: `${padViewport.h}px`,
                }
              : undefined
          }
          role="dialog"
          aria-modal="true"
          aria-label="Full-screen crack tracing pad"
        >
          <canvas
            ref={padRef}
            width={padSize.w}
            height={padSize.h}
            className="cursor-crosshair"
            style={{ touchAction: "none" }}
            onPointerDown={onPointerDown}
            onPointerMove={onPointerMove}
            onPointerUp={endStroke}
            onPointerCancel={endStroke}
            aria-label="Trace your screen cracks here"
          />
          {strokes.length === 0 && (
            <div className="pointer-events-none absolute inset-0 flex items-center justify-center p-8 text-center text-base text-white/85">
              Pen mode: the tip floats above your fingertip — draw over your
              real cracks and watch the magnifier.
              <br />
              When finished, tap the green ✓ OK — Design button.
            </div>
          )}

          {/* Pen tip crosshair + magnifier loupe (overlay only) */}
          {penTip && (
            <>
              <div
                className="pointer-events-none absolute z-20 h-7 w-7 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-amber-300 shadow-[0_0_12px_rgba(251,191,36,0.8)]"
                style={{ left: penTip.x, top: penTip.y }}
                aria-hidden="true"
              >
                <div className="absolute left-1/2 top-1/2 h-1 w-1 -translate-x-1/2 -translate-y-1/2 rounded-full bg-amber-300" />
              </div>
              <canvas
                ref={loupeRef}
                width={264}
                height={264}
                className="pointer-events-none absolute z-20 h-[132px] w-[132px] rounded-full border-2 border-amber-300/80 bg-black shadow-2xl"
                style={{
                  left: Math.min(
                    Math.max(8, penTip.x - 66),
                    Math.max(8, padViewport.w - 140),
                  ),
                  top:
                    penTip.y > 190
                      ? penTip.y - 176
                      : Math.min(penTip.y + 72, Math.max(8, padViewport.h - 140)),
                }}
                aria-hidden="true"
              />
            </>
          )}

          {/* Minimal floating affordance when controls are hidden:
              absolute overlay only, reserves no layout space, so the
              canvas truly occupies the full screen. */}
          {!controlsOpen && (
            <>
            <button
              onClick={okDesign}
              className="absolute z-10 rounded-full bg-emerald-400 px-5 py-3 text-sm font-bold text-black shadow-lg"
              style={{
                bottom: "calc(min(env(safe-area-inset-bottom, 0px), 24px) + 12px)",
                left: "calc(min(env(safe-area-inset-left, 0px), 24px) + 12px)",
              }}
              aria-label="OK, design my wallpaper"
            >
              ✓ OK — Design
            </button>
            <button
              onClick={() => setControlsOpen(true)}
              className="absolute right-3 z-10 flex h-11 w-11 items-center justify-center rounded-full bg-black/35 text-lg text-white/90 backdrop-blur-sm"
              style={{
                bottom: "calc(min(env(safe-area-inset-bottom, 0px), 24px) + 12px)",
                right: "calc(min(env(safe-area-inset-right, 0px), 24px) + 12px)",
              }}
              aria-label="Show controls"
              aria-expanded={false}
            >
              ⚙
            </button>
            </>
          )}

          {/* Top bar — overlay only; hidden together with bottom controls */}
          {controlsOpen && (
          <div
            className="absolute inset-x-0 top-0 flex items-center justify-between gap-2 bg-black/55 px-3 pb-2 backdrop-blur-sm"
            style={{ paddingTop: "calc(env(safe-area-inset-top, 0px) + 8px)" }}
          >
            <button
              onClick={closePad}
              className="rounded-full bg-white px-4 py-2 text-sm font-semibold text-black"
              aria-label="Close tracing pad"
            >
              ✕ Close
            </button>
            <span className="hidden text-xs text-white/85 min-[420px]:block">
              {strokes.length} line{strokes.length === 1 ? "" : "s"} · {styleName}
            </span>
            <button
              onClick={okDesign}
              className="rounded-full bg-emerald-400 px-4 py-2 text-sm font-bold text-black shadow-lg"
              aria-label="OK, design my wallpaper"
            >
              ✓ OK — Design
            </button>
            <button
              onClick={() => setControlsOpen((v) => !v)}
              className="rounded-full border border-white/40 px-4 py-2 text-sm text-white"
              aria-expanded={controlsOpen}
            >
              Hide controls
            </button>
          </div>
          )}

          {/* Bottom controls — overlay only, never shrinks the canvas */}
          {controlsOpen && (
            <div
              className="absolute inset-x-0 bottom-0 space-y-2 bg-black/60 px-3 pt-2 backdrop-blur-sm"
              style={{
                paddingBottom:
                  "calc(min(env(safe-area-inset-bottom, 0px), 24px) + 12px)",
              }}
            >
              <div className="flex gap-2 overflow-x-auto pb-1">
                {STYLES.map((s) => (
                  <button
                    key={s.id}
                    onClick={() => setStyle(s.id)}
                    className={`shrink-0 rounded-full border px-3 py-1.5 text-xs font-medium ${
                      style === s.id
                        ? "border-amber-400 bg-amber-400 text-black"
                        : "border-white/35 text-white"
                    }`}
                  >
                    {s.name}
                  </button>
                ))}
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <div className="flex overflow-hidden rounded-full border border-white/40" role="group" aria-label="Drawing tool">
                  <button
                    className={`px-3 py-2 text-xs font-semibold ${tool === "pen" ? "bg-amber-400 text-black" : "text-white"}`}
                    onClick={() => setTool("pen")}
                    aria-pressed={tool === "pen"}
                  >
                    🖊 Pen
                  </button>
                  <button
                    className={`px-3 py-2 text-xs font-semibold ${tool === "finger" ? "bg-amber-400 text-black" : "text-white"}`}
                    onClick={() => setTool("finger")}
                    aria-pressed={tool === "finger"}
                  >
                    👆 Finger
                  </button>
                </div>
                <button
                  className="rounded-full bg-white px-3 py-2 text-xs font-medium text-black"
                  onClick={() => {
                    setStrokes(sampleCrackPattern());
                    setMessage("Sample cracks loaded.");
                  }}
                >
                  Sample
                </button>
                <button
                  className="rounded-full border border-white/40 px-3 py-2 text-xs text-white disabled:opacity-40"
                  onClick={() => setStrokes((p) => p.slice(0, -1))}
                  disabled={strokes.length === 0}
                >
                  Undo
                </button>
                <button
                  className="rounded-full border border-white/40 px-3 py-2 text-xs text-white disabled:opacity-40"
                  onClick={() => setStrokes([])}
                  disabled={strokes.length === 0}
                >
                  Clear
                </button>
                <label className="flex items-center gap-1 text-xs text-white">
                  {tool === "pen" ? "Pen width" : "Width"}
                  <input
                    type="range"
                    min={1}
                    max={10}
                    value={brush}
                    onChange={(e) => setBrush(Number(e.target.value))}
                    className="w-20"
                  />
                </label>
                <label className="flex items-center gap-1 text-xs text-white">
                  <input
                    type="checkbox"
                    checked={showGuide}
                    onChange={(e) => setShowGuide(e.target.checked)}
                  />
                  Guide
                </label>
              </div>
              <button
                className="w-full rounded-full bg-emerald-400 px-4 py-3.5 text-base font-bold text-black shadow-lg"
                onClick={okDesign}
                aria-label="OK, design my wallpaper"
              >
                ✓ OK — Design my wallpaper
              </button>
              <div className="flex flex-wrap gap-2">
                <button
                  className="flex-1 rounded-full bg-amber-400 px-4 py-2.5 text-sm font-bold text-black"
                  onClick={exportWallpaper}
                >
                  Download wallpaper {exportW}×{exportH}
                </button>
                <button
                  className="rounded-full border border-white/40 px-4 py-2.5 text-sm text-white"
                  onClick={exportAlignment}
                >
                  Alignment test
                </button>
              </div>
              {message && (
                <p className="text-xs text-amber-200">{message}</p>
              )}
            </div>
          )}
        </div>
      )}
    </section>
  );
}
