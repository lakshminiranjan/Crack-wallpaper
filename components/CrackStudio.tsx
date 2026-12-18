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
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const drawingRef = useRef<Stroke | null>(null);
  const [strokes, setStrokes] = useState<Stroke[]>([]);
  const [style, setStyle] = useState<StyleId>("kintsugi");
  const [brush, setBrush] = useState(4); // relative units, /1000 of width
  const [showGuide, setShowGuide] = useState(true);
  const [exportW, setExportW] = useState(1080);
  const [exportH, setExportH] = useState(2400);
  const [message, setMessage] = useState<string | null>(null);

  const aspect = exportH / Math.max(1, exportW);
  const previewH = Math.round(PREVIEW_W * Math.min(2.6, Math.max(1.2, aspect)));

  const render = useCallback(() => {
    const canvas = canvasRef.current;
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
  }, [strokes, style, showGuide]);

  useEffect(() => {
    render();
  }, [render, previewH]);

  useEffect(() => {
    detectSize(false);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  function detectSize(announce = true) {
    const dims = exportDimensions(
      window.screen.width,
      window.screen.height,
      window.devicePixelRatio || 1,
    );
    setExportW(dims.width);
    setExportH(dims.height);
    if (announce)
      setMessage(
        `Detected screen ${window.screen.width}×${window.screen.height} CSS px × ${window.devicePixelRatio || 1} = ${dims.width}×${dims.height}. Adjust below if your wallpaper size differs.`,
      );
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
      setMessage("Trace at least one crack first — or tap “Load sample cracks” to try it.");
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
      "Alignment test downloaded. Set it as wallpaper first: corner marks should sit near your screen edges. If they are cut off, your phone is zooming/cropping — disable parallax and fit-to-screen.",
    );
  }

  return (
    <section className="mx-auto w-full max-w-5xl px-4 pb-16">
      <div className="grid gap-6 md:grid-cols-[minmax(0,420px)_1fr]">
        <div>
          <div
            className="relative mx-auto w-full max-w-[380px] overflow-hidden rounded-[2rem] border-4 border-neutral-800 bg-black shadow-2xl"
            style={{ aspectRatio: `${PREVIEW_W} / ${previewH}` }}
          >
            <canvas
              ref={canvasRef}
              width={PREVIEW_W}
              height={previewH}
              className="block h-full w-full cursor-crosshair"
              style={{ touchAction: "none" }}
              onPointerDown={onPointerDown}
              onPointerMove={onPointerMove}
              onPointerUp={endStroke}
              onPointerCancel={endStroke}
              aria-label="Trace your screen cracks here"
            />
            {strokes.length === 0 && (
              <div className="pointer-events-none absolute inset-0 flex items-center justify-center p-6 text-center text-sm text-white/80">
                Draw over your cracks with your finger.
                <br />
                The white line is your guide.
              </div>
            )}
          </div>
          <p className="mt-3 text-center text-xs text-neutral-500">
            Tip: open this page full-screen on the cracked phone itself and trace
            directly over the real cracks for the best alignment.
          </p>
        </div>

        <div className="space-y-6">
          <div>
            <h2 className="mb-2 text-sm font-semibold tracking-wide text-neutral-300 uppercase">
              1 · Trace
            </h2>
            <div className="flex flex-wrap items-center gap-2">
              <button
                className="rounded-full bg-white px-4 py-2 text-sm font-medium text-black"
                onClick={() => {
                  setStrokes(sampleCrackPattern());
                  setMessage("Sample cracks loaded. Switch styles, then download to test the full flow.");
                }}
              >
                Load sample cracks
              </button>
              <button
                className="rounded-full border border-neutral-700 px-4 py-2 text-sm"
                onClick={() => setStrokes((p) => p.slice(0, -1))}
                disabled={strokes.length === 0}
              >
                Undo line
              </button>
              <button
                className="rounded-full border border-neutral-700 px-4 py-2 text-sm"
                onClick={() => setStrokes([])}
                disabled={strokes.length === 0}
              >
                Clear all
              </button>
              <label className="flex items-center gap-2 text-sm text-neutral-300">
                Line width
                <input
                  type="range"
                  min={2}
                  max={10}
                  value={brush}
                  onChange={(e) => setBrush(Number(e.target.value))}
                  className="w-24"
                />
              </label>
              <label className="flex items-center gap-2 text-sm text-neutral-300">
                <input
                  type="checkbox"
                  checked={showGuide}
                  onChange={(e) => setShowGuide(e.target.checked)}
                />
                Show white guide
              </label>
            </div>
            <p className="mt-2 text-xs text-neutral-500">
              {strokes.length} line{strokes.length === 1 ? "" : "s"} traced. Nothing
              is uploaded — tracing and rendering happen only in your browser.
            </p>
          </div>

          <div>
            <h2 className="mb-2 text-sm font-semibold tracking-wide text-neutral-300 uppercase">
              2 · Choose a style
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
              3 · Download at your screen size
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
            {message && (
              <p className="mt-3 rounded-xl border border-neutral-800 bg-neutral-900 p-3 text-sm text-neutral-200">
                {message}
              </p>
            )}
            <ol className="mt-4 list-decimal space-y-1 pl-5 text-sm text-neutral-400">
              <li>Set the alignment test as wallpaper first and check the corners.</li>
              <li>Turn OFF parallax / perspective zoom and any auto-crop.</li>
              <li>Then set your crack wallpaper the same way, home and lock screen.</li>
              <li>If it shifts, adjust width/height above and download again.</li>
            </ol>
          </div>
        </div>
      </div>
    </section>
  );
}
