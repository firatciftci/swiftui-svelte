export type Interpolation =
  | "linear"
  | "catmullRom"
  | "cardinal"
  | "monotone"
  | "stepStart"
  | "stepCenter"
  | "stepEnd";

export type Point = readonly [number, number];

export type TimeUnit =
  | "millisecond"
  | "second"
  | "minute"
  | "hour"
  | "day"
  | "week"
  | "month"
  | "year";

const second = 1000;
const minute = 60 * second;
const hour = 60 * minute;
const day = 24 * hour;

type Interval = {
  unit: Exclude<TimeUnit, "millisecond">;
  step: number;
  duration: number;
};

const intervals: ReadonlyArray<Interval> = [
  { unit: "second", step: 1, duration: second },
  { unit: "second", step: 5, duration: 5 * second },
  { unit: "second", step: 15, duration: 15 * second },
  { unit: "second", step: 30, duration: 30 * second },
  { unit: "minute", step: 1, duration: minute },
  { unit: "minute", step: 5, duration: 5 * minute },
  { unit: "minute", step: 15, duration: 15 * minute },
  { unit: "minute", step: 30, duration: 30 * minute },
  { unit: "hour", step: 1, duration: hour },
  { unit: "hour", step: 3, duration: 3 * hour },
  { unit: "hour", step: 6, duration: 6 * hour },
  { unit: "hour", step: 12, duration: 12 * hour },
  { unit: "day", step: 1, duration: day },
  { unit: "day", step: 2, duration: 2 * day },
  { unit: "week", step: 1, duration: 7 * day },
  { unit: "month", step: 1, duration: 30 * day },
  { unit: "month", step: 3, duration: 91 * day },
  { unit: "year", step: 1, duration: 365 * day },
];

const maxTicks = 1000;

function increment(start: number, stop: number, count: number): number {
  const raw = stop / count - start / count;
  if (!Number.isFinite(raw) || raw <= 0) return 0;
  const power = Math.floor(Math.log10(raw));
  const error = raw / 10 ** power;
  let factor = 1;
  if (error >= Math.sqrt(50)) factor = 10;
  else if (error >= Math.sqrt(10)) factor = 5;
  else if (error >= Math.sqrt(2)) factor = 2;
  if (power < 0) {
    const inverse = 10 ** -power / factor;
    return Number.isFinite(inverse) ? -inverse : 0;
  }
  return factor * 10 ** power;
}

export function tickStep(start: number, stop: number, count: number): number {
  const step = increment(start, stop, count);
  return step < 0 ? 1 / -step : step;
}

function snap(
  value: number,
  step: number,
  round: (n: number) => number,
): number {
  return step > 0 ? round(value / step) * step : round(value * -step) / -step;
}

function niceOnce(
  domain: readonly [number, number],
  count: number,
): readonly [number, number] {
  const step = increment(domain[0], domain[1], count);
  if (step === 0) return domain;
  const next = [
    snap(domain[0], step, Math.floor),
    snap(domain[1], step, Math.ceil),
  ] as const;
  return next.every((value) => Number.isFinite(value)) ? next : domain;
}

export function niceDomain(
  domain: readonly [number, number],
  count: number,
): readonly [number, number] {
  return niceOnce(niceOnce(domain, count), count);
}

export function ticks(
  start: number,
  stop: number,
  count: number,
): Array<number> {
  const step = increment(start, stop, count);
  if (step === 0) return [];
  const first = Math.ceil(step > 0 ? start / step : start * -step);
  const last = Math.floor(step > 0 ? stop / step : stop * -step);
  const length = last - first + 1;
  if (!Number.isFinite(length) || length <= 0 || length > maxTicks) return [];
  return Array.from({ length }, (_, index) =>
    step > 0 ? (first + index) * step : (first + index) / -step,
  );
}

export function scaleLinear(
  value: number,
  [start, stop]: readonly [number, number],
  [from, to]: readonly [number, number],
): number {
  const span = stop / 2 - start / 2;
  const fraction = span === 0 ? 0.5 : (value / 2 - start / 2) / span;
  return from + fraction * (to - from);
}

export function invertLinear(
  position: number,
  [start, stop]: readonly [number, number],
  [from, to]: readonly [number, number],
): number {
  const fraction = to === from ? 0 : (position - from) / (to - from);
  const clamped = Math.min(1, Math.max(0, fraction));
  return start + clamped * (stop / 2 - start / 2) * 2;
}

type Fields = [number, number, number, number, number, number, number];

function fieldsOf(time: number, isUtc: boolean): Fields {
  const date = new Date(time);
  return isUtc
    ? [
        date.getUTCFullYear(),
        date.getUTCMonth(),
        date.getUTCDate(),
        date.getUTCHours(),
        date.getUTCMinutes(),
        date.getUTCSeconds(),
        date.getUTCDay(),
      ]
    : [
        date.getFullYear(),
        date.getMonth(),
        date.getDate(),
        date.getHours(),
        date.getMinutes(),
        date.getSeconds(),
        date.getDay(),
      ];
}

function timeOf(
  [year, month, date, hours, minutes, seconds]: Fields,
  isUtc: boolean,
): number {
  if (isUtc) return Date.UTC(year, month, date, hours, minutes, seconds);
  return new Date(year, month, date, hours, minutes, seconds).getTime();
}

const unitIndex: Readonly<Record<Interval["unit"], 0 | 1 | 2 | 3 | 4 | 5>> = {
  year: 0,
  month: 1,
  week: 2,
  day: 2,
  hour: 3,
  minute: 4,
  second: 5,
};

function floorTime(time: number, interval: Interval, isUtc: boolean): number {
  const fields = fieldsOf(time, isUtc);
  const index = unitIndex[interval.unit];
  for (const position of fields.keys())
    if (position > index && position < 6)
      fields[position] = position === 2 ? 1 : 0;
  if (interval.unit === "week") fields[2] -= fields[6];
  else if (interval.unit === "day")
    fields[2] = Math.floor((fields[2] - 1) / interval.step) * interval.step + 1;
  else
    fields[index] = Math.floor(fields[index] / interval.step) * interval.step;
  return timeOf(fields, isUtc);
}

function nextTime(time: number, interval: Interval, isUtc: boolean): number {
  const fields = fieldsOf(time, isUtc);
  const index = unitIndex[interval.unit];
  fields[index] += interval.unit === "week" ? 7 : interval.step;
  return timeOf(fields, isUtc);
}

export type TimeTicks = { unit: TimeUnit; ticks: Array<number> };

function yearInterval(start: number, stop: number, count: number): Interval {
  const years = (stop - start) / (365.25 * day);
  const step = Math.max(1, Math.round(tickStep(0, years, count)));
  return { unit: "year", step, duration: step * 365 * day };
}

export function timeTicks(
  start: number,
  stop: number,
  count: number,
  isUtc: boolean,
  minimum = 0,
): TimeTicks {
  const target = Math.max((stop - start) / Math.max(1, count), minimum * 0.99);
  if (!Number.isFinite(target) || target <= 0)
    return { unit: "day", ticks: [] };
  if (target < second)
    return { unit: "millisecond", ticks: ticks(start, stop, count) };
  let interval = intervals.at(-1) ?? yearInterval(start, stop, count);
  for (const candidate of intervals) {
    if (candidate.duration >= target) {
      interval = candidate;
      break;
    }
  }
  if (target > 365 * day) interval = yearInterval(start, stop, count);
  const found: Array<number> = [];
  let time = floorTime(start, interval, isUtc);
  while (time <= stop && found.length < maxTicks) {
    if (time >= start) found.push(time);
    const next = nextTime(time, interval, isUtc);
    if (Number.isNaN(next) || next <= time) break;
    time = next;
  }
  return { unit: interval.unit, ticks: found };
}

function round(value: number): string {
  return String(Math.round(value * 100) / 100);
}

function move([x, y]: Point): string {
  return `M${round(x)},${round(y)}`;
}

function lineTo([x, y]: Point): string {
  return `L${round(x)},${round(y)}`;
}

function curveTo(first: Point, second: Point, end: Point): string {
  return `C${round(first[0])},${round(first[1])},${round(second[0])},${round(second[1])},${round(end[0])},${round(end[1])}`;
}

function steps(points: ReadonlyArray<Point>, at: number): Array<string> {
  const parts: Array<string> = [];
  for (const [index, point] of points.entries()) {
    const previous = points[index - 1];
    if (previous == null) continue;
    const x = previous[0] + (point[0] - previous[0]) * at;
    parts.push(lineTo([x, previous[1]]), lineTo([x, point[1]]), lineTo(point));
  }
  return parts;
}

function distance(a: Point, b: Point, alpha: number): number {
  return Math.hypot(b[0] - a[0], b[1] - a[1]) ** alpha;
}

function catmullRom(
  points: ReadonlyArray<Point>,
  alpha: number,
): Array<string> {
  const parts: Array<string> = [];
  for (const [index, current] of points.entries()) {
    const next = points[index + 1];
    if (next == null) continue;
    const before = points[index - 1] ?? current;
    const after = points[index + 2] ?? next;
    const d1 = distance(before, current, alpha);
    const d2 = distance(current, next, alpha);
    const d3 = distance(next, after, alpha);
    const first = d1 > 0 ? control([before, current, next], [d1, d2]) : current;
    const second = d3 > 0 ? control([after, next, current], [d3, d2]) : next;
    parts.push(curveTo(first, second, next));
  }
  return parts;
}

function control(
  [a, b, c]: readonly [Point, Point, Point],
  [da, db]: readonly [number, number],
): Point {
  const scale = 2 * da * da + 3 * da * db + db * db;
  const total = 3 * da * (da + db);
  return [
    (b[0] * scale - a[0] * db * db + c[0] * da * da) / total,
    (b[1] * scale - a[1] * db * db + c[1] * da * da) / total,
  ];
}

function cardinal(points: ReadonlyArray<Point>): Array<string> {
  const parts: Array<string> = [];
  for (const [index, current] of points.entries()) {
    const next = points[index + 1];
    if (next == null) continue;
    const before = points[index - 1] ?? current;
    const after = points[index + 2] ?? next;
    parts.push(
      curveTo(
        [
          current[0] + (next[0] - before[0]) / 6,
          current[1] + (next[1] - before[1]) / 6,
        ],
        [
          next[0] - (after[0] - current[0]) / 6,
          next[1] - (after[1] - current[1]) / 6,
        ],
        next,
      ),
    );
  }
  return parts;
}

function slopes(points: ReadonlyArray<Point>): Array<number> {
  const secants: Array<number> = [];
  for (const [index, point] of points.entries()) {
    const next = points[index + 1];
    if (next == null) continue;
    const dx = next[0] - point[0];
    secants.push(dx === 0 ? 0 : (next[1] - point[1]) / dx);
  }
  return points.map((_, index) => {
    const left = secants[index - 1];
    const right = secants[index];
    if (left == null) return right ?? 0;
    if (right == null) return left;
    if (left * right <= 0) return 0;
    return (2 * left * right) / (left + right);
  });
}

function monotone(points: ReadonlyArray<Point>): Array<string> {
  const tangents = slopes(points);
  const parts: Array<string> = [];
  for (const [index, current] of points.entries()) {
    const next = points[index + 1];
    if (next == null) continue;
    const third = (next[0] - current[0]) / 3;
    parts.push(
      curveTo(
        [current[0] + third, current[1] + third * (tangents[index] ?? 0)],
        [next[0] - third, next[1] - third * (tangents[index + 1] ?? 0)],
        next,
      ),
    );
  }
  return parts;
}

export function curve(
  points: ReadonlyArray<Point>,
  interpolation: Interpolation,
): string {
  const [first] = points;
  if (first == null) return "";
  const rest = (): Array<string> => {
    switch (interpolation) {
      case "stepStart": {
        return steps(points, 0);
      }
      case "stepCenter": {
        return steps(points, 0.5);
      }
      case "stepEnd": {
        return steps(points, 1);
      }
      case "catmullRom": {
        return catmullRom(points, 0.5);
      }
      case "cardinal": {
        return cardinal(points);
      }
      case "monotone": {
        return monotone(points);
      }
      case "linear": {
        return points.slice(1).map((point) => lineTo(point));
      }
    }
  };
  return [move(first), ...rest()].join("");
}

export function polygon(points: ReadonlyArray<Point>): string {
  const [first, ...rest] = points;
  if (first == null) return "";
  return `${[move(first), ...rest.map((point) => lineTo(point))].join("")}Z`;
}

export function roundedRect(
  x: number,
  y: number,
  width: number,
  height: number,
  radius: number,
): string {
  const r = Math.max(0, Math.min(radius, width / 2, height / 2));
  if (r === 0)
    return polygon([
      [x, y],
      [x + width, y],
      [x + width, y + height],
      [x, y + height],
    ]);
  const arc = (end: Point): string =>
    `A${round(r)},${round(r)},0,0,1,${round(end[0])},${round(end[1])}`;
  return [
    move([x + r, y]),
    lineTo([x + width - r, y]),
    arc([x + width, y + r]),
    lineTo([x + width, y + height - r]),
    arc([x + width - r, y + height]),
    lineTo([x + r, y + height]),
    arc([x, y + height - r]),
    lineTo([x, y + r]),
    arc([x + r, y]),
    "Z",
  ].join("");
}
