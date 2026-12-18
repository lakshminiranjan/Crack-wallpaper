# CrackWallpaper

Turn the cracks on a broken phone screen into a one-of-one wallpaper.

Open the site on the cracked phone, trace over the real cracks (Pen mode
floats the tip above your fingertip with a magnifier loupe; Finger mode
draws directly; Apple Pencil/stylus pressure is supported), pick a style (Kintsugi Gold, Lightning, Neon Circuit, Stained
Glass, Camouflage), and download a PNG at your exact screen resolution.
Set it as wallpaper with parallax/zoom off so the art lines up with the
real cracks. An alignment-test download helps check cropping first.

Procedural styles run fully in the browser. AI scene generation (v1)
sends only your text description to Pollinations' free anonymous image
service via a server route (`app/api/generate/route.ts`); your exact
traced cracks are then composited over the AI image in the browser so
alignment with the real screen is preserved. No database, no accounts,
nothing stored. Anonymous AI tier is rate-limited (~45s/IP) and may add
a watermark. Face likeness from a selfie is deferred to a better model
(Cloudflare Workers AI / fal FLUX edit are the upgrade path).

## Stack

- Next.js + TypeScript + Tailwind CSS
- HTML Canvas API for tracing, procedural style rendering and PNG export
- Vitest unit tests for export-dimension and sample-pattern logic
- Deploy target: Vercel (free tier)

## Run locally

```sh
npm install
npm test
npm run build
npm run dev
```

## Status / TODO

- Basic: trace, 5 styles, sample pattern, exact-size PNG export, alignment test.
- AI v1: describe a scene (presets incl. warrior sword), touch-point
  selection, AI generation + exact crack glow overlay, regenerate.
- AI v2 (meaning): green "✓ OK — Design my wallpaper" flow from the pad;
  "What does your crack become?" choices (sword strike, lightning,
  glowing river/lava, roots/vines, gold veins, portal, spider web,
  dragon, custom). Prompt builder describes the traced crack's geometry
  in words and makes the crack the scene's central subject/action;
  compositing adds halo, light spill, sparks and a glow-intensity
  slider. Exact traced lines are still composited for alignment (free
  model cannot see the lines; hybrid, honestly labelled).
- Not yet: photo upload + automatic crack detection, accounts, payments,
  premium style packs, sharing gallery.
- This is art/camouflage for a cracked screen. It does not repair the screen.

- Tracing pad fits the visual viewport so Safari's bottom toolbar never
  covers controls; strokes are stored in full-screen coordinates
  (pad-to-screen mapping in `lib/wallpaper.ts`) so export alignment is
  correct even though the strip behind Safari's bar can't be traced
  in-browser. Add to Home Screen (manifest + Apple web-app meta) for
  true full screen on iPhone.
