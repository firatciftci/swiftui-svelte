import type { Browser } from "playwright";
import { mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { chromium } from "playwright";
import { compile } from "tailwindcss";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import type { State } from "../../src/tailwind/runtime.ts";
import { buildClassTable } from "../../src/tailwind/build.ts";
import { resolveClasses } from "../../src/tailwind/runtime.ts";

const UTILITIES = [
  "p-0",
  "p-px",
  "p-0.5",
  "p-1",
  "p-2",
  "p-4",
  "p-8",
  "p-[13px]",
  "px-3",
  "py-2",
  "pt-1",
  "pr-2",
  "pb-3",
  "pl-4",
  "ps-2",
  "pe-2",
  "m-2",
  "mx-4",
  "my-1",
  "mt-3",
  "mr-2",
  "mb-6",
  "ml-1",
  "-mt-2",
  "-mx-3",
  "w-4",
  "w-16",
  "w-px",
  "w-[120px]",
  "w-full",
  "w-1/2",
  "w-screen",
  "h-8",
  "h-12",
  "h-full",
  "size-10",
  "size-[72px]",
  "min-w-8",
  "max-w-64",
  "max-w-sm",
  "min-h-4",
  "max-h-32",
  "bg-red-500",
  "bg-blue-600",
  "bg-emerald-300",
  "bg-slate-900",
  "bg-white",
  "bg-black",
  "bg-transparent",
  "bg-red-500/50",
  "bg-[#123456]",
  "bg-[rgb(10,20,30)]",
  "bg-amber-400/25",
  "text-gray-700",
  "text-emerald-400",
  "text-white/80",
  "text-sky-500",
  "text-[#ff8800]",
  "text-violet-950",
  "text-xs",
  "text-sm",
  "text-base",
  "text-lg",
  "text-xl",
  "text-2xl",
  "text-3xl",
  "text-4xl",
  "text-6xl",
  "text-9xl",
  "text-[22px]",
  "font-thin",
  "font-extralight",
  "font-light",
  "font-normal",
  "font-medium",
  "font-semibold",
  "font-bold",
  "font-extrabold",
  "font-black",
  "font-mono",
  "font-serif",
  "font-sans",
  "italic",
  "not-italic",
  "underline",
  "line-through",
  "no-underline",
  "uppercase",
  "lowercase",
  "capitalize",
  "normal-case",
  "leading-none",
  "leading-tight",
  "leading-snug",
  "leading-normal",
  "leading-relaxed",
  "leading-loose",
  "leading-6",
  "leading-[30px]",
  "tracking-tighter",
  "tracking-tight",
  "tracking-normal",
  "tracking-wide",
  "tracking-wider",
  "tracking-widest",
  "text-left",
  "text-center",
  "text-right",
  "text-start",
  "text-end",
  "truncate",
  "line-clamp-1",
  "line-clamp-2",
  "line-clamp-3",
  "border",
  "border-0",
  "border-2",
  "border-4",
  "border-8",
  "border-t",
  "border-r-2",
  "border-b-2",
  "border-l-4",
  "border-x",
  "border-y-2",
  "border-dashed",
  "border-dotted",
  "rounded",
  "rounded-xs",
  "rounded-sm",
  "rounded-md",
  "rounded-lg",
  "rounded-xl",
  "rounded-2xl",
  "rounded-3xl",
  "rounded-full",
  "rounded-none",
  "rounded-[10px]",
  "rounded-t-lg",
  "rounded-b-md",
  "rounded-l-md",
  "rounded-r-xl",
  "rounded-tl-sm",
  "rounded-br-2xl",
  "opacity-0",
  "opacity-25",
  "opacity-50",
  "opacity-75",
  "opacity-100",
  "shadow-2xs",
  "shadow-xs",
  "shadow-sm",
  "shadow-md",
  "shadow-lg",
  "shadow-xl",
  "shadow-2xl",
  "shadow-none",
  "gap-0",
  "gap-1",
  "gap-2",
  "gap-4",
  "gap-8",
  "gap-y-1",
  "gap-y-3",
  "flex-col",
  "flex-row",
  "flex-col-reverse",
  "items-start",
  "items-center",
  "items-end",
  "items-stretch",
  "justify-start",
  "justify-center",
  "justify-end",
  "justify-between",
  "rotate-45",
  "rotate-90",
  "-rotate-12",
  "rotate-180",
  "scale-50",
  "scale-75",
  "scale-110",
  "scale-150",
  "scale-x-75",
  "scale-y-125",
  "translate-x-4",
  "-translate-y-2",
  "translate-x-px",
  "translate-y-8",
  "blur-xs",
  "blur-sm",
  "blur-md",
  "blur-lg",
  "blur-none",
  "brightness-50",
  "brightness-125",
  "contrast-75",
  "contrast-125",
  "grayscale",
  "grayscale-0",
  "saturate-50",
  "saturate-150",
  "hue-rotate-90",
  "-hue-rotate-15",
  "invert",
  "invert-0",
  "sepia",
  "hidden",
  "invisible",
  "visible",
  "overflow-hidden",
  "overflow-clip",
  "z-0",
  "z-10",
  "z-50",
  "aspect-square",
  "aspect-video",
  "aspect-4/3",
];

const KNOWN: Partial<
  Record<string, { reason: string; differences: Array<string> }>
> = {
  "flex-row": {
    reason:
      "A vstack keeps its column, as docs/tailwind.md says. flex-row matches an hstack.",
    differences: [
      "flex-direction: the browser has row, and the native table sets nothing",
    ],
  },
};

const COMPARED = new Set([
  "padding-top",
  "padding-right",
  "padding-bottom",
  "padding-left",
  "margin-top",
  "margin-right",
  "margin-bottom",
  "margin-left",
  "width",
  "height",
  "min-width",
  "max-width",
  "min-height",
  "max-height",
  "background-color",
  "color",
  "font-size",
  "line-height",
  "font-weight",
  "font-style",
  "font-family",
  "text-decoration-line",
  "text-transform",
  "letter-spacing",
  "text-align",
  "text-overflow",
  "-webkit-line-clamp",
  "overflow-x",
  "overflow-y",
  "border-top-width",
  "border-right-width",
  "border-bottom-width",
  "border-left-width",
  "border-top-style",
  "border-right-style",
  "border-bottom-style",
  "border-left-style",
  "border-top-left-radius",
  "border-top-right-radius",
  "border-bottom-right-radius",
  "border-bottom-left-radius",
  "opacity",
  "box-shadow",
  "row-gap",
  "flex-direction",
  "align-items",
  "justify-content",
  "rotate",
  "scale",
  "translate",
  "filter",
  "display",
  "visibility",
  "z-index",
  "aspect-ratio",
]);

const STATE: State = {
  dark: false,
  width: 390,
  height: 844,
  reduceMotion: false,
  rtl: false,
  disabled: false,
  platform: "ios",
  idiom: "phone",
  increaseContrast: false,
  insets: { top: 0, right: 0, bottom: 0, left: 0 },
  pixelRatio: 3,
  fontScale: 1,
  containers: {},
};

const TEXT_ONLY =
  /^(?:underline|line-through|no-underline|tracking-|text-(?:left|center|right|start|end)$|truncate|line-clamp-)/;

function tagOf(utility: string): string {
  return TEXT_ONLY.test(utility) ? "txt" : "vstack";
}

const WEIGHT_NUMBERS: Record<string, string> = {
  ultraLight: "100",
  thin: "200",
  light: "300",
  regular: "400",
  medium: "500",
  semibold: "600",
  bold: "700",
  heavy: "800",
  black: "900",
};

const EDGES: Record<string, string> = {
  top: "top",
  trailing: "right",
  bottom: "bottom",
  leading: "left",
};

const CORNERS: Record<string, string> = {
  topLeading: "top-left",
  topTrailing: "top-right",
  bottomTrailing: "bottom-right",
  bottomLeading: "bottom-left",
};

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value != null && !Array.isArray(value);
}

function px(value: unknown): string {
  return `${String(value)}px`;
}

type Entries = Array<[string, string]>;
type Attrs = Record<string, unknown>;

function edges(property: string, value: unknown, suffix = ""): Entries {
  if (!isRecord(value)) return [];
  return Object.entries(EDGES)
    .filter(([edge]) => value[edge] != null)
    .map(([edge, side]) => [`${property}-${side}${suffix}`, px(value[edge])]);
}

function shadowsOf(value: unknown): string {
  if (!Array.isArray(value)) return "none";
  return value
    .filter(isRecord)
    .map((shadow) =>
      [
        String(shadow.color),
        ...[shadow.x, shadow.y, shadow.blur, shadow.spread].map((length) =>
          px(length ?? 0),
        ),
      ].join(" "),
    )
    .join(", ");
}

const FILTERS: Array<[string, (value: number) => string]> = [
  ["blur", (value) => `blur(${px(value)})`],
  ["brightness", (value) => `brightness(${String(1 + value)})`],
  ["contrast", (value) => `contrast(${String(value)})`],
  ["grayscale", (value) => `grayscale(${String(value)})`],
  ["saturation", (value) => `saturate(${String(value)})`],
  ["huerotation", (value) => `hue-rotate(${String(value)}deg)`],
];

const ALIGNMENT: Record<string, string> = {
  leading: "start",
  top: "start",
  center: "center",
  trailing: "end",
  bottom: "end",
  stretch: "stretch",
};

const TEXT_ALIGNMENT: Record<string, string> = {
  leading: "left",
  center: "center",
  trailing: "right",
};

function sized(value: unknown, full: number): string {
  if (value === "infinity") return px(full);
  if (typeof value === "string" && value.endsWith("%"))
    return px((Number(value.slice(0, -1)) / 100) * full);
  return px(value);
}

const JUSTIFY: Record<string, string> = {
  start: "start",
  end: "end",
  center: "center",
  between: "space-between",
  around: "space-around",
  evenly: "space-evenly",
};

const SIZES: Array<[string, string, number]> = [
  ["width", "width", 390],
  ["height", "height", 844],
  ["minwidth", "min-width", 390],
  ["maxwidth", "max-width", 390],
  ["minheight", "min-height", 844],
  ["maxheight", "max-height", 844],
];

function decoration(attrs: Attrs): string {
  const lines = [
    attrs.underline === true ? "underline" : "",
    attrs.strikethrough === true ? "line-through" : "",
  ].filter((line) => line !== "");
  return lines.length === 0 ? "none" : lines.join(" ");
}

function radii(attrs: Attrs): Entries {
  const corners = isRecord(attrs.clipshape)
    ? attrs.clipshape
    : Object.fromEntries(
        Object.keys(CORNERS).map((corner) => [corner, attrs.radius]),
      );
  return Object.entries(corners)
    .filter(
      ([corner, value]) => CORNERS[corner] != null && typeof value === "number",
    )
    .map(([corner, value]) => [
      `border-${CORNERS[corner] ?? corner}-radius`,
      px(value),
    ]);
}

function borders(attrs: Attrs): Entries {
  if (attrs.border === null)
    return Object.values(EDGES).map((side) => [`border-${side}-width`, "0px"]);
  return isRecord(attrs.border)
    ? edges("border", attrs.border.width, "-width")
    : [];
}

function transforms(attrs: Attrs): Entries {
  const { offset, rotation, scale } = attrs;
  const entries: Entries = [];
  if (typeof rotation === "number")
    entries.push(["rotate", `${String(rotation)}deg`]);
  if (typeof scale === "number") entries.push(["scale", String(scale)]);
  else if (isRecord(scale))
    entries.push(["scale", `${String(scale.x)} ${String(scale.y)}`]);
  if (isRecord(offset))
    entries.push(["translate", `${px(offset.x)} ${px(offset.y)}`]);
  return entries;
}

function filters(attrs: Attrs): Entries {
  const applied = FILTERS.filter(
    ([attribute]) => typeof attrs[attribute] === "number",
  ).map(([attribute, format]) => format(Number(attrs[attribute])));
  if (attrs.colorinvert === true) applied.push("invert(1)");
  return applied.length > 0 ? [["filter", applied.join(" ")]] : [];
}

function stack(attrs: Attrs, tag: string): Entries {
  const entries: Entries = [];
  if (typeof attrs.spacing === "number")
    entries.push(["row-gap", px(attrs.spacing)]);
  if (typeof attrs.direction === "string") {
    const axis = attrs.direction === "vertical" ? "column" : "row";
    entries.push([
      "flex-direction",
      attrs.reverse === true ? `${axis}-reverse` : axis,
    ]);
  }
  if (tag !== "txt" && typeof attrs.alignment === "string")
    entries.push(["align-items", ALIGNMENT[attrs.alignment] ?? ""]);
  if (typeof attrs.justify === "string")
    entries.push(["justify-content", JUSTIFY[attrs.justify] ?? ""]);
  if (typeof attrs.framealignment === "string")
    entries.push(["justify-content", ALIGNMENT[attrs.framealignment] ?? ""]);
  return entries;
}

function text(attrs: Attrs, tag: string): Entries {
  const entries: Entries = [];
  const add = (property: string, isSet: boolean, value: () => string): void => {
    if (isSet) entries.push([property, value()]);
  };
  add("font-size", typeof attrs.size === "number", () => px(attrs.size));
  add("line-height", typeof attrs.linebox === "number", () =>
    px(attrs.linebox),
  );
  add(
    "font-weight",
    typeof attrs.weight === "string",
    () => WEIGHT_NUMBERS[String(attrs.weight)] ?? "",
  );
  add("font-style", typeof attrs.italic === "boolean", () =>
    attrs.italic === true ? "italic" : "normal",
  );
  add("font-family", typeof attrs.design === "string", () =>
    String(attrs.design),
  );
  add("text-decoration-line", typeof attrs.underline === "boolean", () =>
    decoration(attrs),
  );
  add("text-transform", typeof attrs.textcase === "string", () =>
    String(attrs.textcase),
  );
  add("letter-spacing", typeof attrs.tracking === "number", () =>
    px(attrs.tracking),
  );
  add(
    "text-align",
    tag === "txt" && typeof attrs.alignment === "string",
    () => TEXT_ALIGNMENT[String(attrs.alignment)] ?? "",
  );
  add("text-overflow", attrs.truncation === "tail", () => "ellipsis");
  add(
    "-webkit-line-clamp",
    typeof attrs.lines === "number" && attrs.truncation == null,
    () => String(attrs.lines),
  );
  return entries;
}

function box(attrs: Attrs): Entries {
  const entries: Entries = [
    ...edges("padding", attrs.padding),
    ...edges("margin", attrs.margin),
  ];
  for (const [attribute, property, full] of SIZES) {
    const value = attrs[attribute];
    if (value != null) entries.push([property, sized(value, full)]);
  }
  const add = (property: string, isSet: boolean, value: () => string): void => {
    if (isSet) entries.push([property, value()]);
  };
  add("aspect-ratio", typeof attrs.aspectratio === "number", () =>
    String(attrs.aspectratio),
  );
  add("z-index", attrs.zindex != null, () => String(attrs.zindex));
  add("visibility", attrs.hidden === true, () => "hidden");
  add("display", typeof attrs.removed === "boolean", () =>
    attrs.removed === true ? "none" : "shown",
  );
  add("background-color", attrs.background != null, () =>
    String(attrs.background),
  );
  add("color", attrs.color != null, () => String(attrs.color));
  add("overflow-x", attrs.clipped === true, () => "hidden");
  add("overflow-y", attrs.clipped === true, () => "hidden");
  add("opacity", typeof attrs.opacity === "number", () =>
    String(attrs.opacity),
  );
  add("box-shadow", "boxshadow" in attrs, () => shadowsOf(attrs.boxshadow));
  return entries;
}

function expectedStyles(attrs: Attrs, tag: string): Map<string, string> {
  return new Map([
    ...box(attrs),
    ...stack(attrs, tag),
    ...text(attrs, tag),
    ...borders(attrs),
    ...radii(attrs),
    ...transforms(attrs),
    ...filters(attrs),
  ]);
}

type Measured = {
  declared: Array<string>;
  styles: Record<string, string>;
  base: Record<string, string>;
};

const page = `
<!doctype html>
<meta charset="utf-8" />
<style>
  @layer base {
    .frame { width: 390px; height: 844px; display: flex; flex-direction: column; }
    .probe { display: flex; flex-direction: column; }
  }
</style>
<style id="tailwind"></style>
<body></body>
`;

async function measure(
  browser: Browser,
  css: string,
  utilities: Array<string>,
  compared: Array<string>,
): Promise<Record<string, Measured>> {
  const tab = await browser.newPage({ viewport: { width: 390, height: 844 } });
  await tab.setContent(page);
  return tab.evaluate(
    ({ css, utilities, compared }) => {
      const style = document.querySelector("#tailwind");
      if (style != null) style.textContent = css;
      const canvas = document.createElement("canvas");
      canvas.width = 1;
      canvas.height = 1;
      const context = canvas.getContext("2d", { willReadFrequently: true });
      const srgb = (color: string): string => {
        if (context == null) return color;
        context.clearRect(0, 0, 1, 1);
        context.fillStyle = "#000";
        context.fillStyle = color;
        context.fillRect(0, 0, 1, 1);
        const [r = 0, g = 0, b = 0, a = 0] = context.getImageData(
          0,
          0,
          1,
          1,
        ).data;
        return `#${(a === 255 ? [r, g, b] : [r, g, b, a])
          .map((channel) => channel.toString(16).padStart(2, "0"))
          .join("")}`;
      };
      const colors = (value: string): string =>
        value.replaceAll(
          /(?:rgba?|oklch|oklab|lab|lch|color|hsla?)\([^()]*\)/g,
          (color) => srgb(color),
        );
      const declared = (utility: string): Array<string> => {
        const selector = `.${CSS.escape(utility)}`;
        const found = new Set<string>();
        const visit = (rules: CSSRuleList): void => {
          for (const rule of rules) {
            if (rule instanceof CSSStyleRule && rule.selectorText === selector)
              for (const property of rule.style)
                if (!property.startsWith("--")) found.add(property);
            if ("cssRules" in rule && rule.cssRules instanceof CSSRuleList)
              visit(rule.cssRules);
          }
        };
        for (const sheet of document.styleSheets) visit(sheet.cssRules);
        return [...found];
      };
      const read = (element: Element): Record<string, string> => {
        const computed = getComputedStyle(element);
        const styles: Record<string, string> = {};
        for (const property of compared)
          styles[property] = colors(computed.getPropertyValue(property));
        return styles;
      };
      const probe = (className: string): Element => {
        const frame = document.createElement("div");
        frame.className = "frame";
        const element = document.createElement("div");
        element.className = `probe ${className}`;
        element.textContent = "Probe";
        frame.append(element);
        document.body.append(frame);
        return element;
      };
      const base = read(probe(""));
      const measured: Record<string, Measured> = {};
      for (const utility of utilities)
        measured[utility] = {
          declared: declared(utility),
          styles: read(probe(utility)),
          base,
        };
      return measured;
    },
    { css, utilities, compared },
  );
}

const NUMBER = /-?\d*\.?\d+(?:e[+-]?\d+)?/gi;

function isSame(browser: string, native: string): boolean {
  if (browser === native) return true;
  const left = browser.match(NUMBER) ?? [];
  const right = native.match(NUMBER) ?? [];
  if (
    browser.replaceAll(NUMBER, "#") !== native.replaceAll(NUMBER, "#") ||
    left.length === 0
  )
    return false;
  return left.every((value, index) => {
    const difference = Math.abs(Number(value) - Number(right[index]));
    return difference < 0.01 || difference / Math.abs(Number(value)) < 1e-5;
  });
}

function fractions(value: string): string {
  return value.replaceAll(
    /#([\da-f]{6})([\da-f]{2})?\b/gi,
    (_, rgb: string, alpha?: string) => {
      const channels = [0, 2, 4].map(
        (start) => Number.parseInt(rgb.slice(start, start + 2), 16) / 255,
      );
      channels.push(alpha == null ? 1 : Number.parseInt(alpha, 16) / 255);
      return `rgba(${channels.map((channel) => channel.toFixed(3)).join(", ")})`;
    },
  );
}

const IDENTITY_FILTER =
  /(?:invert|grayscale|sepia)\(0\)|(?:brightness|contrast|saturate)\(1\)|blur\(0px\)|hue-rotate\(0deg\)/g;

const EQUIVALENT: Partial<Record<string, Record<string, string>>> = {
  "letter-spacing": { normal: "0px" },
  "text-align": { start: "left", end: "right" },
  "overflow-x": { clip: "hidden" },
  "overflow-y": { clip: "hidden" },
  "align-items": {
    "flex-start": "start",
    "flow-start": "start",
    "flex-end": "end",
    "flow-end": "end",
    normal: "stretch",
  },
  "justify-content": {
    "flex-start": "start",
    "flow-start": "start",
    "flex-end": "end",
    "flow-end": "end",
    normal: "start",
  },
};

const NORMALIZERS: Partial<Record<string, (value: string) => string>> = {
  display: (value) => (value === "none" ? "none" : "shown"),
  "box-shadow": (value) =>
    value
      .split(/,(?![^(]*\))/)
      .map((shadow) => shadow.trim())
      .filter(
        (shadow) =>
          !/^rgba\([\d.]+, [\d.]+, [\d.]+, 0\.000\) 0px 0px 0px 0px$/.test(
            shadow,
          ),
      )
      .join(", ")
      .replace(/^$/, "none"),
  "font-family": (value) => {
    if (/mono/i.test(value)) return "monospaced";
    return /^(?:ui-serif|"?Georgia|serif)/i.test(value) ? "serif" : "default";
  },
  scale: (value) => (value.includes(" ") ? value : `${value} ${value}`),
  translate: (value) => (value.includes(" ") ? value : `${value} 0px`),
  "aspect-ratio": (value) => {
    if (!value.includes("/")) return value;
    const [width = "1", height = "1"] = value.split("/", 2);
    return String(Number(width) / Number(height));
  },
  filter: (value) =>
    value
      .replaceAll(IDENTITY_FILTER, "")
      .replaceAll(/\s+/g, " ")
      .trim()
      .replace(/^$/, "none"),
};

function normalize(property: string, raw: string): string {
  const value = fractions(raw);
  const normalizer = NORMALIZERS[property];
  if (normalizer != null) return normalizer(value);
  return EQUIVALENT[property]?.[value] ?? value;
}

function differences(
  measured: Measured,
  attrs: Attrs,
  tag: string,
  isWarned: boolean,
): Array<string> {
  const expected = expectedStyles(attrs, tag);
  const found: Array<string> = [];
  const properties = new Set(
    measured.declared.filter((property) => COMPARED.has(property)),
  );
  for (const property of expected.keys())
    if (COMPARED.has(property)) properties.add(property);
  if (properties.size === 0) found.push("no property was compared");
  for (const property of properties) {
    const browser = normalize(property, measured.styles[property] ?? "");
    const isUnchanged =
      browser === normalize(property, measured.base[property] ?? "");
    const native = expected.get(property);
    if (native == null) {
      if (!isWarned && !isUnchanged)
        found.push(
          `${property}: the browser has ${browser}, and the native table sets nothing`,
        );
      continue;
    }
    if (!isSame(browser, normalize(property, native)))
      found.push(
        `${property}: the browser has ${browser}, and the native table has ${native}`,
      );
  }
  return found;
}

describe("tailwind utilities against Chrome's computed styles", () => {
  let browser: Browser;
  let measured: Record<string, Measured> = {};
  const tables = new Map<string, Attrs>();
  const warned = new Set<string>();

  beforeAll(async () => {
    const dir = mkdtempSync(path.join(tmpdir(), "sveltenative-differential-"));
    writeFileSync(path.join(dir, "app.css"), '@import "tailwindcss";\n');
    writeFileSync(
      path.join(dir, "Utilities.svelte"),
      UTILITIES.map(
        (utility) =>
          `<${tagOf(utility)} class="${utility}"></${tagOf(utility)}>`,
      ).join("\n"),
    );
    const { table, warnings } = await buildClassTable({
      root: process.cwd(),
      css: path.join(dir, "app.css"),
      sources: [dir],
      fonts: {},
    });
    const shipped = JSON.stringify(table);
    const parsed = JSON.parse(shipped) as typeof table;
    for (const utility of UTILITIES)
      tables.set(
        utility,
        resolveClasses(parsed, tagOf(utility), utility, STATE).attrs,
      );
    for (const utility of UTILITIES) {
      if (warnings.some((warning) => warning.includes(`"${utility}"`)))
        warned.add(utility);
    }
    const compiler = await compile('@import "tailwindcss";', {
      base: process.cwd(),
      loadStylesheet: async (id, base) => {
        const { readFile } = await import("node:fs/promises");
        const { createRequire } = await import("node:module");
        const file = createRequire(path.join(base, "noop.js")).resolve(
          id === "tailwindcss" ? "tailwindcss/index.css" : id,
        );
        return {
          path: file,
          base: path.dirname(file),
          content: await readFile(file, "utf8"),
        };
      },
    });
    browser = await chromium.launch();
    measured = await measure(browser, compiler.build(UTILITIES), UTILITIES, [
      ...COMPARED,
    ]);
  }, 120_000);

  afterAll(async () => {
    await browser.close();
  });

  it("covers about 200 utilities", () => {
    expect(new Set(UTILITIES).size).toBe(UTILITIES.length);
    expect(UTILITIES.length).toBeGreaterThanOrEqual(200);
  });

  it.each(UTILITIES)("%s", (utility) => {
    const result = measured[utility];
    expect(
      result?.declared.length,
      `Chrome has no rule for ${utility}`,
    ).toBeGreaterThan(0);
    if (result == null) return;
    expect(
      differences(
        result,
        tables.get(utility) ?? {},
        tagOf(utility),
        warned.has(utility),
      ),
      KNOWN[utility]?.reason,
    ).toEqual(KNOWN[utility]?.differences ?? []);
  });
});
