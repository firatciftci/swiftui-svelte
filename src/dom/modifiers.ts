type Values = Readonly<Record<string, unknown>>;
type Declarations = Array<[string, string]>;
type Edges = {
  top: unknown;
  leading: unknown;
  bottom: unknown;
  trailing: unknown;
};

const appleColors: Readonly<Record<string, readonly [string, string]>> = {
  red: ["#ff3b30", "#ff453a"],
  orange: ["#ff9500", "#ff9f0a"],
  yellow: ["#ffcc00", "#ffd60a"],
  green: ["#34c759", "#30d158"],
  mint: ["#00c7be", "#63e6e2"],
  teal: ["#30b0c7", "#40c8e0"],
  cyan: ["#32ade6", "#64d2ff"],
  blue: ["#007aff", "#0a84ff"],
  indigo: ["#5856d6", "#5e5ce6"],
  purple: ["#af52de", "#bf5af2"],
  pink: ["#ff2d55", "#ff375f"],
  brown: ["#a2845e", "#ac8e68"],
  gray: ["#8e8e93", "#8e8e93"],
};

const systemColors: Readonly<Record<string, readonly [string, string]>> = {
  systemBackground: ["#ffffff", "#000000"],
  secondarySystemBackground: ["#f2f2f7", "#1c1c1e"],
  tertiarySystemBackground: ["#ffffff", "#2c2c2e"],
  systemGroupedBackground: ["#f2f2f7", "#000000"],
  secondarySystemGroupedBackground: ["#ffffff", "#1c1c1e"],
  tertiarySystemGroupedBackground: ["#f2f2f7", "#2c2c2e"],
  label: ["#000000", "#ffffff"],
  secondaryLabel: ["rgb(60 60 67 / 0.6)", "rgb(235 235 245 / 0.6)"],
  tertiaryLabel: ["rgb(60 60 67 / 0.3)", "rgb(235 235 245 / 0.3)"],
  quaternaryLabel: ["rgb(60 60 67 / 0.18)", "rgb(235 235 245 / 0.16)"],
  placeholderText: ["rgb(60 60 67 / 0.3)", "rgb(235 235 245 / 0.3)"],
  separator: ["rgb(60 60 67 / 0.29)", "rgb(84 84 88 / 0.65)"],
  opaqueSeparator: ["#c6c6c8", "#38383a"],
  link: ["#007aff", "#0984ff"],
  systemFill: ["rgb(120 120 128 / 0.2)", "rgb(120 120 128 / 0.36)"],
  secondarySystemFill: ["rgb(120 120 128 / 0.16)", "rgb(120 120 128 / 0.32)"],
  tertiarySystemFill: ["rgb(118 118 128 / 0.12)", "rgb(118 118 128 / 0.24)"],
  quaternarySystemFill: ["rgb(116 116 128 / 0.08)", "rgb(118 118 128 / 0.18)"],
  systemGray: ["#8e8e93", "#8e8e93"],
  systemGray2: ["#aeaeb2", "#636366"],
  systemGray3: ["#c7c7cc", "#48484a"],
  systemGray4: ["#d1d1d6", "#3a3a3c"],
  systemGray5: ["#e5e5ea", "#2c2c2e"],
  systemGray6: ["#f2f2f7", "#1c1c1e"],
};

const namedColors: Readonly<Record<string, string>> = {
  primary: "var(--sn-label)",
  secondary: "var(--sn-secondary-label)",
  accent: "var(--sn-tint)",
  white: "#ffffff",
  black: "#000000",
  clear: "transparent",
  transparent: "transparent",
};

const hierarchical: Readonly<Record<string, string>> = {
  tertiary: "tertiaryLabel",
  quaternary: "quaternaryLabel",
  quinary: "quaternarySystemFill",
};

const materials: Readonly<Record<string, number>> = {
  ultraThinMaterial: 0.35,
  thinMaterial: 0.55,
  regularMaterial: 0.72,
  thickMaterial: 0.85,
  ultraThickMaterial: 0.93,
};

const textStyles: Readonly<
  Record<string, readonly [size: number, lineHeight: number, weight: number]>
> = {
  largeTitle: [34, 41, 400],
  title: [28, 34, 400],
  title2: [22, 28, 400],
  title3: [20, 25, 400],
  headline: [17, 22, 600],
  body: [17, 22, 400],
  callout: [16, 21, 400],
  subheadline: [15, 20, 400],
  footnote: [13, 18, 400],
  caption: [12, 16, 400],
  caption2: [11, 13, 400],
};

const weights: Readonly<Record<string, number>> = {
  ultraLight: 100,
  thin: 200,
  light: 300,
  regular: 400,
  medium: 500,
  semibold: 600,
  bold: 700,
  heavy: 800,
  black: 900,
};

const designs: Readonly<Record<string, string>> = {
  default: "system-ui, -apple-system, sans-serif",
  rounded: "ui-rounded, system-ui, sans-serif",
  serif: "ui-serif, Georgia, serif",
  monospaced: "ui-monospace, Menlo, monospace",
};

const unitPoints: Readonly<Record<string, readonly [number, number]>> = {
  center: [0.5, 0.5],
  top: [0.5, 0],
  bottom: [0.5, 1],
  leading: [0, 0.5],
  trailing: [1, 0.5],
  topLeading: [0, 0],
  topTrailing: [1, 0],
  bottomLeading: [0, 1],
  bottomTrailing: [1, 1],
};

const blendModes = new Set([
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

const textCases = new Set(["uppercase", "lowercase", "capitalize", "none"]);
const touchActions = new Set(["none", "pan-x", "pan-y"]);

const nativelyDisabled = new Set([
  "button",
  "fieldset",
  "input",
  "optgroup",
  "option",
  "select",
  "textarea",
]);

export const styled: ReadonlySet<string> = new Set([
  "anchorname",
  "aspectratio",
  "background",
  "blendmode",
  "blur",
  "border",
  "boxshadow",
  "boxsizing",
  "clipped",
  "clipshape",
  "color",
  "colorinvert",
  "colorscheme",
  "compositinggroup",
  "contrast",
  "design",
  "disabled",
  "font",
  "grayscale",
  "grow",
  "height",
  "hidden",
  "hittestable",
  "huerotation",
  "italic",
  "linebox",
  "margin",
  "mask",
  "maxheight",
  "maxwidth",
  "minheight",
  "minwidth",
  "offset",
  "opacity",
  "padding",
  "positionanchor",
  "radius",
  "removed",
  "ring",
  "rotation",
  "rotationanchor",
  "saturation",
  "scale",
  "scaleanchor",
  "shadow",
  "shrink",
  "size",
  "textcase",
  "tint",
  "touchaction",
  "weight",
  "width",
  "zindex",
]);

const attributes: Readonly<Record<string, string>> = {
  disabled: "aria-disabled",
  focusable: "tabindex",
};

export const passedThrough: ReadonlySet<string> = new Set([
  "aria-checked",
  "aria-description",
  "aria-hidden",
  "aria-label",
  "aria-level",
  "aria-modal",
  "aria-pressed",
  "aria-selected",
  "aria-valuemax",
  "aria-valuemin",
  "aria-valuenow",
  "aria-valuetext",
  "class",
  "dir",
  "draggable",
  "id",
  "lang",
  "onblur",
  "onclick",
  "ondragenter",
  "ondragleave",
  "ondragover",
  "ondragstart",
  "ondrop",
  "onfocus",
  "onkeydown",
  "onpointercancel",
  "onpointerdown",
  "onpointerenter",
  "onpointerleave",
  "onpointermove",
  "onpointerup",
  "onsubmit",
  "role",
  "slot",
  "style",
  "testid",
]);

export const mapped: ReadonlySet<string> = new Set([
  ...styled,
  ...Object.keys(attributes),
]);

export function isLowered(element: string, key: string): boolean {
  return (
    mapped.has(key) && !(key === "disabled" && nativelyDisabled.has(element))
  );
}

export function attributeOf(key: string): string | null {
  return attributes[key] ?? null;
}

function attribute(key: string, value: unknown): string | undefined {
  if (value == null) return undefined;
  if (key === "focusable") return isTrue(value) ? "0" : "-1";
  return isTrue(value) ? "true" : undefined;
}

function isTrue(value: unknown): boolean {
  if (typeof value === "boolean") return value;
  if (typeof value === "number") return value !== 0;
  if (typeof value === "string") return value !== "false";
  return value != null;
}

function numberOf(value: unknown): number | null {
  if (typeof value === "number") return Number.isFinite(value) ? value : null;
  if (typeof value !== "string" || value.trim() === "") return null;
  const parsed = Number(value.trim());
  return Number.isFinite(parsed) ? parsed : null;
}

function isRecord(value: unknown): value is Readonly<Record<string, unknown>> {
  return typeof value === "object" && value != null && !Array.isArray(value);
}

function px(value: number): string {
  return `${String(Math.round(value * 1000) / 1000)}px`;
}

function percent(value: number): string {
  return `${String(Math.round(value * 100_000) / 1000)}%`;
}

function edgesOf(value: unknown): Edges | null {
  if (isRecord(value)) {
    return {
      top: value.top ?? value.vertical,
      leading: value.leading ?? value.horizontal,
      bottom: value.bottom ?? value.vertical,
      trailing: value.trailing ?? value.horizontal,
    };
  }
  if (value == null || Array.isArray(value)) return null;
  return { top: value, leading: value, bottom: value, trailing: value };
}

const sides = [
  ["top", "top"],
  ["leading", "inline-start"],
  ["bottom", "bottom"],
  ["trailing", "inline-end"],
] as const;

function paddingOf(value: unknown): number {
  if (typeof value === "string")
    return numberOf(value) ?? (isTrue(value) ? 16 : 0);
  if (value === true) return 16;
  return numberOf(value) ?? 0;
}

function padding(value: unknown): Declarations {
  const edges = edgesOf(value);
  if (edges == null) return [];
  const result: Declarations = [];
  for (const [edge, side] of sides) {
    const length = paddingOf(edges[edge]);
    if (length >= 0) result.push([`padding-${side}`, px(length)]);
  }
  return result;
}

function margin(value: unknown): Declarations {
  const edges = edgesOf(value);
  if (edges == null) return [];
  const result: Declarations = [];
  for (const [edge, side] of sides) {
    const length = edges[edge];
    result.push([
      `margin-${side}`,
      length === "auto" ? "auto" : px(numberOf(length) ?? 0),
    ]);
  }
  return result;
}

function isSafe(text: string): boolean {
  return !/[;{}"'<>\\]/.test(text);
}

function splitArguments(body: string): Array<string> {
  const parts: Array<string> = [];
  let depth = 0;
  let start = 0;
  for (const [index, character] of [...body].entries()) {
    if (character === "(") depth += 1;
    else if (character === ")") depth -= 1;
    else if (character === "," && depth === 0) {
      parts.push(body.slice(start, index));
      start = index + 1;
    }
  }
  parts.push(body.slice(start));
  return parts;
}

function lightDark([light, dark]: readonly [string, string]): string {
  return `light-dark(${light}, ${dark})`;
}

function colorOf(value: unknown): string | null {
  if (typeof value !== "string") return null;
  const text = value.trim();
  if (text === "" || !isSafe(text)) return null;
  const lowercased = text.toLowerCase();
  const named = namedColors[lowercased];
  if (named != null) return named;
  const apple = appleColors[lowercased];
  if (apple != null) return lightDark(apple);
  if (text.startsWith("#"))
    return /^#(?:[\da-f]{3,4}|[\da-f]{6}|[\da-f]{8})$/i.test(text)
      ? text
      : null;
  const system = systemColors[text];
  if (system != null) return lightDark(system);
  if (text.endsWith(")") && lowercased.startsWith("light-dark(")) {
    const parts = splitArguments(text.slice(11, -1)).map((part) =>
      colorOf(part),
    );
    const [light, dark] = parts;
    return light == null || dark == null || parts.length !== 2
      ? null
      : `light-dark(${light}, ${dark})`;
  }
  if (/^[a-z]+$/.test(lowercased)) return lowercased;
  return /^(?:rgba?|hsla?|hwb|lab|lch|oklab|oklch|color)\([^()]*\)$/.test(
    lowercased,
  )
    ? text
    : null;
}

function styleOf(value: unknown): string | null {
  if (typeof value === "string") {
    const level = hierarchical[value];
    if (level != null) return lightDark(systemColors[level] ?? ["", ""]);
    return colorOf(value);
  }
  return isRecord(value) ? gradientOf(value) : null;
}

function stopsOf(
  value: unknown,
  place: (location: number) => string,
): string | null {
  if (!Array.isArray(value) || value.length === 0) return null;
  const stops: Array<string> = [];
  for (const [index, item] of value.entries()) {
    const fallback = value.length === 1 ? 0 : index / (value.length - 1);
    const color = colorOf(isRecord(item) ? item.color : item);
    if (color == null) return null;
    const location = isRecord(item)
      ? (numberOf(item.location) ?? fallback)
      : fallback;
    stops.push(`${color} ${place(location)}`);
  }
  return stops.join(", ");
}

function pointOf(value: unknown): readonly [number, number] | null {
  return typeof value === "string" ? (unitPoints[value] ?? null) : null;
}

function linearOf(options: Readonly<Record<string, unknown>>): string | null {
  const start = pointOf(options.start ?? "top");
  const end = pointOf(options.end ?? "bottom");
  if (start == null || end == null) return null;
  const [sx, sy] = start;
  const [ex, ey] = end;
  if (sx === ex && sy !== ey) {
    const stops = stopsOf(options.linear, (l) => percent(sy + l * (ey - sy)));
    return stops == null ? null : `linear-gradient(to bottom, ${stops})`;
  }
  if (sy === ey && sx !== ex) {
    const stops = stopsOf(options.linear, (l) => percent(sx + l * (ex - sx)));
    return stops == null ? null : `linear-gradient(to right, ${stops})`;
  }
  if (Math.abs(ex - sx) !== 1 || Math.abs(ey - sy) !== 1) return null;
  const direction = `to ${ey > sy ? "bottom" : "top"} ${ex > sx ? "right" : "left"}`;
  const stops = stopsOf(options.linear, percent);
  return stops == null ? null : `linear-gradient(${direction}, ${stops})`;
}

function gradientOf(options: Readonly<Record<string, unknown>>): string | null {
  if (options.linear != null) return linearOf(options);
  const center = pointOf(options.center ?? "center");
  if (center == null) return null;
  const at = `at ${percent(center[0])} ${percent(center[1])}`;
  if (options.radial != null) {
    const from = numberOf(options.startRadius) ?? 0;
    const to = numberOf(options.endRadius) ?? 100;
    const stops = stopsOf(options.radial, (l) => px(from + l * (to - from)));
    return stops == null
      ? null
      : `radial-gradient(circle ${px(to)} ${at}, ${stops})`;
  }
  if (options.angular != null) {
    const from = numberOf(options.startAngle) ?? 0;
    const to = numberOf(options.endAngle) ?? 360;
    const stops = stopsOf(
      options.angular,
      (l) => `${String(Math.round(l * (to - from) * 1000) / 1000)}deg`,
    );
    return stops == null
      ? null
      : `conic-gradient(from ${String(from + 90)}deg ${at}, ${stops})`;
  }
  return null;
}

function background(value: unknown): Declarations {
  if (typeof value === "string") {
    const alpha = materials[value];
    const backdrop: [string, string] = [
      "backdrop-filter",
      "blur(20px) saturate(180%)",
    ];
    if (alpha != null)
      return [
        [
          "background",
          `light-dark(rgb(255 255 255 / ${String(alpha)}), rgb(30 30 30 / ${String(alpha)}))`,
        ],
        backdrop,
      ];
    if (value === "bar") return [["background", "var(--sn-bar)"], backdrop];
  }
  const style = styleOf(value);
  return style == null ? [] : [["background", style]];
}

function frameLength(
  value: unknown,
  property: string,
  bound: "min" | "max" | null,
): Declarations {
  if (value === "infinity") {
    const axis = property === "width" ? "inline-size" : "block-size";
    const filled: Declarations = [
      [axis, "-webkit-fill-available"],
      [axis, "stretch"],
    ];
    return bound === "max" ? [[`max-${property}`, "none"], ...filled] : filled;
  }
  const length = numberOf(value);
  if (length == null) return [];
  return [
    [
      bound == null ? property : `${bound}-${property}`,
      px(Math.max(length, 0)),
    ],
  ];
}

function font(values: Values): Declarations {
  const result: Declarations = [];
  const size = numberOf(values.size);
  const style =
    typeof values.font === "string" ? textStyles[values.font] : undefined;
  if (size != null) result.push(["font-size", px(size)]);
  else if (style != null)
    result.push(
      ["font-size", px(style[0])],
      ["line-height", px(style[1])],
      ["font-weight", String(style[2])],
    );
  const design =
    typeof values.design === "string" ? designs[values.design] : undefined;
  if (design != null) result.push(["font-family", design]);
  const weight =
    typeof values.weight === "string" ? weights[values.weight] : undefined;
  if (weight != null) result.push(["font-weight", String(weight)]);
  if (values.italic != null)
    result.push(["font-style", isTrue(values.italic) ? "italic" : "normal"]);
  return result;
}

function border(value: unknown): Declarations {
  if (typeof value === "string") {
    const color = colorOf(value);
    return color == null ? [] : [["border", `1px solid ${color}`]];
  }
  if (!isRecord(value)) return [];
  const color = styleOf(value.color) ?? "var(--sn-separator)";
  const result: Declarations = [
    ["border-style", "solid"],
    ["border-color", color],
  ];
  if (isRecord(value.width)) {
    for (const [edge, side] of sides)
      result.push([
        `border-${side}-width`,
        px(Math.max(numberOf(value.width[edge]) ?? 0, 0)),
      ]);
  } else {
    result.push(["border-width", px(Math.max(numberOf(value.width) ?? 1, 0))]);
  }
  return result;
}

function ring(value: unknown): Declarations {
  if (!isRecord(value)) return [];
  const width = numberOf(value.width);
  if (width == null || width <= 0) return [];
  const color = styleOf(value.color) ?? "currentColor";
  return [
    ["outline", `${px(width)} solid ${color}`],
    ["outline-offset", "0px"],
  ];
}

function shadow(value: unknown): string | null {
  const fallback = "rgb(0 0 0 / 0.33)";
  const radius = numberOf(value);
  if (radius != null)
    return `drop-shadow(0px 0px ${px(Math.max(radius, 0))} ${fallback})`;
  if (!isRecord(value)) return null;
  const color = colorOf(value.color) ?? fallback;
  const blur = Math.max(numberOf(value.radius) ?? 4, 0);
  return `drop-shadow(${px(numberOf(value.x) ?? 0)} ${px(numberOf(value.y) ?? 0)} ${px(blur)} ${color})`;
}

function boxShadow(value: unknown): string | null {
  const layers = Array.isArray(value) ? value : [value];
  const result: Array<string> = [];
  for (const layer of layers) {
    if (!isRecord(layer)) continue;
    const color = layer.color == null ? null : colorOf(layer.color);
    const parts = [
      isTrue(layer.inset ?? false) ? "inset" : "",
      px(numberOf(layer.x) ?? 0),
      px(numberOf(layer.y) ?? 0),
      px(Math.max(numberOf(layer.blur) ?? 0, 0)),
      px(numberOf(layer.spread) ?? 0),
      color ?? "",
    ];
    result.push(parts.filter((part) => part !== "").join(" "));
  }
  return result.length === 0 ? null : result.join(", ");
}

function maskStopsOf(items: unknown): string | null {
  if (!Array.isArray(items) || items.length === 0) return null;
  const parts: Array<string> = [];
  for (const [index, stop] of items.entries()) {
    const color = isRecord(stop) ? colorOf(stop.color) : null;
    if (color == null || !isRecord(stop)) return null;
    const location = numberOf(stop.location);
    const offset = numberOf(stop.offset);
    const fallback = items.length === 1 ? 0 : index / (items.length - 1);
    const at = offset == null ? percent(fallback) : px(offset);
    parts.push(`${color} ${location == null ? at : percent(location)}`);
  }
  return parts.join(", ");
}

function maskLayerOf(layer: Readonly<Record<string, unknown>>): string | null {
  if (layer.linear != null) {
    const list = maskStopsOf(layer.linear);
    return list == null
      ? null
      : `linear-gradient(${String(numberOf(layer.angle) ?? 180)}deg, ${list})`;
  }
  const list = maskStopsOf(layer.radial);
  if (list == null) return null;
  const shape = layer.shape === "circle" ? "circle" : "ellipse";
  const size =
    typeof layer.size === "string" &&
    /^(?:farthest|closest)-(?:corner|side)$/.test(layer.size)
      ? layer.size
      : "farthest-corner";
  const center: Array<unknown> = Array.isArray(layer.center)
    ? layer.center
    : [];
  const x = numberOf(center[0]) ?? 0.5;
  const y = numberOf(center[1]) ?? 0.5;
  return `radial-gradient(${shape} ${size} at ${percent(x)} ${percent(y)}, ${list})`;
}

function maskOf(value: unknown): string | null {
  if (!Array.isArray(value)) return null;
  const layers: Array<string> = [];
  for (const layer of value) {
    const css = isRecord(layer) ? maskLayerOf(layer) : null;
    if (css != null) layers.push(css);
  }
  return layers.length === 0 ? null : layers.join(", ");
}

function clipShape(value: unknown): Declarations {
  switch (value) {
    case "rectangle": {
      return [["contain", "paint"]];
    }
    case "circle": {
      return [["clip-path", "circle(closest-side)"]];
    }
    case "capsule": {
      return [
        ["border-radius", "9999px"],
        ["contain", "paint"],
      ];
    }
    case "ellipse": {
      return [
        ["border-radius", "50%"],
        ["contain", "paint"],
      ];
    }
  }
  const radius = numberOf(value);
  if (radius != null)
    return [
      ["border-radius", px(Math.max(radius, 0))],
      ["contain", "paint"],
    ];
  if (!isRecord(value) || value.d != null) return [];
  const corner = (name: string): string =>
    px(Math.max(numberOf(value[name]) ?? 0, 0));
  return [
    [
      "border-radius",
      `${corner("topLeading")} ${corner("topTrailing")} ${corner("bottomTrailing")} ${corner("bottomLeading")}`,
    ],
    ["contain", "paint"],
  ];
}

function around(anchor: unknown, inner: string): string {
  const [x, y] = pointOf(anchor ?? "center") ?? [0.5, 0.5];
  return `translate(${percent(x)}, ${percent(y)}) ${inner} translate(${percent(-x)}, ${percent(-y)})`;
}

function transforms(values: Values): Declarations {
  const list: Array<string> = [];
  const factor = values.scale;
  const scaleX = numberOf(isRecord(factor) ? factor.x : factor);
  const scaleY = numberOf(isRecord(factor) ? factor.y : factor);
  if (scaleX != null || scaleY != null)
    list.push(
      around(
        values.scaleanchor,
        `scale(${String(scaleX ?? 1)}, ${String(scaleY ?? 1)})`,
      ),
    );
  const degrees = numberOf(values.rotation);
  if (degrees != null)
    list.push(around(values.rotationanchor, `rotate(${String(degrees)}deg)`));
  const offset = values.offset;
  if (isRecord(offset) && (offset.x != null || offset.y != null))
    list.push(
      `translate(${px(numberOf(offset.x) ?? 0)}, ${px(numberOf(offset.y) ?? 0)})`,
    );
  if (list.length === 0) return [];
  return [
    ["transform-origin", "0 0"],
    ["transform", list.join(" ")],
  ];
}

function isSet(value: unknown): boolean {
  return value != null && isTrue(value);
}

function memberOf(value: unknown, allowed: ReadonlySet<string>): string | null {
  return typeof value === "string" && allowed.has(value) ? value : null;
}

function declared(property: string, value: string | null): Declarations {
  return value == null ? [] : [[property, value]];
}

function numeric(
  value: unknown,
  format: (number: number) => string,
): string | null {
  const number = numberOf(value);
  return number == null ? null : format(number);
}

function filters(values: Values): string | null {
  const grayscale =
    numberOf(values.grayscale) ?? (isSet(values.grayscale) ? 1 : null);
  const blur = numberOf(values.blur);
  const result = [
    values.shadow === false ? null : shadow(values.shadow),
    blur != null && blur > 0 ? `blur(${px(blur)})` : null,
    grayscale == null ? null : `grayscale(${String(grayscale)})`,
    numeric(values.saturation, (n) => `saturate(${String(n)})`),
    numeric(values.contrast, (n) => `contrast(${String(n)})`),
    numeric(values.huerotation, (n) => `hue-rotate(${String(n)}deg)`),
    isSet(values.colorinvert) ? "invert(1)" : null,
  ].filter((part) => part != null);
  return result.length === 0 ? null : result.join(" ");
}

function anchorName(value: unknown): string | null {
  if (typeof value !== "string" || !/^[\w-]+$/.test(value)) return null;
  return value.startsWith("--") ? value : `--${value}`;
}

const schemes = new Set(["light", "dark"]);
const boxSizings = new Set(["content-box", "border-box"]);

function layout(values: Values): Declarations {
  const scheme = memberOf(values.colorscheme, schemes);
  const ratio = numberOf(values.aspectratio);
  return [
    ...(scheme == null
      ? []
      : ([
          ["color-scheme", scheme],
          ["color", "var(--sn-label)"],
          ["accent-color", "var(--sn-tint)"],
        ] satisfies Declarations)),
    ...declared("box-sizing", memberOf(values.boxsizing, boxSizings)),
    ...frameLength(values.width, "width", null),
    ...frameLength(values.height, "height", null),
    ...frameLength(values.minwidth, "width", "min"),
    ...frameLength(values.maxwidth, "width", "max"),
    ...frameLength(values.minheight, "height", "min"),
    ...frameLength(values.maxheight, "height", "max"),
    ...declared(
      "aspect-ratio",
      ratio != null && ratio > 0 ? String(ratio) : null,
    ),
    ...declared(
      "line-height",
      numeric(values.linebox, (n) => px(Math.max(n, 0))),
    ),
    ...declared(
      "flex-grow",
      values.grow == null ? null : String(Number(isTrue(values.grow))),
    ),
    ...declared(
      "flex-shrink",
      values.shrink == null ? null : String(Number(isTrue(values.shrink))),
    ),
    ...padding(values.padding),
    ...margin(values.margin),
    ...border(values.border),
  ];
}

function typography(values: Values): Declarations {
  const tint = colorOf(values.tint);
  return [
    ...font(values),
    ...declared("color", values.color == null ? null : styleOf(values.color)),
    ...(tint == null
      ? []
      : ([
          ["accent-color", tint],
          ["--sn-tint", tint],
        ] satisfies Declarations)),
    ...declared("text-transform", memberOf(values.textcase, textCases)),
  ];
}

function appearance(values: Values): Declarations {
  const radius = numberOf(values.radius);
  const mask = maskOf(values.mask);
  return [
    ...background(values.background),
    ...(radius == null
      ? []
      : ([
          ["border-radius", px(Math.max(radius, 0))],
          ["contain", "paint"],
        ] satisfies Declarations)),
    ...clipShape(values.clipshape),
    ...declared("contain", isSet(values.clipped) ? "paint" : null),
    ...declared(
      "box-shadow",
      values.boxshadow === false ? null : boxShadow(values.boxshadow),
    ),
    ...(mask == null
      ? []
      : ([
          ["mask-image", mask],
          ["mask-composite", "intersect"],
        ] satisfies Declarations)),
    ...ring(values.ring),
    ...transforms(values),
    ...declared("filter", filters(values)),
    ...declared("opacity", numeric(values.opacity, String)),
    ...declared("mix-blend-mode", memberOf(values.blendmode, blendModes)),
    ...declared("isolation", isSet(values.compositinggroup) ? "isolate" : null),
  ];
}

function availability(values: Values): Declarations {
  const zIndex = numberOf(values.zindex);
  return [
    ...(zIndex == null
      ? []
      : ([
          ["position", "relative"],
          ["z-index", String(Math.trunc(zIndex))],
        ] satisfies Declarations)),
    ...declared("anchor-name", anchorName(values.anchorname)),
    ...declared("position-anchor", anchorName(values.positionanchor)),
    ...declared(
      "pointer-events",
      (values.hittestable != null && !isTrue(values.hittestable)) ||
        isSet(values.disabled)
        ? "none"
        : null,
    ),
    ...declared("touch-action", memberOf(values.touchaction, touchActions)),
    ...declared("visibility", isSet(values.hidden) ? "hidden" : null),
    ...declared("display", isSet(values.removed) ? "none" : null),
  ];
}

function declarationsOf(values: Values): Declarations {
  return [
    ...layout(values),
    ...typography(values),
    ...appearance(values),
    ...availability(values),
  ];
}

export function cssOf(values: Values): string {
  return declarationsOf(values)
    .map(([property, value]) => `${property}: ${value}`)
    .join("; ");
}

function style(base: unknown, values: Values): string | undefined {
  const css = cssOf(values);
  const own = typeof base === "string" ? base.trim() : "";
  if (css === "") return own === "" ? undefined : own;
  return own === "" ? css : `${own}; ${css}`;
}

export default { style, attribute };
