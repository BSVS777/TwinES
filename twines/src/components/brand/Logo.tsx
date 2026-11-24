import type { SVGProps } from "react";

/**
 * The TwinES mark: two mirrored rounded halves (the "digital twin") around a wheel gauge with a needle.
 * Everything is drawn in a 32 by 32 box and filled with `currentColor`, so the mark follows the text
 * color of the page and needs no per-theme asset.
 */
const HALF = "M14 3H9.5A6.5 6.5 0 0 0 3 9.5V22.5A6.5 6.5 0 0 0 9.5 29H14V26H9.5A3.5 3.5 0 0 1 6 22.5V9.5A3.5 3.5 0 0 1 9.5 6H14Z";
const MIRROR = "matrix(-1 0 0 1 32 0)";
const GAUGE = "M11.38 21.91A7.5 7.5 0 1 1 20.62 21.91L18.77 19.55A4.5 4.5 0 1 0 13.23 19.55Z";
const NEEDLE = "M15.36 15.36L17.83 12.89L19.11 14.17L16.64 16.64Z";
const HUB = "M14 16A2 2 0 1 1 18 16A2 2 0 1 1 14 16Z";

/**
 * The word "TwinES" as outlines, 20 units tall and 87.4 wide, so it never depends on a font file. The w and
 * every letter after it sit 3 units further right than in the first draft: tucked under the bar of the T, the
 * w read as "vv" at small sizes ("Tvvin").
 */
const WORDMARK = [
  "M0 0H16V3.2H9.6V20H6.4V3.2H0Z",
  "M14.6 6H17.9L21.2 20H18ZM21.3 6H24.6L21.2 20H18ZM24.6 6H27.9L31.2 20H28ZM31.3 6H34.6L31.2 20H28Z",
  "M37.6 6H40.8V20H37.6ZM37.2 1.9A2 2 0 1 1 41.2 1.9A2 2 0 1 1 37.2 1.9Z",
  "M43.8 6H47V20H43.8ZM43.8 12.5A6.5 6.5 0 0 1 56.8 12.5V20H53.6V12.5A3.3 3.3 0 0 0 47 12.5Z",
  "M60.2 0H73.2V3.2H63.4V8.4H71.2V11.6H63.4V16.8H73.2V20H60.2Z",
  "M81.58 11.57A6.5 5.8 0 1 1 86.22 2.47L83.6 4.31A3.3 2.6 0 1 0 81.24 8.39ZM80.22 8.43A6.5 5.8 0 1 1 75.58 17.53L78.2 15.69A3.3 2.6 0 1 0 80.56 11.61Z",
];

interface LogoProps extends Omit<SVGProps<SVGSVGElement>, "title" | "children"> {
  /**
   * The accessible name. Pass it when the logo is the only thing that names the product; leave it out
   * when text next to the logo already does, so assistive technology does not read the name twice.
   */
  title?: string;
  /**
   * Draws only the mirrored brackets and the arc. The needle and the hub are about one unit wide, so below
   * roughly 24 px they fill in and read as a blob; use this where the mark is that small.
   */
  simplified?: boolean;
}

/** Accessibility attributes: a named image with a title, otherwise hidden from assistive technology. */
function accessibility(title: string | undefined) {
  return title ? ({ role: "img", "aria-label": title } as const) : ({ "aria-hidden": true, focusable: false } as const);
}

function MarkShapes({ simplified }: { simplified: boolean }) {
  return (
    <>
      <path fill="currentColor" d={HALF} />
      <path fill="currentColor" d={HALF} transform={MIRROR} />
      <path fill="currentColor" d={GAUGE} />
      {simplified ? null : <path fill="currentColor" d={NEEDLE} />}
      {simplified ? null : <path fill="currentColor" d={HUB} />}
    </>
  );
}

/** The mark alone, for tight spaces. */
export function LogoMark({ title, simplified = false, ...props }: LogoProps) {
  return (
    <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 32 32" width={32} height={32} {...accessibility(title)} {...props}>
      <MarkShapes simplified={simplified} />
    </svg>
  );
}

/** The mark followed by the wordmark. */
export function Logo({ title, simplified = false, ...props }: LogoProps) {
  return (
    <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 128 32" width={128} height={32} {...accessibility(title)} {...props}>
      <MarkShapes simplified={simplified} />
      <g transform="translate(40 6)">
        {WORDMARK.map((d) => (
          <path key={d} fill="currentColor" d={d} />
        ))}
      </g>
    </svg>
  );
}
