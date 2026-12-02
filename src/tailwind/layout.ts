import type {
  LayoutLength,
  LayoutPlacement,
  LayoutRepeat,
  LayoutStyle,
  LayoutTrack,
} from "./layout-encoding.ts";
import type { Expression } from "./runtime.ts";
import type { Lookup } from "./values.ts";
import {
  compact,
  numberOf,
  quantityOf,
  splitTopLevel,
  substitute,
  Unsupported,
} from "./values.ts";

type Context = { lookup: Lookup; fontSize: Expression };
type Handler = (text: string, context: Context) => LayoutStyle;

const KEYWORDS = new Set([
  "auto",
  "min-content",
  "max-content",
  "fit-content",
  "stretch",
]);

const ALIASES: Readonly<Record<string, string>> = {
  none: "auto",
  "-webkit-fill-available": "stretch",
  "-moz-available": "stretch",
};

const DISPLAYS: Readonly<Record<string, string>> = {
  block: "block",
  "flow-root": "block",
  "list-item": "block",
  flex: "flex",
  "inline-flex": "flex",
  grid: "grid",
  "inline-grid": "grid",
  none: "none",
};

const POSITIONS: Readonly<Record<string, string>> = {
  static: "static",
  relative: "relative",
  sticky: "relative",
  absolute: "absolute",
  fixed: "absolute",
};

const OVERFLOWS: Readonly<Record<string, string>> = {
  visible: "visible",
  clip: "clip",
  hidden: "hidden",
  scroll: "scroll",
  auto: "scroll",
};

const CONTENT: Readonly<Record<string, string>> = {
  normal: "normal",
  start: "start",
  left: "start",
  end: "end",
  right: "end",
  "flex-start": "flex-start",
  "flex-end": "flex-end",
  center: "center",
  stretch: "stretch",
  "space-between": "space-between",
  "space-evenly": "space-evenly",
  "space-around": "space-around",
};

const ITEMS: Readonly<Record<string, string>> = {
  normal: "normal",
  auto: "normal",
  start: "start",
  "self-start": "start",
  left: "start",
  end: "end",
  "self-end": "end",
  right: "end",
  "flex-start": "flex-start",
  "flex-end": "flex-end",
  center: "center",
  baseline: "baseline",
  "first baseline": "baseline",
  stretch: "stretch",
};

const SIDES: Readonly<Record<string, Array<string>>> = {
  "": ["top", "end", "bottom", "start"],
  "-top": ["top"],
  "-bottom": ["bottom"],
  "-left": ["start"],
  "-right": ["end"],
  "-inline": ["start", "end"],
  "-inline-start": ["start"],
  "-inline-end": ["end"],
  "-block": ["top", "bottom"],
  "-block-start": ["top"],
  "-block-end": ["bottom"],
};

const BOX =
  /^(margin|padding|inset|border)((?:-(?:top|bottom|left|right|inline|block))?(?:-(?:start|end))?)(-width)?$/;

const SIZES: Readonly<Record<string, string>> = {
  width: "width",
  height: "height",
  "min-width": "min-width",
  "min-height": "min-height",
  "max-width": "max-width",
  "max-height": "max-height",
  "inline-size": "width",
  "block-size": "height",
  "min-inline-size": "min-width",
  "min-block-size": "min-height",
  "max-inline-size": "max-width",
  "max-block-size": "max-height",
};

const BORDER_WIDTHS: Readonly<Record<string, string>> = {
  thin: "1px",
  medium: "3px",
  thick: "5px",
};

function lengthOf(text: string, context: Context): LayoutLength {
  const keyword = ALIASES[text] ?? text;
  if (KEYWORDS.has(keyword)) return keyword;
  const quantity = quantityOf(text, context.fontSize);
  if (quantity.unit === "%") {
    if (typeof quantity.value !== "number")
      throw new Unsupported(`"${text}" mixes a percentage with a length`);
    return `${String(quantity.value)}%`;
  }
  if (quantity.unit !== "px" && quantity.value !== 0)
    throw new Unsupported(`"${text}" isn't a length`);
  return quantity.value;
}

function trackSizeOf(text: string, context: Context): LayoutLength {
  if (/^[\d.]+fr$/.test(text)) return text;
  const fit = /^fit-content\((.+)\)$/.exec(text);
  if (fit == null) return lengthOf(text, context);
  const limit = lengthOf(fit[1]?.trim() ?? "", context);
  if (
    typeof limit === "object" ||
    (typeof limit === "string" && !limit.endsWith("%"))
  )
    throw new Unsupported(`fit-content() needs a fixed length in "${text}"`);
  return `fit-content(${String(limit)})`;
}

function trackOf(text: string, context: Context): LayoutTrack {
  const minmax = /^minmax\((.+)\)$/.exec(text);
  if (minmax != null) {
    const [min = "", max = ""] = splitTopLevel(minmax[1] ?? "", /,/).map(
      (part) => part.trim(),
    );
    return [trackSizeOf(min, context), trackSizeOf(max, context)];
  }
  const size = trackSizeOf(text, context);
  const isFlexible =
    typeof size === "string" &&
    (size.endsWith("fr") || size.startsWith("fit-content("));
  return [isFlexible ? "auto" : size, size];
}

function tracksOf(text: string, context: Context): Array<LayoutTrack> {
  return splitTopLevel(text, /\s/).map((track) => trackOf(track, context));
}

function templateOf(
  text: string,
  context: Context,
): Array<LayoutTrack | LayoutRepeat> {
  const tracks = compact(text.replaceAll(/\[[^\]]*\]/g, " "));
  if (tracks === "none" || tracks === "") return [];
  if (/^(?:subgrid|masonry)/.test(tracks))
    throw new Unsupported(`grid templates can't use "${tracks}"`);
  return splitTopLevel(tracks, /\s/).map((part) => {
    const repeat = /^repeat\((.+)\)$/.exec(part);
    if (repeat == null) return trackOf(part, context);
    const [count = "", ...rest] = splitTopLevel(repeat[1] ?? "", /,/);
    const times = count.trim();
    return {
      repeat:
        times === "auto-fill" || times === "auto-fit"
          ? times
          : Math.max(Math.round(numberOf(times)), 1),
      tracks: tracksOf(rest.join(",").trim(), context),
    };
  });
}

function placementOf(text: string): LayoutPlacement {
  if (text === "auto" || text === "") return "auto";
  const span = /^span\s+(\d+)$/.exec(text);
  if (span != null) return `span ${Number(span[1])}`;
  const line = Number(text);
  if (line === 0 || !Number.isSafeInteger(line))
    throw new Unsupported(`grid line "${text}" isn't a line number`);
  return line;
}

function placements(axis: "row" | "column", text: string): LayoutStyle {
  const [start = "auto", end = "auto"] = text
    .split("/")
    .map((part) => part.trim());
  return {
    [`grid-${axis}-start`]: placementOf(start),
    [`grid-${axis}-end`]: placementOf(end),
  };
}

function oneOf(table: Readonly<Record<string, string>>, text: string): string {
  const mapped = table[text.replace(/^(?:safe|unsafe)\s+/, "")];
  if (mapped == null)
    throw new Unsupported(`"${text}" isn't a value the layout engine reads`);
  return mapped;
}

function box(
  property: string,
  text: string,
  context: Context,
): LayoutStyle | null {
  const match = BOX.exec(property);
  if (match == null) return null;
  const [, kind = "", side = "", width] = match;
  if (kind === "border" && width == null) return null;
  const sides = SIDES[side];
  if (sides == null) return null;
  const values = splitTopLevel(text, /\s/).map((part) => {
    const value = lengthOf(BORDER_WIDTHS[part] ?? part, context);
    if (value === "auto" && kind !== "margin" && kind !== "inset")
      throw new Unsupported(`${kind} can't be auto`);
    return value;
  });
  const [first = 0, second = first, third = first, fourth = second] = values;
  const expanded =
    sides.length === 4 ? [first, second, third, fourth] : [first, second];
  return Object.fromEntries(
    sides.map((edge, index) => [`${kind}-${edge}`, expanded[index] ?? first]),
  );
}

function borderShorthand(
  property: string,
  text: string,
  context: Context,
): LayoutStyle | null {
  const match =
    /^border((?:-(?:top|bottom|left|right|inline|block))?(?:-(?:start|end))?)$/.exec(
      property,
    );
  if (match == null) return null;
  const parts = splitTopLevel(text, /\s/);
  const isHidden = parts.some((part) => part === "none" || part === "hidden");
  const width = parts.find((part) =>
    /^(?:[\d.]|calc\(|thin$|medium$|thick$)/.test(part),
  );
  if (!isHidden && width == null) return {};
  return box(
    `border${match[1] ?? ""}-width`,
    isHidden ? "0" : (width ?? "0"),
    context,
  );
}

const NUMBER = /^(?:\d+(?:\.\d+)?|\.\d+)$/;

function flex(text: string, context: Context): LayoutStyle {
  const parts = text.split(" ");
  const style = (
    grow: number,
    shrink: number,
    basis: LayoutLength,
  ): LayoutStyle => ({
    "flex-grow": grow,
    "flex-shrink": shrink,
    "flex-basis": basis,
  });
  const [first = "", second = "", third] = parts;
  if (parts.length === 1) {
    if (first === "none") return style(0, 0, "auto");
    if (first === "auto") return style(1, 1, "auto");
    if (first === "initial") return style(0, 1, "auto");
    if (NUMBER.test(first)) return style(numberOf(first), 1, "0%");
    return style(1, 1, lengthOf(first, context));
  }
  if (!NUMBER.test(first))
    throw new Unsupported(`flex: ${text} isn't a flex value`);
  if (third == null)
    return NUMBER.test(second)
      ? style(numberOf(first), numberOf(second), "0%")
      : style(numberOf(first), 1, lengthOf(second, context));
  if (!NUMBER.test(second))
    throw new Unsupported(`flex: ${text} isn't a flex value`);
  return style(numberOf(first), numberOf(second), lengthOf(third, context));
}

function gaps(text: string, context: Context): Array<LayoutLength> {
  return splitTopLevel(text, /\s/).map((part) =>
    lengthOf(part === "normal" ? "0" : part, context),
  );
}

function aspectRatio(text: string): LayoutStyle {
  if (text === "auto") return { "aspect-ratio": 0 };
  const [width = "1", height] = text
    .replace(/^auto\s+/, "")
    .split("/")
    .map((part) => part.trim());
  return {
    "aspect-ratio":
      height == null ? numberOf(width) : numberOf(width) / numberOf(height),
  };
}

function place(kind: "content" | "items" | "self", text: string): LayoutStyle {
  const [align = "", justify = align] = splitTopLevel(text, /\s/);
  const table = kind === "content" ? CONTENT : ITEMS;
  const name = kind === "content" ? "content" : kind;
  return {
    [`align-${name}`]: oneOf(table, align),
    [`justify-${name}`]: oneOf(table, justify),
  };
}

function keyword(
  name: string,
  table: Readonly<Record<string, string>>,
): Handler {
  return (text) => ({ [name]: oneOf(table, text) });
}

const HANDLERS: ReadonlyMap<string, Handler> = new Map<string, Handler>([
  [
    "display",
    (text) =>
      ["inline", "inline-block", "contents"].includes(text)
        ? {}
        : { display: oneOf(DISPLAYS, text) },
  ],
  ["position", keyword("position", POSITIONS)],
  [
    "box-sizing",
    (text) => ({
      "box-sizing": text === "content-box" ? "content-box" : "border-box",
    }),
  ],
  [
    "overflow",
    (text) => {
      const [x = "visible", y = x] = text.split(" ", 2);
      return {
        "overflow-x": oneOf(OVERFLOWS, x),
        "overflow-y": oneOf(OVERFLOWS, y),
      };
    },
  ],
  ["overflow-x", keyword("overflow-x", OVERFLOWS)],
  ["overflow-y", keyword("overflow-y", OVERFLOWS)],
  ["flex-direction", (text) => ({ "flex-direction": text })],
  ["flex-wrap", (text) => ({ "flex-wrap": text })],
  [
    "flex-flow",
    (text) => {
      const style: LayoutStyle = {};
      for (const part of text.split(" "))
        style[part.includes("wrap") ? "flex-wrap" : "flex-direction"] = part;
      return style;
    },
  ],
  ["flex", flex],
  ["flex-grow", (text) => ({ "flex-grow": numberOf(text) })],
  ["flex-shrink", (text) => ({ "flex-shrink": numberOf(text) })],
  [
    "flex-basis",
    (text, context) => ({ "flex-basis": lengthOf(text, context) }),
  ],
  ["order", (text) => ({ order: numberOf(text) })],
  ["justify-content", keyword("justify-content", CONTENT)],
  ["align-content", keyword("align-content", CONTENT)],
  ["align-items", keyword("align-items", ITEMS)],
  ["align-self", keyword("align-self", ITEMS)],
  ["justify-items", keyword("justify-items", ITEMS)],
  ["justify-self", keyword("justify-self", ITEMS)],
  ["place-content", (text) => place("content", text)],
  ["place-items", (text) => place("items", text)],
  ["place-self", (text) => place("self", text)],
  [
    "gap",
    (text, context) => {
      const [row = 0, column = row] = gaps(text, context);
      return { "row-gap": row, "column-gap": column };
    },
  ],
  ["row-gap", (text, context) => ({ "row-gap": gaps(text, context)[0] ?? 0 })],
  [
    "column-gap",
    (text, context) => ({ "column-gap": gaps(text, context)[0] ?? 0 }),
  ],
  ["aspect-ratio", aspectRatio],
  [
    "grid-template-columns",
    (text, context) => ({ "grid-template-columns": templateOf(text, context) }),
  ],
  [
    "grid-template-rows",
    (text, context) => ({ "grid-template-rows": templateOf(text, context) }),
  ],
  [
    "grid-auto-columns",
    (text, context) => ({ "grid-auto-columns": tracksOf(text, context) }),
  ],
  [
    "grid-auto-rows",
    (text, context) => ({ "grid-auto-rows": tracksOf(text, context) }),
  ],
  ["grid-auto-flow", (text) => ({ "grid-auto-flow": text })],
  ["grid-column", (text) => placements("column", text)],
  ["grid-row", (text) => placements("row", text)],
  ["grid-column-start", (text) => ({ "grid-column-start": placementOf(text) })],
  ["grid-column-end", (text) => ({ "grid-column-end": placementOf(text) })],
  ["grid-row-start", (text) => ({ "grid-row-start": placementOf(text) })],
  ["grid-row-end", (text) => ({ "grid-row-end": placementOf(text) })],
]);

export function layoutStyle(
  property: string,
  value: string,
  lookup: Lookup,
  fontSize: Expression,
): LayoutStyle | null {
  const context: Context = { lookup, fontSize };
  const text = compact(substitute(value, lookup));
  const size = SIZES[property];
  if (size != null) return { [size]: lengthOf(text, context) };
  if (["top", "bottom", "left", "right"].includes(property))
    return box(`inset-${property}`, text, context);
  const handler = HANDLERS.get(property);
  if (handler != null) return handler(text, context);
  return (
    box(property, text, context) ?? borderShorthand(property, text, context)
  );
}
