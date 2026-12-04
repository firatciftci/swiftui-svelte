import type { Interpolation, Point, TimeUnit } from "./scale.ts";
import {
  curve,
  invertLinear,
  niceDomain,
  polygon,
  roundedRect,
  scaleLinear,
  ticks,
  timeTicks,
} from "./scale.ts";
import { strings } from "./strings.ts";

export type ChartEntry = {
  readonly kind: string;
  readonly attributes: Readonly<Record<string, unknown>>;
  anchor: Element | null;
};

export type ChartRegistry = {
  add: (entry: ChartEntry) => void;
  remove: (entry: ChartEntry) => void;
};

export const chartKey = Symbol("sveltenative-chart");

type Category = { kind: "category"; value: string };
type Quantity = { kind: "number" | "date"; value: number };
export type PlotValue = Category | Quantity;
type Kind = PlotValue["kind"];

type Stacking = "standard" | "normalized" | "center" | "unstacked";
type ChartSymbol =
  | "circle"
  | "square"
  | "triangle"
  | "diamond"
  | "pentagon"
  | "plus"
  | "cross"
  | "asterisk";
type Shape = "bar" | "line" | "point" | "area";

type Position =
  | { type: "plotted"; shape: Shape; x: PlotValue; y: PlotValue }
  | { type: "vertical"; x: PlotValue }
  | { type: "horizontal"; y: PlotValue }
  | { type: "sector"; angle: number };

type Mark = {
  kind: string;
  position: Position;
  series: string | null;
  color: string | null;
  opacity: number;
  label: string | null;
  stacking: Stacking;
  radius: number;
  interpolation: Interpolation;
  symbol: ChartSymbol | null;
  lineWidth: number | null;
  size: number | null;
  innerRadius: number | null;
  outerRadius: number | null;
  angularInset: number;
};

export type Environment = {
  isUtc: boolean;
  locale: string | undefined;
  color: (value: unknown) => string | null;
};

export type ChartOptions = Readonly<
  Partial<
    Record<
      | "legend"
      | "xaxis"
      | "yaxis"
      | "xlabel"
      | "ylabel"
      | "xdomain"
      | "ydomain"
      | "colors",
      unknown
    >
  >
>;

type Path = {
  d: string;
  mark: string;
  fill: string | null;
  stroke: string | null;
  width: number;
  opacity: number;
};

type Label = {
  x: number;
  y: number;
  text: string;
  anchor: "start" | "middle" | "end";
  role: "tick" | "title" | "annotation" | "sector";
  rotated: boolean;
  baseline: "middle" | "auto";
};

type Scale =
  | {
      kind: "category";
      values: Array<string>;
      range: readonly [number, number];
    }
  | {
      kind: "number" | "date";
      domain: readonly [number, number];
      range: readonly [number, number];
    };

type Pie = {
  center: Point;
  total: number;
  marks: Array<{ series: string | null; angle: number }>;
};

export type Layout = {
  width: number;
  height: number;
  grid: Array<string>;
  paths: Array<Path>;
  labels: Array<Label>;
  legend: Array<{ name: string; color: string }>;
  legendPosition: "top" | "bottom" | "leading" | "trailing";
  summary: string;
  table: { headers: Array<string>; rows: Array<Array<string>> };
  problems: Array<string>;
  x: Scale | null;
  pie: Pie | null;
};

const markKinds: ReadonlyMap<string, Shape | "rule" | "sector"> = new Map([
  ["barmark", "bar"],
  ["linemark", "line"],
  ["pointmark", "point"],
  ["areamark", "area"],
  ["rulemark", "rule"],
  ["sectormark", "sector"],
]);

const stackings: ReadonlyArray<Stacking> = [
  "standard",
  "normalized",
  "center",
  "unstacked",
];
const interpolations: ReadonlyArray<Interpolation> = [
  "linear",
  "catmullRom",
  "cardinal",
  "monotone",
  "stepStart",
  "stepCenter",
  "stepEnd",
];
const symbols: ReadonlyArray<ChartSymbol> = [
  "circle",
  "square",
  "triangle",
  "diamond",
  "pentagon",
  "plus",
  "cross",
  "asterisk",
];
const legendPositions = ["top", "bottom", "leading", "trailing"] as const;

const palette = [
  "blue",
  "green",
  "orange",
  "purple",
  "red",
  "cyan",
  "yellow",
  "brown",
  "pink",
  "indigo",
];

const isoTime =
  /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d+)?(?:Z|[+-]\d{2}:\d{2})$/;
const isoDay = /^(\d{4})-(\d{2})-(\d{2})$/;
const maxPixels = 1_000_000;

function dateOf(text: string, isUtc: boolean): number | null {
  if (isoTime.test(text)) {
    const time = Date.parse(text);
    return Number.isFinite(time) ? time : null;
  }
  const match = isoDay.exec(text);
  if (match == null) return null;
  const [year, month, date] = [
    Number(match[1]),
    Number(match[2]) - 1,
    Number(match[3]),
  ];
  const time = isUtc
    ? Date.UTC(year, month, date)
    : new Date(year, month, date).getTime();
  const check = new Date(time);
  const isReal = isUtc
    ? check.getUTCMonth() === month && check.getUTCDate() === date
    : check.getMonth() === month && check.getDate() === date;
  return isReal ? time : null;
}

export function plotValue(value: unknown, isUtc: boolean): PlotValue | null {
  if (typeof value === "number")
    return Number.isFinite(value) ? { kind: "number", value } : null;
  if (value instanceof Date) {
    const time = value.getTime();
    return Number.isFinite(time) ? { kind: "date", value: time } : null;
  }
  if (typeof value !== "string") return null;
  const time = dateOf(value, isUtc);
  return time == null
    ? { kind: "category", value }
    : { kind: "date", value: time };
}

class Skip extends Error {}

class Reader {
  readonly kind: string;
  readonly attributes: Readonly<Record<string, unknown>>;

  constructor(kind: string, attributes: Readonly<Record<string, unknown>>) {
    this.kind = kind;
    this.attributes = attributes;
  }

  #skip(name: string, expected: string): never {
    throw new Skip(
      `<${this.kind}>'s ${name} should be ${expected}, so the chart skips the mark.`,
    );
  }

  #present(name: string): unknown {
    const value = this.attributes[name];
    return typeof value === "number" && !Number.isFinite(value)
      ? undefined
      : value;
  }

  number(name: string): number | null {
    const value = this.#present(name);
    if (value == null) return null;
    return typeof value === "number" ? value : this.#skip(name, "a number");
  }

  text(name: string): string | null {
    const value = this.#present(name);
    if (value == null) return null;
    return typeof value === "string" ? value : this.#skip(name, "a string");
  }

  choice<T extends string>(name: string, choices: ReadonlyArray<T>): T | null {
    const value = this.#present(name);
    if (value == null) return null;
    const found = choices.find((choice) => choice === value);
    return found ?? this.#skip(name, `one of ${choices.join(", ")}`);
  }
}

function positionOf(
  shape: Shape | "rule" | "sector",
  reader: Reader,
  isUtc: boolean,
): Position {
  const { kind, attributes } = reader;
  const values = { x: attributes.x, y: attributes.y };
  const plotted = {
    x: plotValue(values.x, isUtc),
    y: plotValue(values.y, isUtc),
  };
  for (const axis of ["x", "y"] as const) {
    if (values[axis] != null && plotted[axis] == null)
      throw new Skip(
        `<${kind}>'s ${axis} should be a number, a string, or a date, so the chart skips the mark.`,
      );
  }
  if (shape === "sector") {
    const angle = reader.number("angle");
    if (angle != null && angle >= 0) return { type: "sector", angle };
    throw new Skip(
      "<sectormark> needs an angle of zero or more, so the chart skips it.",
    );
  }
  if (shape === "rule") {
    if (plotted.x != null) return { type: "vertical", x: plotted.x };
    if (plotted.y != null) return { type: "horizontal", y: plotted.y };
    throw new Skip(
      "<rulemark> needs an x for a vertical line or a y for a horizontal one, so the chart skips it.",
    );
  }
  if (plotted.x == null || plotted.y == null)
    throw new Skip(`<${kind}> needs both x and y, so the chart skips it.`);
  return { type: "plotted", shape, x: plotted.x, y: plotted.y };
}

function clamp(value: number, low: number, high: number): number {
  return Math.min(high, Math.max(low, value));
}

function markOf(
  entry: ChartEntry,
  shape: Shape | "rule" | "sector",
  environment: Environment,
): Mark {
  const reader = new Reader(entry.kind, entry.attributes);
  const position = positionOf(shape, reader, environment.isUtc);
  const radius = reader.number("radius");
  const lineWidth = reader.number("linewidth");
  const size = reader.number("size");
  const inner = reader.number("innerradius");
  const outer = reader.number("outerradius");
  return {
    kind: entry.kind,
    position,
    series: reader.text("series"),
    color: environment.color(entry.attributes.color),
    opacity: clamp(reader.number("opacity") ?? 1, 0, 1),
    label: reader.text("label"),
    stacking: reader.choice("stacking", stackings) ?? "standard",
    radius: clamp(radius ?? 0, 0, 1000),
    interpolation: reader.choice("interpolation", interpolations) ?? "linear",
    symbol: reader.choice("symbol", symbols),
    lineWidth: lineWidth == null ? null : clamp(lineWidth, 0, 100),
    size: size == null ? null : clamp(size, 0, 1000),
    innerRadius: inner == null ? null : clamp(inner, 0, 1),
    outerRadius: outer == null ? null : clamp(outer, 0, 1),
    angularInset: clamp(reader.number("angularinset") ?? 0, 0, 1000),
  };
}

function xOf(mark: Mark): PlotValue | null {
  const { position } = mark;
  return position.type === "plotted" || position.type === "vertical"
    ? position.x
    : null;
}

function yOf(mark: Mark): PlotValue | null {
  const { position } = mark;
  return position.type === "plotted" || position.type === "horizontal"
    ? position.y
    : null;
}

type Reading = {
  marks: Array<Mark>;
  series: Array<string>;
  problems: Array<string>;
  kinds: { x: Kind | null; y: Kind | null };
};

function mismatch(
  mark: Mark,
  reading: Reading,
  isPie: boolean | null,
): string | null {
  const isSector = mark.position.type === "sector";
  if (isPie != null && isPie !== isSector)
    return isSector
      ? "<sectormark> draws a pie, so it can't share a <chart> with marks on x and y axes. The chart skips it."
      : `<${mark.kind}> needs x and y axes, but this <chart> draws a pie of <sectormark>s. The chart skips the mark.`;
  for (const [axis, value] of [
    ["x", xOf(mark)],
    ["y", yOf(mark)],
  ] as const) {
    const expected = reading.kinds[axis];
    if (value != null && expected != null && expected !== value.kind)
      return `<${mark.kind}>'s ${axis} is a ${value.kind}, but the chart's ${axis} axis already shows ${expected} values, and one axis can't mix them. The chart skips the mark.`;
  }
  return null;
}

function readMarks(
  entries: ReadonlyArray<ChartEntry>,
  environment: Environment,
): Reading {
  const reading: Reading = {
    marks: [],
    series: [],
    problems: [],
    kinds: { x: null, y: null },
  };
  let isPie: boolean | null = null;
  for (const entry of entries) {
    const shape = markKinds.get(entry.kind);
    if (shape == null) continue;
    let mark: Mark;
    try {
      mark = markOf(entry, shape, environment);
    } catch (error) {
      if (!(error instanceof Skip)) throw error;
      reading.problems.push(error.message);
      continue;
    }
    const problem = mismatch(mark, reading, isPie);
    if (problem != null) {
      reading.problems.push(problem);
      continue;
    }
    isPie = mark.position.type === "sector";
    reading.kinds.x = xOf(mark)?.kind ?? reading.kinds.x;
    reading.kinds.y = yOf(mark)?.kind ?? reading.kinds.y;
    if (mark.series != null && !reading.series.includes(mark.series))
      reading.series.push(mark.series);
    reading.marks.push(mark);
  }
  return reading;
}

function domainOf(value: unknown): readonly [number, number] | null {
  if (!Array.isArray(value) || value.length !== 2) return null;
  const items: ReadonlyArray<unknown> = value;
  const [low, high] = items;
  return typeof low === "number" &&
    typeof high === "number" &&
    Number.isFinite(low) &&
    Number.isFinite(high) &&
    low < high
    ? [low, high]
    : null;
}

function seriesColors(
  series: ReadonlyArray<string>,
  colors: unknown,
  environment: Environment,
): Map<string, string> {
  const given =
    typeof colors === "object" && colors != null && !Array.isArray(colors)
      ? (colors as Readonly<Record<string, unknown>>)
      : {};
  return new Map(
    series.map((name, index) => [
      name,
      (Object.hasOwn(given, name) ? environment.color(given[name]) : null) ??
        environment.color(palette[index % palette.length]) ??
        "currentColor",
    ]),
  );
}

function paintOf(
  mark: Mark,
  colors: ReadonlyMap<string, string>,
  environment: Environment,
): string {
  return (
    (mark.series == null ? null : colors.get(mark.series)) ??
    mark.color ??
    environment.color("blue") ??
    "currentColor"
  );
}

type Formatters = {
  number: (value: number) => string;
  tick: (unit: TimeUnit, time: number) => string;
  value: (plotted: PlotValue) => string;
  list: (items: ReadonlyArray<string>) => string;
  percent: (share: number) => string;
};

function formatters(environment: Environment): Formatters {
  const { locale, isUtc } = environment;
  const timeZone = isUtc ? "UTC" : undefined;
  const plain = new Intl.NumberFormat(locale, { maximumFractionDigits: 3 });
  const scientific = new Intl.NumberFormat(locale, {
    notation: "scientific",
    maximumFractionDigits: 3,
  });
  const number = (value: number): string =>
    Math.abs(value) >= 1e15 || (value !== 0 && Math.abs(value) < 1e-6)
      ? scientific.format(value)
      : plain.format(value);
  const tickFormats: Readonly<Record<TimeUnit, Intl.DateTimeFormatOptions>> = {
    millisecond: {
      minute: "2-digit",
      second: "2-digit",
      fractionalSecondDigits: 3,
    },
    second: { hour: "numeric", minute: "2-digit", second: "2-digit" },
    minute: { hour: "numeric", minute: "2-digit" },
    hour: { hour: "numeric" },
    day: { month: "short", day: "numeric" },
    week: { month: "short", day: "numeric" },
    month: { month: "short" },
    year: { year: "numeric" },
  };
  const tickFormatters = new Map<TimeUnit, Intl.DateTimeFormat>();
  const tick = (unit: TimeUnit, time: number): string => {
    const found =
      tickFormatters.get(unit) ??
      new Intl.DateTimeFormat(locale, { ...tickFormats[unit], timeZone });
    tickFormatters.set(unit, found);
    return found.format(time);
  };
  const day = new Intl.DateTimeFormat(locale, {
    dateStyle: "medium",
    timeZone,
  });
  const moment = new Intl.DateTimeFormat(locale, {
    dateStyle: "medium",
    timeStyle: "short",
    timeZone,
  });
  const date = (time: number): string => {
    const isMidnight = isUtc
      ? time % 86_400_000 === 0
      : new Date(time).getHours() === 0 && new Date(time).getMinutes() === 0;
    return (isMidnight ? day : moment).format(time);
  };
  const value = (plotted: PlotValue): string => {
    if (plotted.kind === "category") return plotted.value;
    return plotted.kind === "number"
      ? number(plotted.value)
      : date(plotted.value);
  };
  const percent = new Intl.NumberFormat(locale, {
    style: "percent",
    maximumFractionDigits: 1,
  });
  const list = (items: ReadonlyArray<string>): string =>
    new Intl.ListFormat(locale, { type: "conjunction" }).format(items);
  return {
    number,
    tick,
    value,
    list,
    percent: (share: number) => percent.format(share),
  };
}

function textWidth(text: string): number {
  return text.length * 6.5;
}

function round(value: number): number {
  return Math.round(clamp(value, -maxPixels, maxPixels) * 100) / 100;
}

function coordinate(value: number): string {
  return String(round(value));
}

function segment(from: Point, to: Point): string {
  return `M${coordinate(from[0])},${coordinate(from[1])}L${coordinate(to[0])},${coordinate(to[1])}`;
}

type Extent = { low: number; high: number };

type Stack = { base: string; orientation: "vertical" | "horizontal" };

function stackOf(mark: Mark): Stack | null {
  const { position } = mark;
  if (position.type !== "plotted") return null;
  if (position.shape !== "bar" && position.shape !== "area") return null;
  const { x, y } = position;
  if (y.kind === "number")
    return {
      base: `${position.shape}|v|${String(x.value)}`,
      orientation: "vertical",
    };
  if (x.kind === "number")
    return {
      base: `${position.shape}|h|${String(y.value)}`,
      orientation: "horizontal",
    };
  return null;
}

function valueOf(mark: Mark, orientation: Stack["orientation"]): number {
  const value = orientation === "vertical" ? yOf(mark) : xOf(mark);
  return value?.kind === "number" ? value.value : 0;
}

type Sums = { positive: number; negative: number };

function pile(value: number, sums: Sums): Extent {
  if (value >= 0) {
    const low = sums.positive;
    sums.positive += value;
    return { low, high: sums.positive };
  }
  const high = sums.negative;
  sums.negative += value;
  return { low: sums.negative, high };
}

function spread(extent: Extent, stacking: Stacking, total: Sums): Extent {
  if (stacking === "normalized") {
    const span = total.positive - total.negative;
    const scale = span > 0 && Number.isFinite(span) ? 1 / span : 0;
    return {
      low: (extent.low - total.negative) * scale,
      high: (extent.high - total.negative) * scale,
    };
  }
  if (stacking !== "center") return extent;
  const middle = total.positive / 2 + total.negative / 2;
  return { low: extent.low - middle, high: extent.high - middle };
}

function stackMarks(marks: ReadonlyArray<Mark>): Map<Mark, Extent> {
  const totals = new Map<string, Sums>();
  const running = new Map<string, Sums>();
  const stacked: Array<[Mark, Stack, number]> = [];
  const extents = new Map<Mark, Extent>();
  for (const mark of marks) {
    const stack = stackOf(mark);
    if (stack == null) continue;
    const value = valueOf(mark, stack.orientation);
    if (mark.stacking === "unstacked") {
      extents.set(mark, { low: Math.min(0, value), high: Math.max(0, value) });
      continue;
    }
    stacked.push([mark, stack, value]);
    const total = totals.get(stack.base) ?? { positive: 0, negative: 0 };
    totals.set(stack.base, total);
    pile(value, total);
  }
  for (const [mark, stack, value] of stacked) {
    const sums = running.get(stack.base) ?? { positive: 0, negative: 0 };
    running.set(stack.base, sums);
    const total = totals.get(stack.base) ?? sums;
    extents.set(mark, spread(pile(value, sums), mark.stacking, total));
  }
  return extents;
}

type Axis = {
  kind: Kind;
  categories: Array<string>;
  values: Array<number>;
  usesZero: boolean;
};

function collectAxes(
  marks: ReadonlyArray<Mark>,
  extents: ReadonlyMap<Mark, Extent>,
  kinds: Reading["kinds"],
): { x: Axis | null; y: Axis | null } {
  const axisFor = (kind: Kind | null): Axis | null =>
    kind == null
      ? null
      : { kind, categories: [], values: [], usesZero: kind === "number" };
  const axes = { x: axisFor(kinds.x), y: axisFor(kinds.y) };
  const add = (axis: Axis | null, value: PlotValue | null): void => {
    if (axis == null || value == null) return;
    if (value.kind === "category") {
      if (!axis.categories.includes(value.value))
        axis.categories.push(value.value);
    } else axis.values.push(value.value);
  };
  for (const mark of marks) {
    const extent = extents.get(mark);
    const stack = stackOf(mark);
    if (extent != null && stack != null) {
      const valueAxis = stack.orientation === "vertical" ? axes.y : axes.x;
      valueAxis?.values.push(extent.low, extent.high);
      add(
        stack.orientation === "vertical" ? axes.x : axes.y,
        stack.orientation === "vertical" ? xOf(mark) : yOf(mark),
      );
      continue;
    }
    add(axes.x, xOf(mark));
    add(axes.y, yOf(mark));
  }
  return axes;
}

function extentOf(
  values: ReadonlyArray<number>,
): readonly [number, number] | null {
  let low = Infinity;
  let high = -Infinity;
  for (const value of values) {
    if (!Number.isFinite(value)) continue;
    low = Math.min(low, value);
    high = Math.max(high, value);
  }
  return low <= high ? [low, high] : null;
}

const day = 86_400_000;

function quantitativeDomain(
  axis: Axis,
  given: readonly [number, number] | null,
  count: number,
): readonly [number, number] {
  if (given != null && axis.kind === "number") return given;
  const values = axis.usesZero ? [0, ...axis.values] : axis.values;
  const extent = extentOf(values) ?? [0, 1];
  if (axis.kind === "date")
    return extent[0] === extent[1]
      ? [extent[0] - day, extent[1] + day]
      : extent;
  const spread: readonly [number, number] =
    extent[0] === extent[1] ? [extent[0], extent[0] + 1] : extent;
  return niceDomain(spread, count);
}

function position(scale: Scale, value: PlotValue | null): number | null {
  if (value == null) return null;
  if (scale.kind === "category") {
    if (value.kind !== "category") return null;
    const index = scale.values.indexOf(value.value);
    if (index === -1) return null;
    const step = (scale.range[1] - scale.range[0]) / scale.values.length;
    return scale.range[0] + step * (index + 0.5);
  }
  if (value.kind === "category") return null;
  const result = scaleLinear(value.value, scale.domain, scale.range);
  return Number.isFinite(result) ? result : null;
}

function quantity(scale: Scale, value: number): number | null {
  return scale.kind === "category"
    ? null
    : position(scale, { kind: "number", value });
}

function bandWidth(
  scale: Scale,
  marks: ReadonlyArray<Mark>,
  axis: "x" | "y",
): number {
  const length = Math.abs(scale.range[1] - scale.range[0]);
  if (scale.kind === "category")
    return (length / Math.max(1, scale.values.length)) * 0.6;
  const positions = new Set<number>();
  for (const mark of marks) {
    const value = axis === "x" ? xOf(mark) : yOf(mark);
    const at = position(scale, value);
    if (
      at != null &&
      mark.position.type === "plotted" &&
      mark.position.shape === "bar"
    )
      positions.add(at);
  }
  const sorted = [...positions].toSorted((a, b) => a - b);
  let gap = length / 4;
  for (const [index, at] of sorted.entries()) {
    const previous = sorted[index - 1];
    if (previous != null) gap = Math.min(gap, at - previous);
  }
  return clamp(gap * 0.6, 1, 48);
}

function symbolPath(symbol: ChartSymbol, [x, y]: Point, size: number): string {
  const r = size / 2;
  const d = r * Math.SQRT1_2;
  const plus = `${segment([x - r, y], [x + r, y])}${segment([x, y - r], [x, y + r])}`;
  const cross = `${segment([x - d, y - d], [x + d, y + d])}${segment([x - d, y + d], [x + d, y - d])}`;
  const regular = (sides: number, rotation: number): string =>
    polygon(
      Array.from({ length: sides }, (_, index): Point => {
        const angle = rotation + (index * 2 * Math.PI) / sides;
        return [x + r * Math.cos(angle), y + r * Math.sin(angle)];
      }),
    );
  switch (symbol) {
    case "circle": {
      const arc = (dx: number): string =>
        `a${coordinate(r)},${coordinate(r)},0,1,0,${coordinate(dx)},0`;
      return `M${coordinate(x - r)},${coordinate(y)}${arc(size)}${arc(-size)}Z`;
    }
    case "square": {
      return roundedRect(x - r, y - r, size, size, 0);
    }
    case "triangle": {
      return regular(3, -Math.PI / 2);
    }
    case "diamond": {
      return regular(4, -Math.PI / 2);
    }
    case "pentagon": {
      return regular(5, -Math.PI / 2);
    }
    case "plus": {
      return plus;
    }
    case "cross": {
      return cross;
    }
    case "asterisk": {
      return `${plus}${cross}`;
    }
  }
}

const stroked = new Set<ChartSymbol>(["plus", "cross", "asterisk"]);

function symbolOf(mark: Mark, point: Point, size: number, paint: string): Path {
  const symbol = mark.symbol ?? "circle";
  const isStroked = stroked.has(symbol);
  return {
    d: symbolPath(symbol, point, size),
    mark: mark.kind,
    fill: isStroked ? null : paint,
    stroke: isStroked ? paint : null,
    width: isStroked ? 1.5 : 0,
    opacity: mark.opacity,
  };
}

function titleOf(marks: ReadonlyArray<Mark>): string {
  const shapes = new Set<string>();
  for (const mark of marks) {
    const { position: at } = mark;
    if (at.type === "plotted") shapes.add(at.shape);
    else if (at.type === "sector") shapes.add("sector");
  }
  if (shapes.size !== 1) return strings.chart;
  const [shape] = shapes;
  switch (shape) {
    case "bar": {
      return strings.barChart;
    }
    case "line": {
      return strings.lineChart;
    }
    case "area": {
      return strings.areaChart;
    }
    case "point": {
      return strings.scatterPlot;
    }
    case "sector": {
      return strings.pieChart;
    }
    default: {
      return strings.chart;
    }
  }
}

type Frame = { x: number; y: number; width: number; height: number };

function axisRange(scale: Scale, axis: Axis, format: Formatters): string {
  if (scale.kind === "category") {
    const first = scale.values[0] ?? "";
    const last = scale.values.at(-1) ?? "";
    return strings.range(first, last);
  }
  const [low, high] = scale.domain;
  const value = (number: number): string =>
    format.value({
      kind: axis.kind === "date" ? "date" : "number",
      value: number,
    });
  return strings.range(value(low), value(high));
}

function legendOf(
  series: ReadonlyArray<string>,
  colors: ReadonlyMap<string, string>,
  legend: unknown,
): Pick<Layout, "legend" | "legendPosition"> {
  const legendPosition =
    legendPositions.find((placement) => placement === legend) ?? "bottom";
  if (legend === "hidden" || series.length === 0)
    return { legend: [], legendPosition };
  return {
    legend: series.map((name) => ({
      name,
      color: colors.get(name) ?? "currentColor",
    })),
    legendPosition,
  };
}

function summaryOf(parts: ReadonlyArray<string | null>): string {
  return parts.filter((part) => part != null && part !== "").join(" ");
}

function layoutPie(
  reading: Reading,
  options: ChartOptions,
  size: { width: number; height: number },
  environment: Environment,
): Layout {
  const format = formatters(environment);
  const colors = seriesColors(reading.series, options.colors, environment);
  const pie: Pie = {
    center: [size.width / 2, size.height / 2],
    total: 0,
    marks: [],
  };
  for (const mark of reading.marks) {
    if (mark.position.type !== "sector") continue;
    pie.total += mark.position.angle;
    pie.marks.push({ series: mark.series, angle: mark.position.angle });
  }
  const drawn = { paths: new Array<Path>(), labels: new Array<Label>() };
  const radius = Math.max(0, Math.min(size.width, size.height) / 2 - 2);
  const isWhole = pie.total > 0 && Number.isFinite(pie.total);
  const rows: Array<Array<string>> = [];
  let start = 0;
  for (const mark of reading.marks) {
    if (mark.position.type !== "sector") continue;
    const { angle } = mark.position;
    const share = isWhole ? angle / pie.total : 0;
    rows.push([mark.series ?? "", format.number(angle), format.percent(share)]);
    const from = start * 2 * Math.PI;
    start += share;
    if (share > 0)
      drawSector(
        mark,
        { from, to: start * 2 * Math.PI, radius, center: pie.center },
        paintOf(mark, colors, environment),
        drawn,
      );
  }
  const names = reading.marks
    .map((mark) => mark.series ?? "")
    .filter((name) => name !== "");
  return {
    width: size.width,
    height: size.height,
    grid: [],
    ...drawn,
    ...legendOf(reading.series, colors, options.legend),
    summary: summaryOf([
      strings.title(titleOf(reading.marks)),
      names.length === 0
        ? null
        : strings.sectorSummary(names.length, format.list(names)),
    ]),
    table: { headers: [strings.series, strings.value, strings.share], rows },
    problems: reading.problems,
    x: null,
    pie,
  };
}

function drawSector(
  mark: Mark,
  slice: { from: number; to: number; radius: number; center: Point },
  paint: string,
  drawn: { paths: Array<Path>; labels: Array<Label> },
): void {
  const { from, to, radius, center } = slice;
  const outer = radius * (mark.outerRadius ?? 1);
  const inner = radius * (mark.innerRadius ?? 0);
  const d = sectorPath(
    center,
    from,
    to,
    inner,
    outer,
    mark.angularInset,
    mark.radius,
  );
  if (d != null)
    drawn.paths.push({
      d,
      mark: mark.kind,
      fill: paint,
      stroke: mark.radius > 0 ? paint : null,
      width: mark.radius * 2,
      opacity: mark.opacity,
    });
  if (mark.label == null) return;
  const distance = inner > 0 ? (inner + outer) / 2 : outer * 0.6;
  const [x, y] = arcPoint(center, distance, (from + to) / 2);
  drawn.labels.push(
    labelAt(x, y, mark.label, "sector", { baseline: "middle" }),
  );
}

function arcPoint(center: Point, radius: number, angle: number): Point {
  return [
    center[0] + radius * Math.sin(angle),
    center[1] - radius * Math.cos(angle),
  ];
}

function sectorPath(
  center: Point,
  from: number,
  to: number,
  innerRadius: number,
  outerRadius: number,
  inset: number,
  corner: number,
): string | null {
  const gap = inset + corner;
  const outer = outerRadius - corner;
  const inner = innerRadius > 0 ? innerRadius + corner : 0;
  if (outer <= inner || outer <= 0) return null;
  const span = to - from;
  const outerOffset = gap > 0 ? Math.asin(Math.min(1, gap / outer)) : 0;
  if (span <= 2 * outerOffset) return null;
  const point = (radius: number, angle: number): string => {
    const [x, y] = arcPoint(center, radius, angle);
    return `${coordinate(x)},${coordinate(y)}`;
  };
  const arc = (
    radius: number,
    end: number,
    sweep: 0 | 1,
    isLarge: boolean,
  ): string =>
    `A${coordinate(radius)},${coordinate(radius)},0,${isLarge ? "1" : "0"},${String(sweep)},${point(radius, end)}`;
  if (gap === 0 && span >= 2 * Math.PI - 1e-9) {
    const ring = (radius: number, sweep: 0 | 1): string =>
      `M${point(radius, 0)}${arc(radius, Math.PI, sweep, false)}${arc(radius, 2 * Math.PI, sweep, false)}`;
    return inner > 0
      ? `${ring(outer, 1)}Z${ring(inner, 0)}Z`
      : `${ring(outer, 1)}Z`;
  }
  const outerFrom = from + outerOffset;
  const outerTo = to - outerOffset;
  const parts = [
    `M${point(outer, outerFrom)}`,
    arc(outer, outerTo, 1, outerTo - outerFrom > Math.PI),
  ];
  const innerOffset = inner > 0 ? Math.asin(Math.min(1, gap / inner)) : 0;
  if (inner > 0 && span > 2 * innerOffset) {
    const innerFrom = from + innerOffset;
    const innerTo = to - innerOffset;
    parts.push(
      `L${point(inner, innerTo)}`,
      arc(inner, innerFrom, 0, innerTo - innerFrom > Math.PI),
    );
  } else {
    const half = span / 2;
    const reach = gap > 0 && half < Math.PI / 2 ? gap / Math.sin(half) : 0;
    parts.push(`L${point(Math.min(reach, outer), from + half)}`);
  }
  return `${parts.join("")}Z`;
}

function categoryLabels(
  scale: Extract<Scale, { kind: "category" }>,
  isVertical: boolean,
): Array<number> {
  const length = Math.abs(scale.range[1] - scale.range[0]);
  const step = length / Math.max(1, scale.values.length);
  const widest = Math.max(
    0,
    ...scale.values.map((value) => (isVertical ? 14 : textWidth(value))),
  );
  const stride = Math.max(1, Math.ceil((widest + 6) / Math.max(1, step)));
  return scale.values
    .map((_, index) => index)
    .filter((index) => index % stride === 0);
}

export function layoutChart(
  entries: ReadonlyArray<ChartEntry>,
  options: ChartOptions,
  size: { width: number; height: number },
  environment: Environment,
): Layout {
  const reading = readMarks(entries, environment);
  for (const name of ["xdomain", "ydomain"] as const) {
    if (options[name] != null && domainOf(options[name]) == null)
      reading.problems.push(
        `<chart>'s ${name} should be [lowest, highest], so the axis keeps its automatic range.`,
      );
  }
  if (reading.marks.some((mark) => mark.position.type === "sector"))
    return layoutPie(reading, options, size, environment);
  return layoutAxes(reading, options, size, environment);
}

type Scales = { x: Scale | null; y: Scale | null };
type Titles = { x: string | null; y: string | null };
type AxisDrawing = { scale: Scale | null; ticks: Array<Tick> };

function layoutAxes(
  reading: Reading,
  options: ChartOptions,
  size: { width: number; height: number },
  environment: Environment,
): Layout {
  const format = formatters(environment);
  const { marks } = reading;
  const colors = seriesColors(reading.series, options.colors, environment);
  const extents = stackMarks(marks);
  const axes = collectAxes(marks, extents, reading.kinds);
  const titles: Titles = {
    x: typeof options.xlabel === "string" ? options.xlabel : null,
    y: typeof options.ylabel === "string" ? options.ylabel : null,
  };
  const shown = {
    x: options.xaxis !== false && axes.x != null,
    y: options.yaxis !== false && axes.y != null,
  };
  const top = marks.some((mark) => mark.label != null) ? 18 : 8;
  const bottom = (shown.x ? 22 : 4) + (titles.x == null ? 0 : 18);
  const plotHeight = Math.max(1, size.height - top - bottom);
  const yCount = Math.max(2, Math.round(plotHeight / 32));
  const y = axisOf(axes.y, options.ydomain, yCount, [top + plotHeight, top], {
    isVertical: true,
    isUtc: environment.isUtc,
    format,
  });
  const yLabels = y.ticks.map((tick) => textWidth(tick.text));
  const right =
    (shown.y ? Math.max(0, ...yLabels) + 8 : 4) + (titles.y == null ? 0 : 18);
  const left = shown.x && axes.x?.kind !== "category" ? 14 : 4;
  const plotWidth = Math.max(1, size.width - left - right);
  const frame: Frame = {
    x: left,
    y: top,
    width: plotWidth,
    height: plotHeight,
  };
  const xCount = Math.max(2, Math.round(plotWidth / 80));
  const x = axisOf(axes.x, options.xdomain, xCount, [left, left + plotWidth], {
    isVertical: false,
    isUtc: environment.isUtc,
    format,
  });
  const { grid, labels } = axisLines(frame, { x, y }, shown);
  labels.push(...titleLabels(titles, frame, size));
  const scales = { x: x.scale, y: y.scale };
  const paths = drawMarks(marks, {
    extents,
    scales,
    frame,
    labels,
    paint: (mark) => paintOf(mark, colors, environment),
  });
  return {
    width: size.width,
    height: size.height,
    grid,
    paths,
    labels,
    ...legendOf(reading.series, colors, options.legend),
    ...describeAxes(reading, { scales, axes, titles }, format),
    problems: reading.problems,
    x: scales.x,
    pie: null,
  };
}

function labelAt(
  x: number,
  y: number,
  text: string,
  role: Label["role"],
  options: Partial<Pick<Label, "anchor" | "baseline" | "rotated">> = {},
): Label {
  return {
    x: round(x),
    y: round(y),
    text,
    role,
    anchor: options.anchor ?? "middle",
    baseline: options.baseline ?? "auto",
    rotated: options.rotated ?? false,
  };
}

function axisOf(
  axis: Axis | null,
  given: unknown,
  count: number,
  range: readonly [number, number],
  options: { isVertical: boolean; isUtc: boolean; format: Formatters },
): AxisDrawing {
  if (axis == null) return { scale: null, ticks: [] };
  const isFlipped = options.isVertical && axis.kind === "category";
  const scale: Scale =
    axis.kind === "category"
      ? {
          kind: "category",
          values: axis.categories,
          range: isFlipped ? [range[1], range[0]] : range,
        }
      : {
          kind: axis.kind,
          domain: quantitativeDomain(axis, domainOf(given), count),
          range,
        };
  return { scale, ticks: ticksFor(scale, axis, count, options) };
}

function axisLines(
  frame: Frame,
  axes: { x: AxisDrawing; y: AxisDrawing },
  shown: { x: boolean; y: boolean },
): { grid: Array<string>; labels: Array<Label> } {
  const grid: Array<string> = [];
  const labels: Array<Label> = [];
  const right = frame.x + frame.width;
  const bottom = frame.y + frame.height;
  const { x, y } = axes;
  const yTicks = shown.y ? y.ticks : [];
  const xTicks = shown.x ? x.ticks : [];
  for (const tick of yTicks) {
    if (y.scale?.kind !== "category")
      grid.push(segment([frame.x, tick.at], [right, tick.at]));
    labels.push(
      labelAt(right + 6, tick.at, tick.text, "tick", {
        anchor: "start",
        baseline: "middle",
      }),
    );
  }
  for (const tick of xTicks) {
    if (x.scale?.kind !== "category")
      grid.push(segment([tick.at, frame.y], [tick.at, bottom]));
    labels.push(
      labelAt(tick.at, bottom + 14, tick.text, "tick", {
        anchor: x.scale?.kind === "date" ? "start" : "middle",
      }),
    );
  }
  return { grid, labels };
}

function titleLabels(
  titles: Titles,
  frame: Frame,
  size: { width: number; height: number },
): Array<Label> {
  const labels: Array<Label> = [];
  if (titles.x != null)
    labels.push(
      labelAt(frame.x + frame.width / 2, size.height - 4, titles.x, "title"),
    );
  if (titles.y != null)
    labels.push(
      labelAt(size.width - 6, frame.y + frame.height / 2, titles.y, "title", {
        rotated: true,
      }),
    );
  return labels;
}

function describeAxes(
  reading: Reading,
  chart: {
    scales: Scales;
    axes: { x: Axis | null; y: Axis | null };
    titles: Titles;
  },
  format: Formatters,
): Pick<Layout, "summary" | "table"> {
  const { marks, series } = reading;
  const { scales, axes, titles } = chart;
  const hasSeries = series.length > 0;
  const hasLabels = marks.some((mark) => mark.label != null);
  const axisText = (which: "x" | "y"): string | null => {
    const scale = scales[which];
    const axis = axes[which];
    return scale == null || axis == null
      ? null
      : strings.axis(which, titles[which], axisRange(scale, axis, format));
  };
  return {
    summary:
      marks.length === 0
        ? strings.empty
        : summaryOf([
            strings.title(titleOf(marks)),
            hasSeries
              ? strings.seriesSummary(series.length, format.list(series))
              : null,
            axisText("x"),
            axisText("y"),
          ]),
    table: {
      headers: [
        ...(hasSeries ? [strings.series] : []),
        titles.x ?? strings.x,
        titles.y ?? strings.y,
        ...(hasLabels ? [strings.label] : []),
      ],
      rows: marks.map((mark) => [
        ...(hasSeries ? [mark.series ?? ""] : []),
        ...[xOf(mark), yOf(mark)].map((value) =>
          value == null ? "" : format.value(value),
        ),
        ...(hasLabels ? [mark.label ?? ""] : []),
      ]),
    },
  };
}

type Tick = { at: number; text: string };

function smallestGap(values: ReadonlyArray<number>): number {
  const sorted = [...new Set(values)].toSorted((a, b) => a - b);
  let gap = 0;
  for (const [index, value] of sorted.entries()) {
    const previous = sorted[index - 1];
    if (previous != null)
      gap = gap === 0 ? value - previous : Math.min(gap, value - previous);
  }
  return gap;
}

function ticksFor(
  scale: Scale,
  axis: Axis,
  count: number,
  options: { isVertical: boolean; isUtc: boolean; format: Formatters },
): Array<Tick> {
  const found: Array<Tick> = [];
  const add = (at: number | null, text: string): void => {
    if (at != null) found.push({ at, text });
  };
  if (scale.kind === "category") {
    for (const index of categoryLabels(scale, options.isVertical)) {
      const value = scale.values[index];
      if (value != null)
        add(position(scale, { kind: "category", value }), value);
    }
    return found;
  }
  const [low, high] = scale.domain;
  if (scale.kind === "date") {
    const dates = timeTicks(
      low,
      high,
      count,
      options.isUtc,
      smallestGap(axis.values),
    );
    for (const time of dates.ticks)
      add(quantity(scale, time), options.format.tick(dates.unit, time));
    return found;
  }
  for (const value of ticks(low, high, count))
    add(quantity(scale, value), options.format.number(value));
  return found;
}

type Drawing = {
  extents: ReadonlyMap<Mark, Extent>;
  scales: Scales;
  frame: Frame;
  labels: Array<Label>;
  paint: (mark: Mark) => string;
};

function annotate(drawing: Drawing, mark: Mark, at: Point): void {
  if (mark.label != null)
    drawing.labels.push(
      labelAt(at[0], at[1] - 5, mark.label, "annotation", { anchor: "start" }),
    );
}

function pointOf(scales: Scales, mark: Mark): Point | null {
  const x = scales.x == null ? null : position(scales.x, xOf(mark));
  const y = scales.y == null ? null : position(scales.y, yOf(mark));
  return x == null || y == null ? null : [x, y];
}

function ruleOf(drawing: Drawing, mark: Mark): Path | null {
  const { frame, scales } = drawing;
  const x = xOf(mark);
  const scale = x == null ? scales.y : scales.x;
  const place = scale == null ? null : position(scale, x ?? yOf(mark));
  if (place == null) return null;
  const from: Point = x == null ? [frame.x, place] : [place, frame.y];
  const to: Point =
    x == null
      ? [frame.x + frame.width, place]
      : [place, frame.y + frame.height];
  annotate(drawing, mark, from);
  return {
    d: segment(from, to),
    mark: mark.kind,
    fill: null,
    stroke: drawing.paint(mark),
    width: mark.lineWidth ?? 1,
    opacity: mark.opacity,
  };
}

function pointMarkOf(drawing: Drawing, mark: Mark): Path | null {
  const point = pointOf(drawing.scales, mark);
  if (point == null) return null;
  const size = mark.size ?? 8;
  annotate(drawing, mark, [point[0], point[1] - size / 2]);
  return symbolOf(mark, point, size, drawing.paint(mark));
}

function barOf(
  drawing: Drawing,
  mark: Mark,
  widths: { x: number; y: number },
): Path | null {
  const rect = barRect(mark, drawing.extents.get(mark), drawing.scales, widths);
  if (rect == null) return null;
  annotate(drawing, mark, [rect.x, rect.y]);
  return {
    d: roundedRect(
      round(rect.x),
      round(rect.y),
      round(rect.width),
      round(rect.height),
      mark.radius,
    ),
    mark: mark.kind,
    fill: drawing.paint(mark),
    stroke: null,
    width: 0,
    opacity: mark.opacity,
  };
}

function areaOf(drawing: Drawing, group: ReadonlyArray<Mark>): Path | null {
  const [first] = group;
  if (first == null) return null;
  const upper: Array<Point> = [];
  const lower: Array<Point> = [];
  for (const mark of group) {
    const span = areaSpan(mark, drawing.extents.get(mark), drawing.scales);
    if (span == null) continue;
    upper.push(span[0]);
    lower.push(span[1]);
  }
  if (upper.length === 0) return null;
  for (const mark of group) {
    const point = pointOf(drawing.scales, mark);
    if (point != null) annotate(drawing, mark, point);
  }
  const top = curve(upper, first.interpolation);
  const bottom = curve(lower.toReversed(), first.interpolation).replace(
    /^M/,
    "L",
  );
  return {
    d: `${top}${bottom}Z`,
    mark: first.kind,
    fill: drawing.paint(first),
    stroke: null,
    width: 0,
    opacity: first.opacity,
  };
}

function lineOf(drawing: Drawing, group: ReadonlyArray<Mark>): Array<Path> {
  const [first] = group;
  if (first == null) return [];
  const placed: Array<[Mark, Point]> = [];
  for (const mark of group) {
    const point = pointOf(drawing.scales, mark);
    if (point == null) continue;
    placed.push([mark, point]);
    annotate(drawing, mark, point);
  }
  const paths: Array<Path> = [
    {
      d: curve(
        placed.map(([, point]) => point),
        first.interpolation,
      ),
      mark: first.kind,
      fill: null,
      stroke: drawing.paint(first),
      width: first.lineWidth ?? 2,
      opacity: first.opacity,
    },
  ];
  for (const [mark, point] of placed)
    if (mark.symbol != null)
      paths.push(symbolOf(mark, point, 7, drawing.paint(mark)));
  return paths;
}

function drawMarks(marks: ReadonlyArray<Mark>, drawing: Drawing): Array<Path> {
  const { x, y } = drawing.scales;
  const widths = {
    x: x == null ? 0 : bandWidth(x, marks, "x"),
    y: y == null ? 0 : bandWidth(y, marks, "y"),
  };
  const groups = {
    line: new Map<string, Array<Mark>>(),
    area: new Map<string, Array<Mark>>(),
  };
  const paths: Array<Path | null> = [];
  for (const mark of marks) {
    const { position: at } = mark;
    if (at.type !== "plotted") paths.push(ruleOf(drawing, mark));
    else if (at.shape === "line" || at.shape === "area") {
      const group = groups[at.shape];
      const key = mark.series ?? "";
      group.set(key, [...(group.get(key) ?? []), mark]);
    } else
      paths.push(
        at.shape === "point"
          ? pointMarkOf(drawing, mark)
          : barOf(drawing, mark, widths),
      );
  }
  const fills: Array<Path | null> = Array.from(groups.area.values(), (group) =>
    areaOf(drawing, group),
  );
  for (const group of groups.line.values())
    paths.push(...lineOf(drawing, group));
  return [...fills, ...paths].filter((path) => path != null);
}

function barRect(
  mark: Mark,
  extent: Extent | undefined,
  scales: { x: Scale | null; y: Scale | null },
  widths: { x: number; y: number },
): Frame | null {
  const { x: xScale, y: yScale } = scales;
  if (xScale == null || yScale == null) return null;
  const stack = stackOf(mark);
  const cell = (
    scale: Scale,
    value: PlotValue | null,
    width: number,
  ): readonly [number, number] | null => {
    const at = position(scale, value);
    return at == null ? null : ([at - width / 2, at + width / 2] as const);
  };
  const spanOf = (scale: Scale): readonly [number, number] | null => {
    if (extent == null) return null;
    const low = quantity(scale, extent.low);
    const high = quantity(scale, extent.high);
    return low == null || high == null
      ? null
      : ([Math.min(low, high), Math.max(low, high)] as const);
  };
  const xs =
    stack?.orientation === "horizontal"
      ? spanOf(xScale)
      : cell(
          xScale,
          xOf(mark),
          stack == null && xScale.kind === "category"
            ? Math.abs(xScale.range[1] - xScale.range[0]) /
                Math.max(1, xScale.values.length)
            : widths.x,
        );
  const ys =
    stack?.orientation === "vertical"
      ? spanOf(yScale)
      : cell(
          yScale,
          yOf(mark),
          stack == null && yScale.kind === "category"
            ? Math.abs(yScale.range[1] - yScale.range[0]) /
                Math.max(1, yScale.values.length)
            : widths.y,
        );
  if (xs == null || ys == null) return null;
  return { x: xs[0], y: ys[0], width: xs[1] - xs[0], height: ys[1] - ys[0] };
}

function areaSpan(
  mark: Mark,
  extent: Extent | undefined,
  scales: { x: Scale | null; y: Scale | null },
): readonly [Point, Point] | null {
  const { x: xScale, y: yScale } = scales;
  const stack = stackOf(mark);
  if (xScale == null || yScale == null || stack == null || extent == null)
    return null;
  if (stack.orientation === "vertical") {
    const x = position(xScale, xOf(mark));
    const low = quantity(yScale, extent.low);
    const high = quantity(yScale, extent.high);
    return x == null || low == null || high == null
      ? null
      : [
          [x, high],
          [x, low],
        ];
  }
  const y = position(yScale, yOf(mark));
  const low = quantity(xScale, extent.low);
  const high = quantity(xScale, extent.high);
  return y == null || low == null || high == null
    ? null
    : [
        [high, y],
        [low, y],
      ];
}

export function xSelection(layout: Layout, at: number): string | number | null {
  const scale = layout.x;
  if (scale == null) return null;
  if (scale.kind === "category") {
    let nearest: string | null = null;
    let best = Infinity;
    for (const value of scale.values) {
      const place = position(scale, { kind: "category", value });
      if (place == null) continue;
      const gap = Math.abs(place - at);
      if (gap >= best) continue;
      best = gap;
      nearest = value;
    }
    return nearest;
  }
  const value = invertLinear(at, scale.domain, scale.range);
  if (!Number.isFinite(value)) return null;
  return scale.kind === "date" ? new Date(value).toISOString() : value;
}

export function sectorSelection(layout: Layout, at: Point): string | null {
  const { pie } = layout;
  if (pie == null || pie.total <= 0) return null;
  const turn = Math.atan2(at[0] - pie.center[0], pie.center[1] - at[1]);
  const angle = ((((turn / (2 * Math.PI)) % 1) + 1) % 1) * pie.total;
  let end = 0;
  for (const mark of pie.marks) {
    end += mark.angle;
    if (angle <= end) return mark.series;
  }
  return null;
}
