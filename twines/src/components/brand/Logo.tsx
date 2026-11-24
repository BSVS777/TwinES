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

/** The word "TwinES" as outlines, 20 units tall and 84.4 wide, so it never depends on a font file. */
const WORDMARK = [
  "M0 0H16V3.2H9.6V20H6.4V3.2H0Z",
  "M11.6 6H14.9L18.2 20H15ZM18.3 6H21.6L18.2 20H15ZM21.6 6H24.9L28.2 20H25ZM28.3 6H31.6L28.2 20H25Z",
  "M34.6 6H37.8V20H34.6ZM34.2 1.9A2 2 0 1 1 38.2 1.9A2 2 0 1 1 34.2 1.9Z",
  "M40.8 6H44V20H40.8ZM40.8 12.5A6.5 6.5 0 0 1 53.8 12.5V20H50.6V12.5A3.3 3.3 0 0 0 44 12.5Z",
  "M57.2 0H70.2V3.2H60.4V8.4H68.2V11.6H60.4V16.8H70.2V20H57.2Z",
  "M78.58 11.57A6.5 5.8 0 1 1 83.22 2.47L80.6 4.31A3.3 2.6 0 1 0 78.24 8.39ZM77.22 8.43A6.5 5.8 0 1 1 72.58 17.53L75.2 15.69A3.3 2.6 0 1 0 77.56 11.61Z",
];

interface LogoProps extends Omit<SVGProps<SVGSVGElement>, "title" | "children"> {
  /**
   * The accessible name. Pass it when the logo is the only thing that names the product; leave it out
   * when text next to the logo already does, so assistive technology does not read the name twice.
   */
  title?: string;
}

/** Accessibility attributes: a named image with a title, otherwise hidden from assistive technology. */
function accessibility(title: string | undefined) {
  return title ? ({ role: "img", "aria-label": title } as const) : ({ "aria-hidden": true, focusable: false } as const);
}

function MarkShapes() {
  return (
    <>
      <path fill="currentColor" d={HALF} />
      <path fill="currentColor" d={HALF} transform={MIRROR} />
      <path fill="currentColor" d={GAUGE} />
      <path fill="currentColor" d={NEEDLE} />
      <path fill="currentColor" d={HUB} />
    </>
  );
}

/** The mark alone, for tight spaces. */
export function LogoMark({ title, ...props }: LogoProps) {
  return (
    <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 32 32" width={32} height={32} {...accessibility(title)} {...props}>
      <MarkShapes />
    </svg>
  );
}

/** The mark followed by the wordmark. */
export function Logo({ title, ...props }: LogoProps) {
  return (
    <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 125 32" width={125} height={32} {...accessibility(title)} {...props}>
      <MarkShapes />
      <g transform="translate(40 6)">
        {WORDMARK.map((d) => (
          <path key={d} fill="currentColor" d={d} />
        ))}
      </g>
    </svg>
  );
}
