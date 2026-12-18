import type { Metadata, Viewport } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "CrackWallpaper — wallpaper made from your cracked screen",
  description:
    "Trace the cracks on your broken phone screen and turn them into a one-of-one wallpaper: kintsugi gold, lightning, neon, stained glass, or camouflage.",
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
