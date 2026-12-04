import type { Expression } from "./runtime.ts";

export type LayoutLength = Expression | string;
export type LayoutTrack = [LayoutLength, LayoutLength];
export type LayoutRepeat = {
  repeat: number | "auto-fill" | "auto-fit";
  tracks: Array<LayoutTrack>;
};
export type LayoutPlacement = number | `span ${number}` | "auto";
export type LayoutStyle = Record<string, unknown>;

type Encoded = Array<Expression>;

const KEYWORDS: Readonly<Record<string, Readonly<Record<string, number>>>> = {
  display: { block: 0, flex: 1, grid: 2, none: 3 },
  position: { static: 0, relative: 1, absolute: 2, sticky: 3 },
  "box-sizing": { "border-box": 0, "content-box": 1 },
  "overflow-x": { visible: 0, clip: 1, hidden: 2, scroll: 3 },
  "overflow-y": { visible: 0, clip: 1, hidden: 2, scroll: 3 },
  "flex-direction": {
    row: 0,
    column: 1,
    "row-reverse": 2,
    "column-reverse": 3,
  },
  "flex-wrap": { nowrap: 0, wrap: 1, "wrap-reverse": 2 },
  "grid-auto-flow": { row: 0, column: 1, "row dense": 2, "column dense": 3 },
};

const CONTENT: Readonly<Record<string, number>> = {
  normal: 0,
  start: 1,
  end: 2,
  "flex-start": 3,
  "flex-end": 4,
  center: 5,
  stretch: 6,
  "space-between": 7,
  "space-evenly": 8,
  "space-around": 9,
};

const ITEMS: Readonly<Record<string, number>> = {
  normal: 0,
  start: 1,
  end: 2,
  "flex-start": 3,
  "flex-end": 4,
  center: 5,
  baseline: 6,
  stretch: 7,
};

const SIZE_UNITS: Readonly<Record<string, number>> = {
  auto: 0,
  "min-content": 3,
  "max-content": 4,
  "fit-content": 5,
  stretch: 6,
};

const TRACK_UNITS: Readonly<Record<string, number>> = {
  auto: 0,
  "min-content": 3,
  "max-content": 4,
};

const EDGES = ["top", "start", "bottom", "end"];

const TAGS: ReadonlyArray<[string, number, Kind]> = [
  ["display", 1, "keyword"],
  ["position", 2, "keyword"],
  ["box-sizing", 3, "keyword"],
  ["overflow-x", 4, "keyword"],
  ["overflow-y", 5, "keyword"],
  ["flex-direction", 6, "keyword"],
  ["flex-wrap", 7, "keyword"],
  ["justify-content", 8, "content"],
  ["align-content", 9, "content"],
  ["align-items", 10, "items"],
  ["align-self", 11, "items"],
  ["justify-items", 12, "items"],
  ["justify-self", 13, "items"],
  ["flex-grow", 14, "number"],
  ["flex-shrink", 15, "number"],
  ["flex-basis", 16, "length"],
  ["order", 17, "number"],
  ["aspect-ratio", 18, "number"],
  ["width", 19, "length"],
  ["height", 20, "length"],
  ["min-width", 21, "length"],
  ["min-height", 22, "length"],
  ["max-width", 23, "length"],
  ["max-height", 24, "length"],
  ...EDGES.map((edge, index): [string, number, Kind] => [
    `margin-${edge}`,
    25 + index,
    "length",
  ]),
  ...EDGES.map((edge, index): [string, number, Kind] => [
    `padding-${edge}`,
    29 + index,
    "length",
  ]),
  ...EDGES.map((edge, index): [string, number, Kind] => [
    `border-${edge}`,
    33 + index,
    "length",
  ]),
  ...EDGES.map((edge, index): [string, number, Kind] => [
    `inset-${edge}`,
    37 + index,
    "length",
  ]),
  ["row-gap", 41, "length"],
  ["column-gap", 42, "length"],
  ["grid-template-rows", 43, "template"],
  ["grid-template-columns", 44, "template"],
  ["grid-auto-rows", 45, "tracks"],
  ["grid-auto-columns", 46, "tracks"],
  ["grid-auto-flow", 47, "keyword"],
  ["grid-row-start", 48, "placement"],
  ["grid-row-end", 49, "placement"],
  ["grid-column-start", 50, "placement"],
  ["grid-column-end", 51, "placement"],
];

type Kind =
  | "keyword"
  | "content"
  | "items"
  | "number"
  | "length"
  | "template"
  | "tracks"
  | "placement";

function isExpression(value: unknown): value is Expression {
  return (
    typeof value === "number" ||
    (typeof value === "object" && value != null && "op" in value)
  );
}

function length(
  value: unknown,
  units: Readonly<Record<string, number>>,
): Encoded {
  if (isExpression(value)) return [1, value];
  if (typeof value !== "string") return [0, 0];
  if (value.endsWith("%")) return [2, Number(value.slice(0, -1)) / 100];
  if (value.endsWith("fr")) return [5, Number(value.slice(0, -2))];
  const fit = /^fit-content\((.+)\)$/.exec(value);
  if (fit != null) {
    const limit = fit[1] ?? "0";
    return limit.endsWith("%")
      ? [7, Number(limit.slice(0, -1)) / 100]
      : [6, Number(limit)];
  }
  return [units[value] ?? 0, 0];
}

function track(value: unknown): Encoded {
  const pair: Array<unknown> = Array.isArray(value) ? value : [];
  const [min = "auto", max = "auto"] = pair;
  return [...length(min, TRACK_UNITS), ...length(max, TRACK_UNITS)];
}

function tracks(value: unknown): Encoded {
  const list = Array.isArray(value) ? value : [];
  return [list.length, ...list.flatMap((item) => track(item))];
}

function template(value: unknown): Encoded {
  const list: Array<unknown> = Array.isArray(value) ? value : [];
  const encoded: Encoded = [list.length];
  for (const item of list) {
    if (Array.isArray(item)) {
      encoded.push(0, ...track(item));
      continue;
    }
    const { repeat, tracks: repeated } = item as LayoutRepeat;
    const count =
      repeat === "auto-fill" ? -1 : repeat === "auto-fit" ? -2 : repeat;
    encoded.push(1, count, ...tracks(repeated));
  }
  return encoded;
}

function placement(value: unknown): Encoded {
  if (typeof value === "number") return [1, value];
  if (typeof value === "string" && value.startsWith("span "))
    return [2, Number(value.slice(5))];
  return [0, 0];
}

function encoded(kind: Kind, name: string, value: unknown): Encoded {
  switch (kind) {
    case "keyword": {
      return [KEYWORDS[name]?.[String(value)] ?? 0];
    }
    case "content": {
      return [CONTENT[String(value)] ?? 0];
    }
    case "items": {
      return [ITEMS[String(value)] ?? 0];
    }
    case "number": {
      return [isExpression(value) ? value : 0];
    }
    case "length": {
      return length(value, SIZE_UNITS);
    }
    case "template": {
      return template(value);
    }
    case "tracks": {
      return tracks(value);
    }
    case "placement": {
      return placement(value);
    }
  }
}

export const TAG_OF = new Map(
  TAGS.map(([name, tag, kind]) => [name, { tag, kind }]),
);

export function encodeLayout(style: LayoutStyle): Record<string, Encoded> {
  const segments: Record<string, Encoded> = {};
  for (const [name, value] of Object.entries(style)) {
    const entry = TAG_OF.get(name);
    if (entry != null)
      segments[name] = [entry.tag, ...encoded(entry.kind, name, value)];
  }
  return segments;
}
