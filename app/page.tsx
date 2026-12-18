import CrackStudio from "@/components/CrackStudio";

export default function Home() {
  return (
    <main>
      <header className="mx-auto w-full max-w-5xl px-4 pt-12 pb-8 text-center">
        <p className="text-xs font-semibold tracking-[0.25em] text-amber-400 uppercase">
          CrackWallpaper
        </p>
        <h1 className="mx-auto mt-3 max-w-2xl text-4xl font-bold tracking-tight sm:text-5xl">
          Your screen is cracked.
          <br />
          Make it art.
        </h1>
        <p className="mx-auto mt-4 max-w-2xl text-base text-neutral-400">
          Every broken screen has a pattern nobody else has. Trace your cracks,
          tap ✓ OK, then choose what your crack becomes — a sword strike,
          lightning, a glowing river, roots, a portal — and AI builds the
          whole scene around your real crack. Free, no sign-up.
        </p>
        <div className="mx-auto mt-6 grid max-w-3xl gap-3 text-left sm:grid-cols-3">
          {[
            ["1 · Trace", "Open this on the cracked phone and draw over the real cracks with the pen tool."],
            ["2 · ✓ OK — Design", "Tap the green OK button, then choose what your crack becomes. AI builds the scene around it."],
            ["3 · Set it", "Download at your exact screen size. Parallax/zoom OFF so it lines up perfectly."],
          ].map(([title, body]) => (
            <div key={title} className="rounded-2xl border border-neutral-800 bg-neutral-900/60 p-4">
              <p className="text-sm font-semibold">{title}</p>
              <p className="mt-1 text-sm text-neutral-400">{body}</p>
            </div>
          ))}
        </div>
      </header>

      <CrackStudio />

      <footer className="border-t border-neutral-900 px-4 py-8">
        <div className="mx-auto max-w-3xl space-y-2 text-center text-sm text-neutral-500">
          <p>
            Honest note: this is art and camouflage for a cracked screen — it
            does not repair the glass, and a badly shattered screen still needs
            replacement for safety and touch accuracy.
          </p>
          <p>
            Alignment depends on your phone: some launchers crop or zoom
            wallpapers. Use the alignment test download first, disable
            parallax/perspective zoom, and adjust the export size if needed.
          </p>
          <p>AI v1 uses a free image service (rate-limited, may watermark). Face likeness from a selfie and photo crack detection may come later.</p>
        </div>
      </footer>
    </main>
  );
}
