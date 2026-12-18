"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import {
  STYLES,
  clampDimension,
  drawAlignmentPattern,
  drawWallpaper,
  exportDimensions,
  sampleCrackPattern,
  type Point,
  type Stroke,
  type StyleId,
} from "@/lib/wallpaper";

const PREVIEW_W = 540;

export default function CrackStudio() {
  const previewRef = useRef<HTMLCanvasElement>(null);
  const padRef = useRef<HTMLCanvasElement>(null);
  const padContainerRef = useRef<HTMLDivElement>(null);
  const drawingRef = useRef<Stroke | null>(null);
  const [padOpen, setPadOpen] = useState(false);
  const [controlsOpen, setControlsOpen] = useState(true);
  const [strokes, setStrokes] = useState<Stroke[]>([]);
  const [style, setStyle] = useState<StyleId>("kintsugi");
  const [brush, setBrush] = useState(4);
  const [showGuide, setShowGuide] = useState(true);
  const [exportW, setExportW] = useState(1080);
  const [exportH, setExportH] = useState(2400);
  const [message, setMessage] = useState<string | null>(null);
  const [padSize, setPadSize] = useState({ w: 540, h: 1170 });
  // CSS-pixel size/offset of the visual viewport. The pad container is
  // sized from this (not layout flow) so it fills the real screen
  // edge-to-edge on iOS Safari, where 100dvh alone can leave gaps
  // when browser chrome shows/hides.
  const [padViewport, setPadViewport] = useState({ w: 0, h: 0, x: 0, y: 0 });

  const aspect = exportH / Math.max(1, exportW);
  const previewH = Math.round(PREVIEW_W * Math.min(2.6, Math.max(1.2, aspect)));

  const paint = useCallback(
    (canvas: HTMLCanvasElement | null) => {
      if (!canvas) return;
      const ctx = canvas.getContext("2d");
      if (!ctx) return;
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
    [strokes, style, showGuide],
  );

  useEffect(() => {
    paint(previewRef.current);
  }, [paint, previewH, padOpen]);

  useEffect(() => {
    if (padOpen) paint(padRef.current);
  }, [paint, padOpen, padSize]);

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
    };
    update();
    window.addEventListener("resize", update);
    window.addEventListener("orientationchange", update);
    document.addEventListener("fullscreenchange", update);
    window.visualViewport?.addEventListener("resize", update);
    window.visualViewport?.addEventListener("scroll", update);
    return () => {
      window.removeEventListener("resize", update);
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

  function pointFromEvent(e: React.PointerEvent<HTMLCanvasElement>): Point {
    const rect = e.currentTarget.getBoundingClientRect();
    return {
      x: Math.min(1, Math.max(0, (e.clientX - rect.left) / rect.width)),
      y: Math.min(1, Math.max(0, (e.clientY - rect.top) / rect.height)),
    };
  }

  function onPointerDown(e: React.PointerEvent<HTMLCanvasElement>) {
    e.preventDefault();
    e.currentTarget.setPointerCapture(e.pointerId);
    const stroke: Stroke = { points: [pointFromEvent(e)], width: brush / 1000 };
    drawingRef.current = stroke;
    setStrokes((prev) => [...prev, stroke]);
  }

  function onPointerMove(e: React.PointerEvent<HTMLCanvasElement>) {
    if (!drawingRef.current) return;
    e.preventDefault();
    const p = pointFromEvent(e);
    const last = drawingRef.current.points[drawingRef.current.points.length - 1];
    if (Math.hypot(p.x - last.x, p.y - last.y) < 0.004) return;
    drawingRef.current = {
      ...drawingRef.current,
      points: [...drawingRef.current.points, p],
    };
    const current = drawingRef.current;
    setStrokes((prev) => [...prev.slice(0, -1), current]);
  }

  function endStroke() {
    drawingRef.current = null;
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
    drawWallpaper(ctx, w, h, strokes, style);
    download(canvas, `crack-wallpaper-${style}-${w}x${h}.png`);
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

  const styleName = STYLES.find((s) => s.id === style)?.name ?? style;

  return (
    <section className="mx-auto w-full max-w-5xl px-4 pb-16">
      <div className="grid items-start gap-6 md:grid-cols-[minmax(0,380px)_1fr]">
        {/* Non-interactive preview: pointer-events-none so the page scrolls */}
        <div>
          <div
            className="pointer-events-none relative mx-auto w-full max-w-[320px] overflow-hidden rounded-[2rem] border-4 border-neutral-800 bg-black shadow-2xl select-none"
            style={{ aspectRatio: `${PREVIEW_W} / ${previewH}` }}
            aria-hidden="true"
          >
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
            Preview only — tracing happens in the full-screen pad, sized to
            your phone screen.
          </p>
        </div>

        <div className="space-y-6">
          <div>
            <h2 className="mb-2 text-sm font-semibold tracking-wide text-neutral-300 uppercase">
              Trace your cracks
            </h2>
            <p className="mb-4 text-sm text-neutral-400">
              Open the tracing pad on the cracked phone itself. It fills your
              whole screen, so you can draw directly over the real cracks with
              your finger. Close it any time — your lines are kept.
            </p>
            <button
              onClick={openPad}
              className="w-full rounded-full bg-amber-400 px-6 py-4 text-base font-bold text-black shadow-lg transition hover:bg-amber-300 sm:w-auto"
            >
              ✏️ Open tracing pad — full screen
            </button>
            <p className="mt-2 text-xs text-neutral-500">
              {strokes.length} line{strokes.length === 1 ? "" : "s"} traced ·{" "}
              {styleName} · export {exportW}×{exportH}px · nothing is uploaded
            </p>
          </div>

          <div>
            <h2 className="mb-2 text-sm font-semibold tracking-wide text-neutral-300 uppercase">
              Choose a style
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
              <li>Open the tracing pad and draw over your real cracks.</li>
              <li>Set the alignment test as wallpaper first and check the corners.</li>
              <li>Turn OFF parallax / perspective zoom and any auto-crop.</li>
              <li>Then set your crack wallpaper the same way, home and lock screen.</li>
            </ol>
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
                  width: `${padViewport.w}px`,
                  height: `${padViewport.h}px`,
                  transform: `translate(${padViewport.x}px, ${padViewport.y}px)`,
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
              Draw over your real cracks with your finger.
              <br />
              The white line is your guide.
            </div>
          )}

          {/* Minimal floating affordance when controls are hidden:
              absolute overlay only, reserves no layout space, so the
              canvas truly occupies the full screen. */}
          {!controlsOpen && (
            <button
              onClick={() => setControlsOpen(true)}
              className="absolute right-3 z-10 flex h-11 w-11 items-center justify-center rounded-full bg-black/35 text-lg text-white/90 backdrop-blur-sm"
              style={{ bottom: "calc(env(safe-area-inset-bottom, 0px) + 12px)" }}
              aria-label="Show controls"
              aria-expanded={false}
            >
              ⚙
            </button>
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
            <span className="text-xs text-white/85">
              {strokes.length} line{strokes.length === 1 ? "" : "s"} · {styleName}
            </span>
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
                  "calc(env(safe-area-inset-bottom, 0px) + 12px)",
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
                  Width
                  <input
                    type="range"
                    min={2}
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
