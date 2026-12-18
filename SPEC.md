# CrackWallpaper — Product Spec (for review before building AI version)

Date: 18 December 2026
Status: **AI v1 shipped 2026-12-18** (user approved hybrid plan). Method A:
AI scene (Pollinations anonymous, rate-limited, may watermark) + exact
traced-crack glow overlay in browser. No login/database. Face likeness
deferred to better model (Cloudflare/fal). Original draft below.

## 1. Idea in one line

A website that turns the cracks on *your* broken phone screen into a
one-of-one wallpaper: you trace your real cracks, describe the image you
want, AI generates it with your crack pattern built into the design, and
you download it at your exact screen size so it lines up with the real
cracks.

This is art/camouflage for a cracked screen. It does **not** repair the
screen, and the site must say so plainly.

## 2. Main product flow (AI version)

1. **Open on the cracked phone.** Landing page explains: trace → describe →
   generate → download → set wallpaper with parallax/zoom OFF.
2. **Trace cracks.** Full-screen-ish canvas, finger/mouse drawing
   (pointer events, `touch-action: none` so the page does not scroll while
   tracing). Undo, clear, line-width. "Load sample cracks" for desktop
   testing. Tracing stays in the browser; only the crack-line image/map is
   sent to our server when the user taps Generate.
3. **Describe the image.** Free-text prompt box ("a galaxy with purple
   nebula", "Lord Shiva silhouette at sunset", "my name in neon graffiti")
   plus one-tap preset chips for users who don't know what to type:
   Kintsugi Gold, Galaxy, Lightning Storm, Neon City, Nature/Vines,
   Stained Glass, Camouflage (hide cracks), Minimal Dark.
4. **Generate.** Server route calls the AI image provider (key hidden
   server-side, §5). Show progress state; typical latency 3–15 seconds.
   Result preview appears inside a phone frame with the crack overlay.
5. **Regenerate / tweak.** "Try again" (new variation), edit prompt,
   switch preset. Each generation counts against the free limit (§8).
6. **Download exact size.** Export PNG at device resolution
   (screen CSS px × devicePixelRatio, manual override inputs).
   Also offer the alignment-test download (corner markers + grid) so the
   user can check launcher cropping before setting the real wallpaper.
7. **Set wallpaper instructions.** Parallax/perspective zoom OFF, no
   auto-crop, same image for home + lock screen. Short Android + iPhone
   steps.

Free fallback (already built, §9): procedural canvas styles with no AI
cost, available even when AI quota/provider is down.

## 3. How the crack lines get into the AI image — 3 methods

This is the core technical choice. Alignment with the *real* cracks is
the magic; if lines shift, the effect dies.

### Method A — AI background + exact crack overlay (RECOMMENDED for MVP)
- AI generates only the scene from the user's description.
- We then composite the user's traced crack lines on top in the browser
  canvas (glowing gold veins / electric / neon treatment matching the
  chosen preset), at exact traced coordinates.
- Pros: alignment is pixel-perfect by construction; works with ANY
  text-to-image provider, including free tiers; cheapest; fast.
- Cons: cracks sit "on" the image rather than growing organically out of
  it. Mitigated by glow/blend treatments and by prompting the scene to
  leave the crack area visually compatible.

### Method B — Image-edit model with crack map as input
- Send the crack-map image + prompt to an image-edit model
  (e.g. FLUX Kontext-style, GPT Image edit, Gemini/Nano Banana edit):
  "turn these white crack lines into glowing gold veins in a dark marble
  scene, keep line positions exactly".
- Pros: most organic integration; one step.
- Cons: model may move/erase/add lines (alignment risk), costs more per
  image, slower, quality varies by provider. Needs testing per provider.

### Method C — ControlNet / img2img conditioned on crack edges
- Crack map as structural control (canny/depth) on FLUX/SDXL via
  fal/Replicate.
- Pros: strong structural adherence, many models.
- Cons: more moving parts, provider-specific, still not pixel-exact,
  harder to keep costs predictable.

**Recommendation:** Ship Method A first (guaranteed alignment, any
provider). Test Method B with the same prompt set; offer it as
"AI-integrated mode" only if line positions survive acceptably.
Whichever method, always composite a subtle exact overlay on top as an
alignment safety net — decision for user in §10.

## 4. Tech stack

Already built (procedural MVP, §9) and reused:
- **Next.js + TypeScript + Tailwind CSS** — one codebase, SEO landing
  page + app, deploys to Vercel free tier from GitHub.
- **HTML Canvas API** — tracing, overlay compositing, exact-size export,
  alignment pattern. No image libraries needed.
- **Vitest** — unit tests for export dimensions / pattern logic.

To add for AI version:
- **Next.js server route** (`app/api/generate/route.ts`) — the ONLY place
  the provider API key is used. Browser sends prompt + crack map +
  size; server validates, rate-limits, calls provider, returns image.
  Key never reaches the browser, never committed to GitHub.
- **Env vars** in Vercel project settings (and local `.env.local`,
  git-ignored): e.g. `AI_IMAGE_PROVIDER`, `AI_IMAGE_API_KEY`,
  `AI_DAILY_BUDGET_USD`. Names only in `.env.example`.
  The key itself is collected through the secure vault / Vercel env UI,
  never pasted in chat, never in code.
- **Rate limiting / abuse control** (essential once generation costs
  money): per-IP + per-device daily cap, global daily budget kill-switch,
  prompt length cap, optional Cloudflare Turnstile captcha on Generate.
  Start with a lightweight store (e.g. Upstash Redis free tier) or
  Vercel KV; in-memory counters alone are not reliable on serverless.
- **No database/accounts in MVP.** No stored user images by default;
  generated image is returned and downloaded, not kept. Add storage only
  if we later build a gallery/history.
- **Payments later:** Razorpay (UPI-first) for credit packs, only after
  free flow proves demand.

## 5. AI image provider options (prices checked 18 Dec 2026, verify before committing)

Portrait wallpaper ≈ 1024×1792 or 1080×1920 (≈2 megapixels), so
per-megapixel models cost roughly 2× the 1MP figures below.
₹ conversions at ≈ ₹90 = $1, indicative only.

| Option | Model examples | Cost / image (≈1MP) | Free tier | Notes |
|---|---|---|---|---|
| **Cloudflare Workers AI** | FLUX.1 [schnell] | Free within quota, then paid neurons | **10,000 neurons/day free** ≈ 170 small FLUX images/day, no card | Best zero-cost start. Needs Cloudflare account ID + API token. Quality = schnell (fast/draft). Quota resets 00:00 UTC; requests fail when exhausted → fallback to procedural styles. |
| **fal.ai** | FLUX.1 [schnell], FLUX.2, Kontext edit | schnell ≈ $0.003/MP (₹0.27); better models $0.03–0.05+ | No meaningful free tier; pay-as-you-go | Very fast, huge model catalogue incl. edit/ControlNet for Method B/C. Easy API. |
| **Replicate** | flux-schnell, flux dev/pro, controlnet | schnell ≈ $0.003/image; dev ≈ $0.012/MP | Trial credits only | Simple API, per-image pricing on many models, good for experiments. |
| **OpenAI** | GPT Image (current gen) | ≈ $0.006 low / $0.05 medium / $0.21 high (1024²) | No free image tier | Best instruction-following + image edit (Method B). Token-billed, cost less predictable. Needs OpenAI billing. |
| **Google Gemini** | Nano Banana / Imagen | ≈ $0.034–0.067/image (1K) | No free image-output tier listed | Strong edit consistency; needs Google AI billing. |
| **Pollinations** | FLUX.1 schnell etc. | Cheap "pollen" credits | Small quest rewards only; key required | Fine for prototyping, not a production dependency. |

Sources (checked Dec 2026): provider pricing pages as summarised by
teamday.ai, whatdoesaicost.com, broadrouter.com, byoklist.com and
blog.laozhang.ai free-tier comparisons. Re-verify on the provider's own
pricing page before spending.

### Cost reality check
- Cheapest usable generation: **₹0.3–₹3 per image** (schnell-class).
- Good-quality generation: **₹3–₹6 per image**.
- 1,000 users × 3 free generations × ₹1 avg = **₹3,000** — free tiers and
  caps matter more than model choice at the start.
- A ₹49 pack with 20 generations at ₹1–2 cost each still leaves margin
  after payment fees, IF quality is good enough that users pay.

### Recommendation
Start on **Cloudflare Workers AI free quota** for the first public test
(zero spend, Method A overlay). Keep provider behind one server-side
adapter function so switching to fal/Replicate/OpenAI is a config change
when quality or quota demands it. This matches the user's zero-cost
preference from ClaimKit.

## 6. Alignment & export (make-or-break detail)

- Export exactly `screen.width × devicePixelRatio` by
  `screen.height × devicePixelRatio`, manual override for known
  wallpaper sizes (e.g. 1080×2400, 1170×2532).
- AI image is generated/cropped to the same aspect ratio, then crack
  overlay composited at traced coordinates, then exported — one canvas,
  deterministic, preview = export (same code path, seeded randomness).
- Alignment-test PNG (corners + grid + size label) downloadable before
  generating, to detect launcher zoom/crop.
- Instructions: disable parallax/perspective zoom; fit-to-screen, no
  crop; test lock + home screen.
- Known limits: some OEM launchers always crop; foldables/tablets out of
  scope for MVP; badly shattered screens can't be traced accurately.

## 7. Safety, privacy, abuse

- **Prompt safety:** blocklist + provider moderation; no sexual content,
  no real-person likeness/celebrity generation, no hate symbols.
  Show a plain error and do not count blocked prompts against quota.
- **Privacy:** tracing is local. On Generate, only prompt + crack map +
  requested size leave the device. Say exactly that on the page.
  No account, no stored images in MVP. Add a short privacy note page.
- **Abuse/cost:** daily per-device cap, global budget kill-switch,
  captcha if abuse appears, provider spend alerts. A viral day must
  degrade to procedural styles, not a surprise bill.
- **Copyright:** user prompts are their responsibility; preset prompts
  written by us; no copyrighted character presets.
- **Secrets:** API key only in Vercel env / secure vault; `.gitignore`
  covers `.env*`; `.env.example` names only; rotate immediately if leaked
  (lesson from the GitHub key clean-up).

## 8. MVP vs later

### MVP (AI v1)
- Trace canvas + sample pattern (done, §9)
- Prompt box + preset chips
- Method A generation via one provider adapter (Cloudflare free first)
- Crack overlay compositing + exact-size PNG export + alignment test
- Free limit: **3 AI generations/day/device** (decision §10), unlimited
  procedural styles
- Rate limit + budget kill-switch + basic prompt blocklist
- Landing page with honest limits, privacy note, set-wallpaper steps

### Later (only if people use it)
- Method B "AI-integrated" mode, more/better models
- Photo upload + automatic crack detection (edge detection)
- Accounts, generation history, share gallery (before/after)
- Razorpay credit packs (₹49 hypothesis), premium presets
- Hindi/Telugu UI, SEO pages per style, PWA install
- Traffic plan (separate step after basic version, per user):
  before/after Reels/Shorts, shareable result cards, cracked-phone
  communities, SEO "cracked screen wallpaper".

## 9. What already exists (built 18 Dec 2026, before this spec)

Local project: `~/workspace/crack-wallpaper` — Next.js + TypeScript +
Tailwind, browser-only, no backend/keys.

- Landing page with honest disclaimer (art/camouflage, not repair)
- Tracing canvas: pointer/touch drawing, undo, clear, line width,
  white guide toggle, sample crack pattern
- 5 procedural styles rendered on canvas from traced lines:
  Kintsugi Gold, Lightning, Neon Circuit, Stained Glass, Camouflage
- Exact-size PNG export (screen × DPR, manual override) +
  alignment-test download
- Mobile-first layout, `touch-action: none` while tracing
- 6/6 Vitest tests pass; production build succeeds; served locally and
  main page verified (HTTP 200, key controls present)
- `.gitignore` covers `.env*`; names-only `.env.example`; secret scan clean

This becomes the **free/fallback layer**. AI generation (this spec) is
the main planned flow on top of it. No GitHub repo yet: Muse's GitHub
App cannot create repositories, so publishing needs the user to create
a public repo (suggested name: `crack-wallpaper`), select it for Muse
access, then we push and deploy to Vercel.

## 10. Open decisions for user (pick before building AI flow)

1. **Provider first:** Cloudflare Workers AI free quota (₹0, schnell
   quality) — recommended — or pay-per-image fal/Replicate/OpenAI from
   day one for better quality?
2. **Crack integration:** Method A overlay only (perfect alignment), or
   also test Method B AI-integrated mode knowing lines may shift?
3. **Free generations:** 3/day/device? 1 free then pay? Unlimited while
   on free quota with a global daily cap?
4. **Who pays:** you absorb generation cost as marketing until traction,
   or charge from the start? ₹49 pack hypothesis: how many generations
   should ₹49 buy (e.g. 10 / 20 / unlimited styles for a month)?
5. **Prompt freedom:** free-text anything (with safety filter), presets
   only, or presets + free text?
6. **Name/domain:** keep "CrackWallpaper", or pick a brandable name
   before repo/domain creation?
7. **Publish order:** push procedural MVP to GitHub + Vercel first for a
   live link to test on your cracked phone, then add AI — or wait and
   launch with AI included?
