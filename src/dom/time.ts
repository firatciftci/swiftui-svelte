const reference = Date.UTC(2001, 0, 1);

export function intervalOf(schedule: unknown): number | null {
  if (schedule === "animation") return null;
  if (schedule === "everyminute") return 60;
  if (typeof schedule !== "object" || schedule == null) return 1;
  const seconds: unknown = Reflect.get(schedule, "periodic");
  return typeof seconds === "number" && Number.isFinite(seconds) && seconds > 0
    ? seconds
    : 1;
}

export function tickOf(now: number, seconds: number): number {
  const step = seconds * 1000;
  return reference + Math.floor((now - reference) / step) * step;
}

export function startTicks(
  interval: number | null,
  update: (date: Date) => void,
): () => void {
  if (interval == null) {
    let frame = 0;
    const draw = (): void => {
      update(new Date());
      frame = requestAnimationFrame(draw);
    };
    draw();
    return () => {
      cancelAnimationFrame(frame);
    };
  }
  let timer: ReturnType<typeof setTimeout> | undefined;
  const step = (): void => {
    const now = Date.now();
    const at = tickOf(now, interval);
    update(new Date(at));
    timer = setTimeout(step, Math.min(at + interval * 1000 - now, 2 ** 31 - 1));
  };
  step();
  return () => {
    clearTimeout(timer);
  };
}

const dateParts: Readonly<Record<string, Intl.DateTimeFormatOptions>> = {
  numeric: { year: "numeric", month: "numeric", day: "numeric" },
  abbreviated: { year: "numeric", month: "short", day: "numeric" },
  long: { year: "numeric", month: "long", day: "numeric" },
  complete: { weekday: "long", year: "numeric", month: "long", day: "numeric" },
  omitted: {},
};

const timeParts: Readonly<Record<string, Intl.DateTimeFormatOptions>> = {
  shortened: { hour: "numeric", minute: "2-digit" },
  standard: { hour: "numeric", minute: "2-digit", second: "2-digit" },
  complete: {
    hour: "numeric",
    minute: "2-digit",
    second: "2-digit",
    timeZoneName: "short",
  },
  omitted: {},
};

export const ticking: ReadonlySet<string> = new Set([
  "relative",
  "offset",
  "timer",
]);

function partOf(
  table: Readonly<Record<string, Intl.DateTimeFormatOptions>>,
  key: unknown,
  fallback: string,
): Intl.DateTimeFormatOptions {
  return (
    table[
      typeof key === "string" && Object.hasOwn(table, key) ? key : fallback
    ] ?? {}
  );
}

const units = [
  ["day", 86_400],
  ["hour", 3600],
  ["minute", 60],
  ["second", 1],
] as const;

function duration(seconds: number): string {
  const parts: Array<string> = [];
  let rest = seconds;
  for (const [unit, size] of units) {
    const count = Math.floor(rest / size);
    rest -= count * size;
    if (count > 0 || (unit === "second" && parts.length === 0))
      parts.push(
        new Intl.NumberFormat(undefined, {
          style: "unit",
          unit,
          unitDisplay: "short",
        }).format(count),
      );
  }
  return new Intl.ListFormat(undefined, {
    type: "unit",
    style: "short",
  }).format(parts.slice(0, 2));
}

function timer(seconds: number): string {
  const hours = Math.floor(seconds / 3600);
  const minutes = Math.floor((seconds % 3600) / 60);
  const rest = String(seconds % 60).padStart(2, "0");
  return hours > 0
    ? `${String(hours)}:${String(minutes).padStart(2, "0")}:${rest}`
    : `${String(minutes)}:${rest}`;
}

export function formatTime(
  date: Date,
  now: Date,
  options: { style?: unknown; date?: unknown; time?: unknown },
): string {
  const seconds = Math.floor(Math.abs(date.getTime() - now.getTime()) / 1000);
  switch (options.style) {
    case "time": {
      return new Intl.DateTimeFormat(undefined, timeParts.shortened).format(
        date,
      );
    }
    case "date": {
      return new Intl.DateTimeFormat(undefined, { dateStyle: "long" }).format(
        date,
      );
    }
    case "relative": {
      return duration(seconds);
    }
    case "offset": {
      return `${date.getTime() < now.getTime() ? "-" : "+"}${duration(seconds)}`;
    }
    case "timer": {
      return timer(seconds);
    }
    default: {
      const parts = {
        ...partOf(dateParts, options.date, "numeric"),
        ...partOf(timeParts, options.time, "shortened"),
      };
      return Object.keys(parts).length === 0
        ? ""
        : new Intl.DateTimeFormat(undefined, parts).format(date);
    }
  }
}
