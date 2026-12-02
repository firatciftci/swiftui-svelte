import type {
  ElementModifiers,
  NativeElements,
} from "@sveltenative/swiftui/elements";
import type { Attributes, Expression } from "./runtime.ts";
import type { Lookup, Rgba } from "./values.ts";
import { SYSTEM_COLORS } from "./system-colors.ts";
import {
  compact,
  degreesOf,
  fixedPixels,
  numberOf,
  parseColor,
  pixels,
  quantityOf,
  splitTopLevel,
  substitute,
  times,
  toHex,
  Unsupported,
} from "./values.ts";

export type Declaration = {
  property: string;
  value: string;
  important: boolean;
};
export type Patch = {
  attrs: Attributes;
  only?: Array<string>;
  when?: Array<string>;
};
export type Mapping = { patches: Array<Patch>; problems: Array<string> };

type Context = {
  candidate: string;
  lookup: Lookup;
  isLocal: (name: string) => boolean;
  fontSize: Expression;
  fonts: ReadonlyMap<string, string>;
  corners: Record<string, Expression>;
  notes: Array<string>;
};

const VERTICAL = ["vstack", "lazyvstack"];
const HORIZONTAL = ["hstack", "lazyhstack"];
const STACKS = [...VERTICAL, ...HORIZONTAL];
const WRAPPING = [...STACKS, "flowstack"];

type Modifier<Name extends keyof ElementModifiers> = NonNullable<
  ElementModifiers[Name]
>;

export const WEIGHTS: Readonly<Record<string, Modifier<"weight">>> = {
  "100": "ultraLight",
  "200": "thin",
  "300": "light",
  "400": "regular",
  "500": "medium",
  "600": "semibold",
  "700": "bold",
  "800": "heavy",
  "900": "black",
};

const DESIGNS: Readonly<Record<string, Modifier<"design">>> = {
  serif: "serif",
  "ui-serif": "serif",
  monospace: "monospaced",
  "ui-monospace": "monospaced",
  "sans-serif": "default",
  "ui-sans-serif": "default",
  "system-ui": "default",
  "-apple-system": "default",
  BlinkMacSystemFont: "default",
};

const BLEND_MODES = new Set([
  "normal",
  "multiply",
  "screen",
  "overlay",
  "darken",
  "lighten",
  "color-dodge",
  "color-burn",
  "soft-light",
  "hard-light",
  "difference",
  "exclusion",
  "hue",
  "saturation",
  "color",
  "luminosity",
  "plus-lighter",
  "plus-darker",
]);

export const ignoredProperties = new Set([
  "accent-color",
  "animation-timing-function",
  "appearance",
  "box-sizing",
  "caret-color",
  "color-scheme",
  "content-visibility",
  "contain",
  "cursor",
  "font-feature-settings",
  "font-smoothing",
  "font-variation-settings",
  "forced-color-adjust",
  "hyphens",
  "isolation",
  "outline",
  "outline-color",
  "outline-offset",
  "outline-style",
  "outline-width",
  "overflow-wrap",
  "overscroll-behavior",
  "resize",
  "scroll-behavior",
  "scrollbar-width",
  "tab-size",
  "text-rendering",
  "text-size-adjust",
  "touch-action",
  "transition-behavior",
  "transition-property",
  "transform-origin",
  "will-change",
  "word-break",
]);

const CORNERS: Record<string, string> = {
  "border-top-left-radius": "topLeading",
  "border-top-right-radius": "topTrailing",
  "border-bottom-left-radius": "bottomLeading",
  "border-bottom-right-radius": "bottomTrailing",
  "border-start-start-radius": "topLeading",
  "border-start-end-radius": "topTrailing",
  "border-end-start-radius": "bottomLeading",
  "border-end-end-radius": "bottomTrailing",
};

const PADDING_EDGES: Record<string, Array<string>> = {
  padding: ["top", "leading", "bottom", "trailing"],
  "padding-inline": ["leading", "trailing"],
  "padding-block": ["top", "bottom"],
  "padding-top": ["top"],
  "padding-right": ["trailing"],
  "padding-bottom": ["bottom"],
  "padding-left": ["leading"],
  "padding-inline-start": ["leading"],
  "padding-inline-end": ["trailing"],
};

const POSITIONING = new Set([
  "bottom",
  "inset",
  "inset-block",
  "inset-inline",
  "left",
  "right",
  "top",
  "position",
]);

const MARGIN_EDGES: Record<string, Array<string>> = {
  margin: ["top", "leading", "bottom", "trailing"],
  "margin-inline": ["leading", "trailing"],
  "margin-block": ["top", "bottom"],
  "margin-top": ["top"],
  "margin-right": ["trailing"],
  "margin-bottom": ["bottom"],
  "margin-left": ["leading"],
  "margin-inline-start": ["leading"],
  "margin-inline-end": ["trailing"],
  "margin-block-start": ["top"],
  "margin-block-end": ["bottom"],
};

const BORDER_EDGES: Record<string, Array<string>> = {
  "border-width": ["top", "leading", "bottom", "trailing"],
  "border-top-width": ["top"],
  "border-right-width": ["trailing"],
  "border-bottom-width": ["bottom"],
  "border-left-width": ["leading"],
  "border-inline-width": ["leading", "trailing"],
  "border-block-width": ["top", "bottom"],
  "border-inline-start-width": ["leading"],
  "border-inline-end-width": ["trailing"],
  "border-block-start-width": ["top"],
  "border-block-end-width": ["bottom"],
};

const ALIGNMENTS: Readonly<
  Record<
    string,
    {
      horizontal:
        | NonNullable<NativeElements["vstack"]["alignment"]>
        | "stretch";
      vertical: NonNullable<NativeElements["hstack"]["alignment"]> | "stretch";
    }
  >
> = {
  start: { horizontal: "leading", vertical: "top" },
  "flex-start": { horizontal: "leading", vertical: "top" },
  center: { horizontal: "center", vertical: "center" },
  end: { horizontal: "trailing", vertical: "bottom" },
  "flex-end": { horizontal: "trailing", vertical: "bottom" },
  stretch: { horizontal: "stretch", vertical: "stretch" },
};

function stack(
  direction: "horizontal" | "vertical",
  only?: Array<string>,
  isReverse = false,
): Array<Patch> {
  return [
    {
      attrs: isReverse
        ? { css: true, direction, reverse: true }
        : { css: true, direction },
      only,
    },
  ];
}

const DISTRIBUTION: Readonly<Record<string, string>> = {
  start: "start",
  "flex-start": "start",
  normal: "start",
  end: "end",
  "flex-end": "end",
  center: "center",
  "space-between": "between",
  "space-around": "around",
  "space-evenly": "evenly",
};

const ALIGN_CONTENT: Readonly<Record<string, string>> = {
  ...DISTRIBUTION,
  normal: "stretch",
  stretch: "stretch",
};

const JUSTIFY_ITEMS: Readonly<Record<string, string>> = {
  start: "start",
  "flex-start": "start",
  "self-start": "start",
  center: "center",
  end: "end",
  "flex-end": "end",
  "self-end": "end",
  stretch: "stretch",
  normal: "stretch",
};

const NUMERIC = /^(?:\d+(?:\.\d+)?|\.\d+)$/;

const TEXT_CASES: Readonly<Record<string, Modifier<"textcase">>> = {
  uppercase: "uppercase",
  lowercase: "lowercase",
  capitalize: "capitalize",
  none: "none",
};

const ALIGN_SELF: Readonly<Record<string, Modifier<"selfalign">>> = {
  start: "start",
  "flex-start": "start",
  center: "center",
  end: "end",
  "flex-end": "end",
  stretch: "stretch",
};

function reason(property: string): string {
  if (POSITIONING.has(property))
    return "Absolute and fixed positioning don't exist in SwiftUI. Use zstack with an alignment, an overlay, or the offset and position attributes";
  if (
    property.startsWith("grid") ||
    property.startsWith("justify-") ||
    property.startsWith("place-")
  )
    return "CSS grid and item distribution don't exist in SwiftUI. Use a grid, lazyvgrid, or lazyhgrid element, or a spacer";
  if (property === "content") return "Pseudo-elements don't exist in SwiftUI";
  if (property.startsWith("background"))
    return "Background images and positions don't exist in SwiftUI. Use an imageview or asyncimage element";
  if (property.startsWith("animation"))
    return "CSS keyframe animations don't exist in SwiftUI. Use the animation attribute or a symbol effect";
  return `${property} has no native equivalent`;
}

function latestDeclarations(
  declarations: Array<Declaration>,
): Array<Declaration> {
  return declarations.filter(
    (declaration, index) =>
      declarations.findLastIndex(
        (other) => other.property === declaration.property,
      ) === index,
  );
}

function isWideKeyword(value: string, lookup: Lookup): boolean {
  try {
    return /^(?:inherit|initial|unset|revert|revert-layer)$/.test(
      substitute(value, lookup).trim(),
    );
  } catch (error) {
    if (error instanceof Unsupported) return false;
    throw error;
  }
}

function addDeclaration(
  declaration: Declaration,
  context: Context,
  mapping: Mapping,
): void {
  let problem: string;
  try {
    const patches = mapDeclaration(declaration, context);
    if (patches != null) {
      mapping.patches.push(...patches);
      return;
    }
    problem = reason(declaration.property);
  } catch (error) {
    if (!(error instanceof Unsupported)) throw error;
    problem = error.message;
  }
  if (isWideKeyword(declaration.value, context.lookup))
    mapping.patches.push({ attrs: {} });
  else mapping.problems.push(problem);
}

export const NO_EQUIVALENT = "This utility has no native equivalent";

export function mapCandidate(
  candidate: string,
  declarations: Array<Declaration>,
  globals: Lookup,
  fonts: ReadonlyMap<string, string>,
): Mapping {
  const locals = new Map<string, string>();
  for (const declaration of declarations) {
    if (declaration.property.startsWith("--"))
      locals.set(declaration.property, declaration.value);
  }
  const lookup: Lookup = (name) => locals.get(name) ?? globals(name);
  const mapping: Mapping = { patches: [], problems: [] };
  const context: Context = {
    candidate,
    lookup,
    isLocal: (name) => locals.has(name),
    fontSize: fontSizeOf(declarations, lookup, mapping.problems),
    fonts,
    corners: {},
    notes: mapping.problems,
  };
  for (const declaration of latestDeclarations(declarations))
    addDeclaration(declaration, context, mapping);
  const corners = Object.values(context.corners);
  const [first] = corners;
  if (
    corners.length === 4 &&
    corners.every((corner) => JSON.stringify(corner) === JSON.stringify(first))
  )
    mapping.patches.push({ attrs: { radius: first } });
  else if (corners.length > 0)
    mapping.patches.push({ attrs: { clipshape: context.corners } });
  if (mapping.patches.length === 0 && mapping.problems.length === 0)
    mapping.problems.push(NO_EQUIVALENT);
  return mapping;
}

function fontSizeOf(
  declarations: Array<Declaration>,
  lookup: Lookup,
  problems: Array<string>,
): Expression {
  const size = declarations.find(
    (declaration) => declaration.property === "font-size",
  );
  if (size == null) return { op: "fontSize", args: [] };
  try {
    return pixels(substitute(size.value, lookup), 16);
  } catch (error) {
    if (!(error instanceof Unsupported)) throw error;
    problems.push(error.message);
    return 16;
  }
}

function resolved(value: string, { lookup }: Context): string {
  return substitute(value, lookup);
}

function points(value: string, context: Context): Expression {
  return pixels(substitute(value, context.lookup), context.fontSize);
}

const PLATFORM_COLOR = /^platformColor\((.+)\)$/;

function systemColorOf(name: string): string {
  if (!SYSTEM_COLORS.has(name))
    throw new Unsupported(
      `platformColor(${name}) isn't a system color this library supports`,
    );
  return name;
}

function colorOf(value: string, context: Context): string | null {
  const platform = PLATFORM_COLOR.exec(
    substitute(value, context.lookup).trim(),
  );
  if (platform != null) return systemColorOf(platform[1]?.trim() ?? "");
  const parsed = parseColor(resolved(value, context));
  return parsed === "currentcolor" ? null : toHex(parsed);
}

function spread(value: string): Array<string> {
  return splitTopLevel(value.trim(), /\s/);
}

function percentOf(text: string, context: Context): string | null {
  const quantity = quantityOf(text, context.fontSize);
  if (quantity.unit !== "%" || typeof quantity.value !== "number") return null;
  return `${String(quantity.value)}%`;
}

function basisOf(value: string, context: Context): string | Expression {
  const text = compact(resolved(value, context));
  if (text === "auto") return "auto";
  return percentOf(text, context) ?? points(text, context);
}

function flexOf(value: string, context: Context): Attributes | null {
  const parts = compact(resolved(value, context)).split(" ");
  const [first = "", second, third] = parts;
  if (parts.length === 1) {
    if (first === "none") return { grow: 0, shrink: 0, basis: "auto" };
    if (first === "auto") return { grow: 1, shrink: 1, basis: "auto" };
    if (first === "initial") return { grow: 0, shrink: 1, basis: "auto" };
    if (NUMERIC.test(first))
      return { grow: numberOf(first), shrink: 1, basis: "0%" };
    return { grow: 1, shrink: 1, basis: basisOf(first, context) };
  }
  if (second == null || !NUMERIC.test(first)) return null;
  if (third == null)
    return {
      grow: numberOf(first),
      shrink: 1,
      basis: basisOf(second, context),
    };
  if (!NUMERIC.test(second)) return null;
  return {
    grow: numberOf(first),
    shrink: numberOf(second),
    basis: basisOf(third, context),
  };
}

function placement(
  start: string,
  end: string,
  value: string,
  context: Context,
): Array<Patch> {
  const [first = "", second] = compact(resolved(value, context)).split("/", 2);
  return [
    {
      attrs:
        second == null
          ? { [start]: first.trim() }
          : { [start]: first.trim(), [end]: second.trim() },
    },
  ];
}

type Handler = (
  value: string,
  context: Context,
  raw: string,
) => Array<Patch> | null;

const HANDLERS = new Map<string, Handler>([
  [
    "border-radius",
    (value, context) => {
      return [{ attrs: { radius: points(value, context) } }];
    },
  ],
  [
    "display",
    (_value, _context, raw) => {
      if (raw === "none") return [{ attrs: { removed: true } }];
      const shown: Patch = { attrs: { removed: false } };
      if (["flex", "inline-flex"].includes(raw))
        return [...stack("horizontal", STACKS), shown];
      if (["grid", "inline-grid"].includes(raw))
        return [
          {
            attrs: { css: true, direction: "vertical", grid: true },
            only: STACKS,
          },
          shown,
        ];
      return [
        "block",
        "inline",
        "inline-block",
        "contents",
        "-webkit-box",
      ].includes(raw)
        ? [shown]
        : null;
    },
  ],
  [
    "visibility",
    (_value, _context, raw) => {
      if (raw === "hidden") return [{ attrs: { hidden: true } }];
      return raw === "visible" ? [{ attrs: { hidden: false } }] : null;
    },
  ],
  [
    "position",
    (_value, _context, raw) => {
      return raw === "relative" || raw === "static" ? [{ attrs: {} }] : null;
    },
  ],
  [
    "overflow",
    (_value, _context, raw) => {
      if (raw === "hidden" || raw === "clip")
        return [{ attrs: { clipped: true } }];
      return raw === "visible" ? [{ attrs: { clipped: false } }] : null;
    },
  ],
  [
    "width",
    (_value, context, raw) => {
      return sizing("width", raw, context);
    },
  ],
  [
    "height",
    (_value, context, raw) => {
      return sizing("height", raw, context);
    },
  ],
  [
    "min-width",
    (_value, context, raw) => {
      return sizing("min-width", raw, context);
    },
  ],
  [
    "min-height",
    (_value, context, raw) => {
      return sizing("min-height", raw, context);
    },
  ],
  [
    "max-width",
    (_value, context, raw) => {
      return sizing("max-width", raw, context);
    },
  ],
  [
    "max-height",
    (_value, context, raw) => {
      return sizing("max-height", raw, context);
    },
  ],
  [
    "aspect-ratio",
    (value, context) => {
      const [first = "1", second] = resolved(value, context)
        .split("/")
        .map((part) => part.trim());
      return [
        {
          attrs: {
            aspectratio:
              second == null
                ? numberOf(first)
                : numberOf(first) / numberOf(second),
          },
        },
      ];
    },
  ],
  [
    "flex",
    (value, context) => {
      const attrs = flexOf(value, context);
      return attrs == null ? null : [{ attrs }];
    },
  ],
  [
    "flex-basis",
    (value, context) => {
      return [{ attrs: { basis: basisOf(value, context) } }];
    },
  ],
  [
    "flex-direction",
    (_value, _context, raw) => {
      if (raw === "column") return stack("vertical", VERTICAL);
      if (raw === "column-reverse") return stack("vertical", VERTICAL, true);
      if (raw === "row") return stack("horizontal", HORIZONTAL);
      return raw === "row-reverse"
        ? stack("horizontal", HORIZONTAL, true)
        : null;
    },
  ],
  [
    "grid-template-columns",
    (value, context) => {
      return [{ attrs: { gridcolumns: compact(resolved(value, context)) } }];
    },
  ],
  [
    "grid-template-rows",
    (value, context) => {
      return [{ attrs: { gridrows: compact(resolved(value, context)) } }];
    },
  ],
  [
    "grid-auto-columns",
    (value, context) => {
      return [
        { attrs: { gridautocolumns: compact(resolved(value, context)) } },
      ];
    },
  ],
  [
    "grid-auto-rows",
    (value, context) => {
      return [{ attrs: { gridautorows: compact(resolved(value, context)) } }];
    },
  ],
  [
    "grid-auto-flow",
    (value, context) => {
      return [{ attrs: { gridflow: compact(resolved(value, context)) } }];
    },
  ],
  [
    "grid-column",
    (value, context) => {
      return placement("gridcolumnstart", "gridcolumnend", value, context);
    },
  ],
  [
    "grid-row",
    (value, context) => {
      return placement("gridrowstart", "gridrowend", value, context);
    },
  ],
  [
    "grid-column-start",
    (value, context) => {
      return [
        { attrs: { gridcolumnstart: compact(resolved(value, context)) } },
      ];
    },
  ],
  [
    "grid-column-end",
    (value, context) => {
      return [{ attrs: { gridcolumnend: compact(resolved(value, context)) } }];
    },
  ],
  [
    "grid-row-start",
    (value, context) => {
      return [{ attrs: { gridrowstart: compact(resolved(value, context)) } }];
    },
  ],
  [
    "grid-row-end",
    (value, context) => {
      return [{ attrs: { gridrowend: compact(resolved(value, context)) } }];
    },
  ],
  [
    "order",
    (value, context) => {
      return [{ attrs: { order: numberOf(resolved(value, context)) } }];
    },
  ],
  [
    "align-content",
    (_value, _context, raw) => {
      const side = ALIGN_CONTENT[raw];
      return side == null ? null : [{ attrs: { aligncontent: side } }];
    },
  ],
  [
    "table-layout",
    (_value, _context, raw) => {
      return raw === "fixed" || raw === "auto" ? [{ attrs: {} }] : null;
    },
  ],
  [
    "border-collapse",
    (_value, _context, raw) => {
      return raw === "collapse" || raw === "separate" ? [{ attrs: {} }] : null;
    },
  ],
  [
    "justify-content",
    (_value, _context, raw) => {
      const side = DISTRIBUTION[raw];
      if (side == null) return null;
      const patches: Array<Patch> = [{ attrs: { justify: side } }];
      if (["start", "center", "end"].includes(side)) {
        const vertical =
          side === "start" ? "top" : side === "end" ? "bottom" : "center";
        const horizontal =
          side === "start" ? "leading" : side === "end" ? "trailing" : "center";
        patches.push(
          { attrs: { framealignment: vertical }, only: VERTICAL },
          { attrs: { framealignment: horizontal }, only: HORIZONTAL },
        );
      }
      return patches;
    },
  ],
  [
    "justify-items",
    (_value, _context, raw) => {
      const side = JUSTIFY_ITEMS[raw];
      return side == null ? null : [{ attrs: { justifyitems: side } }];
    },
  ],
  [
    "align-self",
    (_value, _context, raw) => {
      const side = ALIGN_SELF[raw];
      return side == null ? null : [{ attrs: { selfalign: side } }];
    },
  ],
  [
    "justify-self",
    (_value, _context, raw) => {
      const side = ALIGN_SELF[raw];
      return side == null ? null : [{ attrs: { justifyself: side } }];
    },
  ],
  [
    "container-type",
    (_value, _context, raw) => {
      return raw === "inline-size" ? [{ attrs: { container: "" } }] : null;
    },
  ],
  [
    "container-name",
    (_value, _context, raw) => {
      return [{ attrs: { container: raw } }];
    },
  ],
  [
    "text-wrap",
    (_value, _context, raw) => {
      if (raw === "balance")
        return [{ attrs: { balanced: true }, only: ["txt"] }];
      if (["wrap", "pretty", "stable"].includes(raw))
        return [{ attrs: {}, only: ["txt"] }];
      if (raw === "nowrap") return [{ attrs: { lines: 1 }, only: ["txt"] }];
      return null;
    },
  ],
  [
    "flex-wrap",
    (_value, _context, raw) => {
      if (raw === "wrap") return [{ attrs: { wrap: "wrap" }, only: WRAPPING }];
      if (raw === "wrap-reverse")
        return [{ attrs: { wrap: "reverse" }, only: WRAPPING }];
      return raw === "nowrap" ? [{ attrs: {} }] : null;
    },
  ],
  [
    "flex-shrink",
    (value, context) => {
      return [{ attrs: { shrink: numberOf(resolved(value, context)) } }];
    },
  ],
  [
    "flex-grow",
    (value, context) => {
      return [{ attrs: { grow: numberOf(resolved(value, context)) } }];
    },
  ],
  [
    "align-items",
    (_value, _context, raw) => {
      return alignItems(raw);
    },
  ],
  [
    "gap",
    (value, context) => {
      const amount = points(value, context);
      return [
        {
          attrs: { spacing: amount, columngap: amount, rowgap: amount },
          only: STACKS,
        },
      ];
    },
  ],
  [
    "row-gap",
    (value, context) => {
      const amount = points(value, context);
      return [
        { attrs: { rowgap: amount } },
        { attrs: { spacing: amount }, only: VERTICAL },
      ];
    },
  ],
  [
    "column-gap",
    (value, context) => {
      const amount = points(value, context);
      return [
        { attrs: { columngap: amount } },
        { attrs: { spacing: amount }, only: HORIZONTAL },
      ];
    },
  ],
  [
    "z-index",
    (_value, _context, raw) => {
      return [{ attrs: { zindex: numberOf(raw) } }];
    },
  ],
  [
    "opacity",
    (_value, _context, raw) => {
      return [{ attrs: { opacity: numberOf(raw) } }];
    },
  ],
  [
    "box-shadow",
    (value, context, raw) => {
      return boxShadow(value, context, raw);
    },
  ],
  [
    "filter",
    (value, context) => {
      return filters(value, context);
    },
  ],
  [
    "backdrop-filter",
    (value, context) => {
      return backdropFilters(value, context);
    },
  ],
  [
    "color",
    (value, context) => {
      return [{ attrs: { color: colorOf(value, context) } }];
    },
  ],
  [
    "background-color",
    (value, context) => {
      return [{ attrs: { background: colorOf(value, context) } }];
    },
  ],
  [
    "background-image",
    (_value, context, raw) => {
      return gradient(raw, context);
    },
  ],
  [
    "font-size",
    (value, context) => {
      return [{ attrs: { size: points(value, context) } }];
    },
  ],
  [
    "line-height",
    (value, context, raw) => {
      if (raw === "normal") return [{ attrs: { linebox: null } }];
      const quantity = quantityOf(resolved(value, context), context.fontSize);
      if (quantity.unit === "" && typeof quantity.value === "number")
        return [
          { attrs: { linebox: times(quantity.value, context.fontSize) } },
        ];
      return [{ attrs: { linebox: points(value, context) } }];
    },
  ],
  [
    "font-weight",
    (value, context, raw) => {
      const numeric = resolved(value, context);
      const weight =
        numeric === "normal" ? "400" : numeric === "bold" ? "700" : numeric;
      const amount = Number(weight);
      if (!Number.isFinite(amount) || amount < 1 || amount > 1000)
        throw new Unsupported(`font-weight: ${raw} has no native equivalent`);
      const step =
        amount < 400 ? Math.floor(amount / 100) : Math.ceil(amount / 100);
      const nearest = String(Math.min(900, Math.max(100, step * 100)));
      if (nearest !== weight)
        context.notes.push(
          `font-weight: ${raw} uses the ${nearest} weight, as a browser would`,
        );
      return [{ attrs: { weight: WEIGHTS[nearest] } }];
    },
  ],
  [
    "font-family",
    (_value, context, raw) => {
      return [fontFamily(raw, context)];
    },
  ],
  [
    "font-style",
    (_value, _context, raw) => {
      return [{ attrs: { italic: raw === "italic" } }];
    },
  ],
  [
    "font-variant-numeric",
    (value, context) => {
      if (!resolved(value, context).includes("tabular-nums"))
        return [{ attrs: {} }];
      return [{ attrs: { monospaceddigit: true }, only: ["txt"] }];
    },
  ],
  [
    "letter-spacing",
    (value, context) => {
      return [{ attrs: { tracking: points(value, context) }, only: ["txt"] }];
    },
  ],
  [
    "text-align",
    (_value, _context, raw) => {
      return textAlign(raw);
    },
  ],
  [
    "text-decoration-line",
    (_value, _context, raw) => {
      return [
        {
          attrs: {
            underline: raw.includes("underline"),
            strikethrough: raw.includes("line-through"),
          },
          only: ["txt"],
        },
      ];
    },
  ],
  [
    "text-decoration-color",
    (value, context) => {
      return [
        { attrs: { underlinecolor: colorOf(value, context) }, only: ["txt"] },
      ];
    },
  ],
  [
    "text-decoration-style",
    (_value, _context, raw) => {
      return ["solid", "dotted", "dashed"].includes(raw)
        ? [{ attrs: { underlinestyle: raw }, only: ["txt"] }]
        : null;
    },
  ],
  [
    "text-transform",
    (_value, _context, raw) => {
      const textcase = TEXT_CASES[raw];
      return textcase == null ? null : [{ attrs: { textcase } }];
    },
  ],
  [
    "text-overflow",
    (_value, _context, raw) => {
      return raw === "ellipsis"
        ? [{ attrs: { truncation: "tail" }, only: ["txt"] }]
        : null;
    },
  ],
  [
    "white-space",
    (_value, _context, raw) => {
      if (raw === "nowrap") return [{ attrs: { lines: 1 }, only: ["txt"] }];
      if (raw === "pre" || raw === "pre-line")
        return [{ attrs: { whitespace: raw }, only: ["txt"] }];
      return raw === "normal"
        ? [{ attrs: { whitespace: "normal" }, only: ["txt"] }]
        : null;
    },
  ],
  [
    "-webkit-line-clamp",
    (_value, _context, raw) => {
      const lines = ["none", "unset"].includes(raw) ? null : numberOf(raw);
      return [{ attrs: { lines }, only: ["txt"] }];
    },
  ],
  [
    "user-select",
    (_value, _context, raw) => {
      if (raw === "none")
        return [{ attrs: { selectable: false }, only: ["txt"] }];
      return raw === "text" || raw === "all"
        ? [{ attrs: { selectable: true }, only: ["txt"] }]
        : null;
    },
  ],
  [
    "pointer-events",
    (_value, _context, raw) => {
      if (raw === "none") return [{ attrs: { hittestable: false } }];
      return raw === "auto" ? [{ attrs: {} }] : null;
    },
  ],
  [
    "mix-blend-mode",
    (_value, _context, raw) => {
      return BLEND_MODES.has(raw) ? [{ attrs: { blendmode: raw } }] : null;
    },
  ],
  [
    "scale",
    (value, context) => {
      return scale(resolved(value, context));
    },
  ],
  [
    "rotate",
    (value, context) => {
      const angle = resolved(value, context).trim();
      return [{ attrs: { rotation: angle === "none" ? 0 : degreesOf(angle) } }];
    },
  ],
  [
    "translate",
    (value, context) => {
      const [x = "0", y = "0"] = spread(resolved(value, context));
      return [
        {
          attrs: {
            offset: {
              x: pixels(x, context.fontSize),
              y: pixels(y, context.fontSize),
            },
          },
        },
      ];
    },
  ],
  [
    "transition-duration",
    (_value, context, raw) => {
      return [{ attrs: { $duration: milliseconds(resolved(raw, context)) } }];
    },
  ],
  [
    "transition-timing-function",
    (_value, context, raw) => {
      return [{ attrs: { $easing: easing(resolved(raw, context)) } }];
    },
  ],
  [
    "object-fit",
    (_value, _context, raw) => {
      return objectFit(raw);
    },
  ],
  ["tint", (value, context) => [{ attrs: { tint: colorOf(value, context) } }]],
  [
    "elevation",
    (value, context) => [
      {
        attrs: { elevation: numberOf(resolved(value, context)) },
        when: ["platform:android"],
      },
    ],
  ],
  [
    "ripple-color",
    (value, context) => [
      {
        attrs: { ripple: { color: colorOf(value, context) } },
        when: ["platform:android"],
      },
    ],
  ],
  [
    "ripple-layer",
    (value) => [
      {
        attrs: { ripple: { layer: value.trim() } },
        when: ["platform:android"],
      },
    ],
  ],
  [
    "corner-shape",
    (_value, _context, raw) => {
      if (raw === "squircle") return [{ attrs: { cornerstyle: "continuous" } }];
      if (raw === "round") return [{ attrs: { cornerstyle: "circular" } }];
      return null;
    },
  ],
]);

function isBoxProperty(property: string): boolean {
  return (
    Object.hasOwn(MARGIN_EDGES, property) ||
    Object.hasOwn(BORDER_EDGES, property) ||
    /^border(?:-[a-z-]+)?-(?:style|color)$/.test(property)
  );
}

function boxPatches(
  property: string,
  value: string,
  raw: string,
  context: Context,
): Array<Patch> | null {
  if (Object.hasOwn(MARGIN_EDGES, property)) {
    if (/^-?space-[xy]-/.test(context.candidate))
      return spacing(property, value, context);
    const amount = raw === "auto" ? "auto" : points(value, context);
    const edges = Object.fromEntries(
      (MARGIN_EDGES[property] ?? []).map((edge) => [edge, amount]),
    );
    return [{ attrs: { margin: edges } }];
  }
  if (Object.hasOwn(BORDER_EDGES, property)) {
    const amount = points(value, context);
    const edges = Object.fromEntries(
      (BORDER_EDGES[property] ?? []).map((edge) => [edge, amount]),
    );
    return [{ attrs: { $borderWidth: edges } }];
  }
  if (property.endsWith("-style"))
    return resolved(value, context) === "solid" ? [{ attrs: {} }] : null;
  return [{ attrs: { $borderColor: colorOf(value, context) } }];
}

const BORDER_STYLES = new Set([
  "none",
  "hidden",
  "solid",
  "dashed",
  "dotted",
  "double",
  "groove",
  "ridge",
  "inset",
  "outset",
]);

function borderShorthand(
  property: string,
  value: string,
  context: Context,
): Array<Patch> | null {
  const patches: Array<Patch> = [];
  for (const part of splitTopLevel(resolved(value, context).trim(), /\s/)) {
    const isWidth = /^(?:[\d.]|calc\(|thin$|medium$|thick$)/.test(part);
    const longhand = BORDER_STYLES.has(part)
      ? `${property}-style`
      : isWidth
        ? `${property}-width`
        : `${property}-color`;
    const isHidden = part === "none" || part === "hidden";
    const mapped = mapDeclaration(
      {
        property: isHidden ? `${property}-width` : longhand,
        value: isHidden ? "0" : part,
        important: false,
      },
      context,
    );
    if (mapped == null) return null;
    patches.push(...mapped);
  }
  return patches;
}

function mapDeclaration(
  declaration: Declaration,
  context: Context,
): Array<Patch> | null {
  const { property, value } = declaration;
  const raw = value.trim();
  if (property.startsWith("--"))
    return customProperty(property, value, context);
  if (
    ignoredProperties.has(property) ||
    (property !== "-webkit-line-clamp" && property.startsWith("-webkit-")) ||
    property.startsWith("-moz-")
  )
    return [{ attrs: {} }];
  if (/^border(?:-(?:top|right|bottom|left))?$/.test(property))
    return borderShorthand(property, value, context);
  if (
    property === "transform" &&
    (raw === "none" || raw.includes("translate3d"))
  )
    return [{ attrs: {} }];
  if (Object.hasOwn(PADDING_EDGES, property)) {
    const amount = points(value, context);
    const edges = Object.fromEntries(
      (PADDING_EDGES[property] ?? []).map((edge) => [edge, amount]),
    );
    return [{ attrs: { padding: edges } }];
  }
  if (isBoxProperty(property)) return boxPatches(property, value, raw, context);
  if (Object.hasOwn(CORNERS, property)) {
    const corner = CORNERS[property];
    if (corner != null) context.corners[corner] = points(value, context);
    return [{ attrs: {} }];
  }
  return HANDLERS.get(property)?.(value, context, raw) ?? null;
}

function customProperty(
  property: string,
  value: string,
  context: Context,
): Array<Patch> {
  const raw = value.trim();
  switch (property) {
    case "--tw-gradient-from":
    case "--tw-gradient-via":
    case "--tw-gradient-to": {
      return [
        {
          attrs: {
            $stop: { [property.slice(14)]: { color: colorOf(value, context) } },
          },
        },
      ];
    }
    case "--tw-gradient-from-position":
    case "--tw-gradient-via-position":
    case "--tw-gradient-to-position": {
      return [
        {
          attrs: {
            $stop: {
              [property.slice(14, -9)]: {
                location: numberOf(resolved(raw, context)),
              },
            },
          },
        },
      ];
    }
    case "--tw-ring-color": {
      return [{ attrs: { $ringColor: colorOf(value, context) } }];
    }
    case "--tw-shadow-color": {
      return [{ attrs: { $shadowColor: colorOf(value, context) } }];
    }
    case "--tw-inset-shadow-color": {
      return [{ attrs: { $insetShadowColor: colorOf(value, context) } }];
    }
    case "--tw-inset-ring-color": {
      return [{ attrs: { $insetRingColor: colorOf(value, context) } }];
    }
    default: {
      return [];
    }
  }
}

function spacing(
  property: string,
  value: string,
  context: Context,
): Array<Patch> | null {
  if (!/^-?space-[xy]-/.test(context.candidate)) return null;
  if (property === "margin-block-end")
    return [{ attrs: { spacing: points(value, context) }, only: VERTICAL }];
  if (property === "margin-inline-end")
    return [{ attrs: { spacing: points(value, context) }, only: HORIZONTAL }];
  return [{ attrs: {} }];
}

function alignItems(raw: string): Array<Patch> | null {
  const entry = ALIGNMENTS[raw];
  if (entry == null) return null;
  return [
    { attrs: { alignment: entry.horizontal }, only: VERTICAL },
    { attrs: { alignment: entry.vertical }, only: HORIZONTAL },
  ];
}

function textAlign(raw: string): Array<Patch> {
  const alignments: Readonly<
    Record<string, NonNullable<NativeElements["txt"]["alignment"]>>
  > = {
    left: "leading",
    start: "leading",
    center: "center",
    right: "trailing",
    end: "trailing",
  };
  const alignment = alignments[raw];
  if (alignment == null)
    throw new Unsupported(`text-align: ${raw} has no native equivalent`);
  return [{ attrs: { alignment }, only: ["txt"] }];
}

function objectFit(raw: string): Array<Patch> | null {
  const fits: Readonly<
    Record<string, NonNullable<NativeElements["asyncimage"]["fit"]>>
  > = { cover: "fill", contain: "fit", fill: "stretch" };
  const fit = fits[raw];
  return fit == null
    ? null
    : [{ attrs: { fit }, only: ["imageview", "asyncimage"] }];
}

const SCREEN_SAFE =
  /^calc\(100[dsl]?vh - \(env\(safe-area-inset-top\) \+ env\(safe-area-inset-bottom\)\)\)$/;

function sizing(property: string, raw: string, context: Context): Array<Patch> {
  const axis = property.endsWith("width") ? "width" : "height";
  const prefix = property.startsWith("min-")
    ? "min"
    : property.startsWith("max-")
      ? "max"
      : "";
  const key = prefix === "" ? axis : `${prefix}${axis}`;
  if (raw === "auto" && prefix === "") return [{ attrs: { [key]: null } }];
  const value = compact(raw);
  if (prefix === "max" && (raw === "none" || value === "100%"))
    return [{ attrs: { [key]: null } }];
  if (
    value === "100%" ||
    /^100[dsl]?v[hw]$/.test(value) ||
    SCREEN_SAFE.test(value)
  )
    return [{ attrs: { [key]: "infinity", boxsizing: "border-box" } }];
  const percent = percentOf(resolved(raw, context), context);
  if (percent != null)
    return [{ attrs: { [key]: percent, boxsizing: "border-box" } }];
  const quantity = quantityOf(resolved(raw, context), context.fontSize);
  const length = quantity.value;
  return [
    {
      attrs: {
        [key]:
          typeof length === "number" && !Number.isFinite(length)
            ? 9999
            : length,
        boxsizing: "border-box",
      },
    },
  ];
}

type Layer = {
  x: number;
  y: number;
  blur: number;
  spread: number;
  color: Rgba | "currentcolor";
};

function layers(
  value: string,
  context: Context,
): Array<Layer & { inset: boolean }> {
  const parsed = splitTopLevel(resolved(value, context), /,/).map((layer) => {
    const parts = splitTopLevel(layer.trim(), /\s/);
    const lengths: Array<number> = [];
    let layerColor: Rgba | "currentcolor" = "currentcolor";
    let isInset = false;
    for (const part of parts) {
      if (part === "inset") isInset = true;
      else if (/^(?:-?[\d.]|(?:calc|min|max|clamp|round)\()/.test(part))
        lengths.push(fixedPixels(part, context.fontSize));
      else layerColor = parseColor(part);
    }
    const [x = 0, y = 0, blur = 0, spreadLength = 0] = lengths;
    return {
      x,
      y,
      blur,
      spread: spreadLength,
      color: layerColor,
      inset: isInset,
    };
  });
  return parsed.filter(
    (layer) =>
      layer.color === "currentcolor" ||
      layer.color.a > 0 ||
      layer.x !== 0 ||
      layer.y !== 0 ||
      layer.blur !== 0 ||
      layer.spread !== 0,
  );
}

const TAILWIND_SHADOWS: ReadonlyArray<[string, string]> = [
  ["--tw-inset-shadow", "$insetShadow"],
  ["--tw-inset-ring-shadow", "$insetRing"],
  ["--tw-ring-shadow", "$ringWidth"],
  ["--tw-shadow", "$boxShadow"],
];

const SHADOW_ALPHAS: ReadonlyArray<[string, string]> = [
  ["--tw-shadow-alpha", "$shadowAlpha"],
  ["--tw-inset-shadow-alpha", "$insetShadowAlpha"],
];

function isRing(layer: Layer): boolean {
  return (
    layer.color === "currentcolor" &&
    layer.spread > 0 &&
    layer.blur === 0 &&
    layer.x === 0 &&
    layer.y === 0
  );
}

function tailwindShadows(context: Context): Record<string, unknown> {
  const attrs: Record<string, unknown> = {};
  for (const [name, key] of TAILWIND_SHADOWS) {
    if (!context.isLocal(name)) continue;
    const all = layers(`var(${name})`, context);
    if (key === "$ringWidth") {
      const ring = all.find((layer) => isRing(layer));
      if (ring != null) attrs.$ringWidth = ring.spread;
    } else {
      attrs[key] = all.map((layer) => boxShadowOf(layer));
    }
  }
  for (const [name, key] of SHADOW_ALPHAS) {
    if (context.isLocal(name))
      attrs[key] = numberOf(resolved(`var(${name})`, context));
  }
  return attrs;
}

function boxShadow(value: string, context: Context, raw: string): Array<Patch> {
  if (TAILWIND_SHADOWS.some(([name]) => raw.includes(`var(${name})`)))
    return [{ attrs: tailwindShadows(context) }];
  const all = value.trim() === "none" ? [] : layers(value, context);
  const ring = all.find((layer) => !layer.inset && isRing(layer));
  const rest = all.filter((layer) => layer !== ring);
  const attrs: Record<string, unknown> = {
    $boxShadow: rest
      .filter((layer) => !layer.inset)
      .map((layer) => boxShadowOf(layer)),
    $insetShadow: rest
      .filter((layer) => layer.inset)
      .map((layer) => boxShadowOf(layer)),
    $insetRing: [],
  };
  if (ring != null) attrs.$ringWidth = ring.spread;
  return [{ attrs }];
}

function boxShadowOf(
  layer: Layer & { inset: boolean },
): Record<string, unknown> {
  const shadow: Record<string, unknown> = {};
  if (layer.color !== "currentcolor") shadow.color = toHex(layer.color);
  for (const key of ["x", "y", "blur", "spread"] as const)
    if (layer[key] !== 0) shadow[key] = layer[key];
  if (layer.inset) shadow.inset = true;
  return shadow;
}

function shadowOf(layer: Layer): {
  color?: string;
  radius: number;
  x: number;
  y: number;
} {
  return {
    color: layer.color === "currentcolor" ? undefined : toHex(layer.color),
    radius: layer.blur,
    x: layer.x,
    y: layer.y,
  };
}

function filters(value: string, context: Context): Array<Patch> {
  const text = resolved(value, context).trim();
  if (text === "none") return [{ attrs: {} }];
  const patches: Array<Patch> = [];
  for (const token of spread(text)) {
    const open = token.indexOf("(");
    const name = open === -1 ? token : token.slice(0, open);
    const argument = open === -1 ? "" : token.slice(open + 1, -1).trim();
    const attrs = filterOf(name, argument, context);
    if (attrs != null) patches.push({ attrs });
  }
  return patches.length > 0 ? patches : [{ attrs: {} }];
}

function filterOf(
  name: string,
  argument: string,
  context: Context,
): Attributes | null {
  switch (name) {
    case "blur": {
      return { blur: pixels(argument, context.fontSize) };
    }
    case "brightness": {
      return { brightness: numberOf(argument) - 1 };
    }
    case "grayscale": {
      return { grayscale: numberOf(argument) };
    }
    case "saturate": {
      return { saturation: numberOf(argument) };
    }
    case "contrast": {
      return { contrast: numberOf(argument) };
    }
    case "hue-rotate": {
      return { huerotation: degreesOf(argument) };
    }
    case "invert": {
      const amount = numberOf(argument);
      if (amount !== 0 && amount !== 1)
        throw new Unsupported(
          `filter: only invert(0) or invert(100%) has a native equivalent`,
        );
      return { colorinvert: amount === 1 };
    }
    case "drop-shadow": {
      const [layer] = layers(argument, context);
      return layer == null ? null : { shadow: shadowOf(layer) };
    }
    default: {
      throw new Unsupported(`filter: ${name}() has no native equivalent`);
    }
  }
}

function backdropFilters(value: string, context: Context): Array<Patch> {
  const text = resolved(value, context).trim();
  if (text === "" || text === "none") return [{ attrs: { $backdrop: null } }];
  const [token, ...rest] = spread(text);
  const blur = token == null ? null : /^blur\((.*)\)$/.exec(token);
  if (blur?.[1] == null || rest.length > 0)
    throw new Unsupported(
      `backdrop-filter: only blur() has a native equivalent, a material background`,
    );
  const radius = fixedPixels(blur[1], context.fontSize);
  return [{ attrs: { $backdrop: radius === 0 ? null : materialOf(radius) } }];
}

function materialOf(radius: number): string {
  if (radius <= 4) return "ultraThinMaterial";
  if (radius <= 8) return "thinMaterial";
  if (radius <= 16) return "regularMaterial";
  if (radius <= 24) return "thickMaterial";
  return "ultraThickMaterial";
}

function scale(raw: string): Array<Patch> {
  const [x = "1", y] = spread(raw);
  const horizontal = numberOf(x);
  if (y == null || numberOf(y) === horizontal)
    return [{ attrs: { scale: horizontal } }];
  return [{ attrs: { scale: { x: horizontal, y: numberOf(y) } } }];
}

const EASINGS: Readonly<Record<string, Attributes>> = {
  linear: { type: "linear" },
  ease: { type: "timingCurve", curve: [0.25, 0.1, 0.25, 1] },
  "ease-in": { type: "easeIn" },
  "ease-out": { type: "easeOut" },
  "ease-in-out": { type: "easeInOut" },
};

function easing(raw: string): Attributes {
  const named = EASINGS[raw.trim()];
  if (named != null) return named;
  const curve = /^cubic-bezier\(([^)]*)\)$/.exec(raw.trim())?.[1];
  const points = curve?.split(",").map((point) => Number(point.trim())) ?? [];
  if (points.length !== 4 || points.some((point) => !Number.isFinite(point)))
    throw new Unsupported(`transition-timing-function: ${raw} isn't supported`);
  return { type: "timingCurve", curve: points };
}

function milliseconds(raw: string): number {
  const match = /^([\d.]+)(ms|s)$/.exec(raw);
  if (match?.[1] == null)
    throw new Unsupported(`transition-duration: ${raw} isn't supported`);
  return Number(match[1]) * (match[2] === "s" ? 1000 : 1);
}

function gradient(raw: string, context: Context): Array<Patch> | null {
  if (!raw.includes("--tw-gradient-stops")) return null;
  const position = context.lookup("--tw-gradient-position") ?? "to bottom";
  const sides = spread(position).filter((word) =>
    ["top", "bottom", "left", "right"].includes(word),
  );
  const vertical = sides.find((side) => side === "top" || side === "bottom");
  const horizontal = sides.find((side) => side === "left" || side === "right");
  if (!position.trim().startsWith("to ") || sides.length === 0)
    throw new Unsupported(`gradient direction "${position}" isn't supported`);
  const startVertical =
    vertical === "bottom" ? "top" : vertical === "top" ? "bottom" : undefined;
  const startHorizontal =
    horizontal === "right"
      ? "leading"
      : horizontal === "left"
        ? "trailing"
        : undefined;
  const endHorizontal =
    horizontal === "right"
      ? "trailing"
      : horizontal === "left"
        ? "leading"
        : undefined;
  return [
    {
      attrs: {
        $direction: {
          start: point(startVertical, startHorizontal),
          end: point(vertical, endHorizontal),
        },
      },
    },
  ];
}

function point(
  vertical: string | undefined,
  horizontal: string | undefined,
): string {
  if (vertical != null && horizontal != null)
    return `${vertical}${horizontal[0]?.toUpperCase()}${horizontal.slice(1)}`;
  return vertical ?? horizontal ?? "center";
}

function fontFamily(raw: string, context: Context): Patch {
  const [first = "", ...rest] = splitTopLevel(resolved(raw, context), /,/).map(
    (family) => family.trim().replaceAll(/^["']|["']$/g, ""),
  );
  const postScript = context.fonts.get(first);
  if (postScript != null) return { attrs: { fontname: postScript } };
  const design = DESIGNS[first];
  if (design != null) return { attrs: { design } };
  throw new Unsupported(
    `font-family: ${rest.length === 0 ? first : raw} has no PostScript name in the fonts option`,
  );
}
