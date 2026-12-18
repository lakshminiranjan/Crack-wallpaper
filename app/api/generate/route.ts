import { NextRequest, NextResponse } from "next/server";
import { buildAiPrompt, generationSize, sanitizeCrackSummary, validatePrompt } from "@/lib/ai";

export const runtime = "nodejs";
export const maxDuration = 60;

// Best-effort in-memory cooldown (resets on redeploy / per instance).
// Provider anonymous tier is throttled (~45s/IP); this protects it a bit.
const lastByIp = new Map<string, number>();
const COOLDOWN_MS = 25_000;

type ProviderResult = { bytes: ArrayBuffer; contentType: string };

/** Provider adapter: Pollinations classic anonymous endpoint for v1.
 * Swap this function (or set env key) for Cloudflare/fal later. */
async function generateWithPollinations(prompt: string, width: number, height: number, seed: number): Promise<ProviderResult> {
  const url = `https://image.pollinations.ai/prompt/${encodeURIComponent(prompt)}?width=${width}&height=${height}&seed=${seed}&nologo=true&referrer=crack-wallpaper`;
  const headers: Record<string, string> = {};
  const key = process.env.POLLINATIONS_API_KEY;
  if (key) headers.Authorization = `Bearer ${key}`;
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), 55_000);
  try {
    const res = await fetch(url, { headers, signal: ctrl.signal, cache: "no-store" });
    if (res.status === 402 || res.status === 429) {
      throw Object.assign(new Error("rate_limited"), { status: 429 });
    }
    if (!res.ok) throw Object.assign(new Error(`provider_${res.status}`), { status: 502 });
    const contentType = res.headers.get("content-type") || "image/jpeg";
    if (!contentType.startsWith("image/")) throw Object.assign(new Error("provider_not_image"), { status: 502 });
    return { bytes: await res.arrayBuffer(), contentType };
  } finally {
    clearTimeout(timer);
  }
}

export async function POST(req: NextRequest) {
  const ip = req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || "unknown";
  const now = Date.now();
  const last = lastByIp.get(ip) ?? 0;
  if (now - last < COOLDOWN_MS) {
    return NextResponse.json(
      { error: "AI is busy / cooling down. Please wait about 30 seconds and try again. The free styles below work instantly meanwhile." },
      { status: 429 },
    );
  }

  let body: Record<string, unknown>;
  try { body = await req.json(); } catch {
    return NextResponse.json({ error: "Invalid request." }, { status: 400 });
  }
  const v = validatePrompt(body.prompt);
  if (!v.ok) return NextResponse.json({ error: v.error }, { status: 400 });

  const impactRaw = (body.impact ?? {}) as Record<string, unknown>;
  const impact = {
    x: Math.min(1, Math.max(0, Number(impactRaw.x) || 0.5)),
    y: Math.min(1, Math.max(0, Number(impactRaw.y) || 0.4)),
  };
  const { width, height } = generationSize(Number(body.width), Number(body.height));
  const seed = Number.isFinite(Number(body.seed)) ? Math.abs(Math.floor(Number(body.seed))) % 1_000_000_000 : Math.floor(Math.random() * 1e9);
  // Crack meaning + geometry summary: the AI builds the scene around
  // the crack's role and real shape/position, not a static background.
  const fullPrompt = buildAiPrompt(v.prompt, impact, {
    meaningId: body.meaningId,
    crackSummary: sanitizeCrackSummary(body.crackSummary),
  });

  lastByIp.set(ip, now);
  try {
    const { bytes, contentType } = await generateWithPollinations(fullPrompt, width, height, seed);
    const base64 = Buffer.from(bytes).toString("base64");
    // Prompt and image are not stored server-side.
    return NextResponse.json({ image: `data:${contentType};base64,${base64}`, seed, width, height });
  } catch (e) {
    const status = (e as { status?: number }).status;
    if (status === 429) {
      return NextResponse.json(
        { error: "The free AI service is rate-limited right now. Wait a minute and try again, or use a free style below." },
        { status: 429 },
      );
    }
    const aborted = e instanceof Error && e.name === "AbortError";
    return NextResponse.json(
      { error: aborted ? "AI took too long. Please try again." : "AI generation failed. Please try again, or use a free style below." },
      { status: 502 },
    );
  }
}
