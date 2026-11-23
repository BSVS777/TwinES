import { readdirSync, readFileSync } from "node:fs";
import { join, relative, sep } from "node:path";
import { describe, expect, it } from "vitest";

/** Files that may hold color values: the token definitions, the 3D mirrors and the site icon. */
const ALLOWED = [
  "src/app/globals.css",
  "src/components/brand/theme/scene-tokens.ts",
  "src/components/vehicle-health/status-colors.ts",
  "src/app/icon.svg",
];

const SOURCE_EXTENSIONS = [".css", ".ts", ".tsx"];

/** CSS named colors, without `transparent` and `currentcolor`, which carry no color of their own. */
const NAMED_COLORS = new Set(
  (
    "aliceblue antiquewhite aqua aquamarine azure beige bisque black blanchedalmond blue blueviolet brown burlywood " +
    "cadetblue chartreuse chocolate coral cornflowerblue cornsilk crimson cyan darkblue darkcyan darkgoldenrod darkgray " +
    "darkgreen darkgrey darkkhaki darkmagenta darkolivegreen darkorange darkorchid darkred darksalmon darkseagreen " +
    "darkslateblue darkslategray darkslategrey darkturquoise darkviolet deeppink deepskyblue dimgray dimgrey dodgerblue " +
    "firebrick floralwhite forestgreen fuchsia gainsboro ghostwhite gold goldenrod gray green greenyellow grey honeydew " +
    "hotpink indianred indigo ivory khaki lavender lavenderblush lawngreen lemonchiffon lightblue lightcoral lightcyan " +
    "lightgoldenrodyellow lightgray lightgreen lightgrey lightpink lightsalmon lightseagreen lightskyblue lightslategray " +
    "lightslategrey lightsteelblue lightyellow lime limegreen linen magenta maroon mediumaquamarine mediumblue " +
    "mediumorchid mediumpurple mediumseagreen mediumslateblue mediumspringgreen mediumturquoise mediumvioletred " +
    "midnightblue mintcream mistyrose moccasin navajowhite navy oldlace olive olivedrab orange orangered orchid " +
    "palegoldenrod palegreen paleturquoise palevioletred papayawhip peachpuff peru pink plum powderblue purple " +
    "rebeccapurple red rosybrown royalblue saddlebrown salmon sandybrown seagreen seashell sienna silver skyblue " +
    "slateblue slategray slategrey snow springgreen steelblue tan teal thistle tomato turquoise violet wheat white " +
    "whitesmoke yellow yellowgreen"
  ).split(" "),
);

const HEX = /(?<![&\w])#(?:[0-9a-f]{8}|[0-9a-f]{6}|[0-9a-f]{4}|[0-9a-f]{3})(?![\w-])/gi;
const COLOR_FUNCTION = /(?<![\w-])(?:rgba?|hsla?|hwb|lab|lch|oklab|oklch)\(/gi;
/** A property or attribute that takes a color, written with a quoted literal as its value. */
const COLOR_PROP = /\b(?:color|fill|stroke|background|backgroundColor|borderColor|outlineColor|stopColor|floodColor)\s*[=:]\s*\{?\s*["'`]([a-z]+)["'`]/gi;

function stripComments(source: string, kind: "css" | "script"): string {
  const withoutBlocks = source.replace(/\/\*[\s\S]*?\*\//g, "");
  return kind === "css" ? withoutBlocks : withoutBlocks.replace(/(^|\s)\/\/.*$/gm, "$1");
}

/** Every color literal found in one source text: hex, color functions and named colors. */
function findColorLiterals(source: string, kind: "css" | "script"): string[] {
  const text = stripComments(source, kind);
  const found = [...(text.match(HEX) ?? []), ...(text.match(COLOR_FUNCTION) ?? [])];

  if (kind === "css") {
    // Only declaration values can hold a named color; selectors end in "{" and never match.
    for (const declaration of text.matchAll(/(?<![\w-])([a-z-]+)\s*:\s*([^;{}]+)(?=[;}])/gi)) {
      for (const word of declaration[2].matchAll(/(?<![\w.#-])[a-z]+(?![\w-])/gi)) {
        if (NAMED_COLORS.has(word[0].toLowerCase())) found.push(word[0]);
      }
    }
  } else {
    for (const prop of text.matchAll(COLOR_PROP)) {
      if (NAMED_COLORS.has(prop[1].toLowerCase())) found.push(prop[1]);
    }
  }
  return found;
}

function sourceFiles(directory: string): string[] {
  return readdirSync(directory, { withFileTypes: true }).flatMap((entry) => {
    const path = join(directory, entry.name);
    if (entry.isDirectory()) return sourceFiles(path);
    return SOURCE_EXTENSIONS.some((extension) => entry.name.endsWith(extension)) ? [path] : [];
  });
}

function repositoryPath(path: string): string {
  return relative(".", path).split(sep).join("/");
}

describe("color literal scanner", () => {
  it("finds hex values of every valid length, but not HTML entities or longer words", () => {
    expect(findColorLiterals("a { color: #fff; border-color: #ABCD; fill: #123456; stroke: #12345678; }", "css")).toHaveLength(4);
    expect(findColorLiterals("<p>&#8212; #12345 #beef12345 #abcdefg</p>", "script")).toEqual([]);
  });

  it("finds color functions in styles and scripts", () => {
    expect(findColorLiterals("a { border: 2px solid rgb(255 255 255 / 85%); background: hsl(0 0% 0%); }", "css")).toHaveLength(2);
    expect(findColorLiterals('const c = "rgba(0, 0, 0, 0.5)";', "script")).toHaveLength(1);
  });

  it("finds named colors in declaration values only", () => {
    expect(findColorLiterals("a { color: white; border: 1px solid Black; }", "css")).toEqual(["white", "Black"]);
    expect(findColorLiterals(".red:hover, .white { color: var(--status-red); border: 1px solid transparent; }", "css")).toEqual([]);
  });

  it("finds named colors only where a TypeScript color prop takes them", () => {
    expect(findColorLiterals('<mesh color="red" /> const x = { fill: "white" };', "script")).toEqual(["red", "white"]);
    expect(findColorLiterals('const status: HealthStatus = "red"; label="red team"', "script")).toEqual([]);
  });

  it("ignores comments", () => {
    expect(findColorLiterals("/* #fff */ a { color: var(--x); }", "css")).toEqual([]);
    expect(findColorLiterals("// #fff\nconst a = 1; /* rgb(0 0 0) */", "script")).toEqual([]);
  });
});

describe("design tokens as the single source of color", () => {
  const files = sourceFiles("src").map(repositoryPath);

  it("THEME-01 scans the style sheets and components", () => {
    expect(files.length).toBeGreaterThan(20);
    expect(files.some((file) => file.endsWith(".module.css"))).toBe(true);
    expect(files.some((file) => file.endsWith(".tsx"))).toBe(true);
  });

  it("THEME-01 allows color literals only in the token files, the 3D mirrors and the site icon", () => {
    const offenders = files
      .filter((file) => !ALLOWED.includes(file))
      .flatMap((file) => {
        const literals = findColorLiterals(readFileSync(file, "utf8"), file.endsWith(".css") ? "css" : "script");
        return literals.length > 0 ? [`${file}: ${literals.join(", ")}`] : [];
      });

    expect(offenders).toEqual([]);
  });

  it("THEME-01 the allow-list names files that exist, or that arrive with a later change", () => {
    const missing = ALLOWED.filter((file) => !files.includes(file) && file !== "src/app/icon.svg");
    expect(missing).toEqual([]);
  });
});
