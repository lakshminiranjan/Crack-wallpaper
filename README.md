# CrackWallpaper

Turn the cracks on a broken phone screen into a one-of-one wallpaper.

Open the site on the cracked phone, trace over the real cracks with your
finger, pick a style (Kintsugi Gold, Lightning, Neon Circuit, Stained
Glass, Camouflage), and download a PNG at your exact screen resolution.
Set it as wallpaper with parallax/zoom off so the art lines up with the
real cracks. An alignment-test download helps check cropping first.

Everything runs in the browser (HTML Canvas). No backend, no database,
no accounts, no uploads, no AI APIs in this MVP.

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

- MVP: trace, 5 styles, sample pattern, exact-size PNG export, alignment test.
- Not yet: photo upload + automatic crack detection, accounts, payments,
  premium style packs, sharing gallery.
- This is art/camouflage for a cracked screen. It does not repair the screen.
