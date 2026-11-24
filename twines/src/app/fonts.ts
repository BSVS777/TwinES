import localFont from "next/font/local";

/**
 * Manrope Variable (SIL Open Font License 1.1, see `fonts/OFL.txt`), latin subset, served from the
 * application's own origin: the file is committed, so a build never needs a font host and a page never
 * requests one. `variable` declares `--font-sans`, which `globals.css` reads for the body text.
 * `display: "swap"` shows text in the fallback font until the file arrives (or forever if it never
 * does), and the automatic fallback metrics keep the layout from jumping when it swaps.
 */
export const manrope = localFont({
  src: "./fonts/Manrope-Variable.woff2",
  weight: "200 800",
  style: "normal",
  variable: "--font-sans",
  display: "swap",
  adjustFontFallback: "Arial",
  fallback: ["system-ui", "-apple-system", "Segoe UI", "Roboto", "Arial", "sans-serif"],
});
