import { DOMExceptionShim } from "./events.ts";
import { platformObject } from "./platform.ts";

type EntryType = "mark" | "measure";

type MeasureOptions = {
  start?: string | number;
  end?: string | number;
  duration?: number;
  detail?: unknown;
};

type ObserveOptions = {
  entryTypes?: Array<string>;
  type?: string;
  buffered?: boolean;
};

const constructing = Symbol("constructing");
const supportedEntryTypes = Object.freeze(["mark", "measure"]);

export class PerformanceEntryShim {
  readonly name: string;
  readonly entryType: EntryType;
  readonly startTime: number;
  readonly duration: number;

  constructor(
    key: typeof constructing,
    name: string,
    entryType: EntryType,
    startTime: number,
    duration: number,
  ) {
    if (key !== constructing) throw new TypeError("Illegal constructor");
    this.name = name;
    this.entryType = entryType;
    this.startTime = startTime;
    this.duration = duration;
  }

  toJSON(): Record<string, unknown> {
    return {
      name: this.name,
      entryType: this.entryType,
      startTime: this.startTime,
      duration: this.duration,
    };
  }
}

function matching(
  entries: ReadonlyArray<PerformanceEntryShim>,
  name?: string,
  type?: string,
): Array<PerformanceEntryShim> {
  return entries.filter(
    (entry) =>
      (name === undefined || entry.name === name) &&
      (type === undefined || entry.entryType === type),
  );
}

export class PerformanceObserverEntryListShim {
  readonly #entries: ReadonlyArray<PerformanceEntryShim>;

  constructor(
    key: typeof constructing,
    entries: ReadonlyArray<PerformanceEntryShim>,
  ) {
    if (key !== constructing) throw new TypeError("Illegal constructor");
    this.#entries = entries;
  }

  getEntries(): Array<PerformanceEntryShim> {
    return [...this.#entries];
  }

  getEntriesByName(name: string, type?: string): Array<PerformanceEntryShim> {
    return matching(this.#entries, name, type);
  }

  getEntriesByType(type: string): Array<PerformanceEntryShim> {
    return matching(this.#entries, undefined, type);
  }
}

const timeline: {
  now: () => number;
  entries: Array<PerformanceEntryShim>;
  observers: Set<PerformanceObserverShim>;
} = { now: () => 0, entries: [], observers: new Set() };

type HostPerformance = {
  timeOrigin: number;
  now: () => number;
  mark: (
    name: string,
    options?: { startTime?: number; detail?: unknown },
  ) => PerformanceMarkShim;
  measure: (
    name: string,
    start?: string | MeasureOptions,
    end?: string,
  ) => PerformanceMeasureShim;
  getEntries: () => Array<PerformanceEntryShim>;
  getEntriesByName: (
    name: string,
    type?: string,
  ) => Array<PerformanceEntryShim>;
  getEntriesByType: (type: string) => Array<PerformanceEntryShim>;
  clearMarks: (name?: string) => void;
  clearMeasures: (name?: string) => void;
  toJSON: () => { timeOrigin: number };
};

export class PerformanceMarkShim extends PerformanceEntryShim {
  readonly detail: unknown;

  constructor(
    name: string,
    options: { startTime?: number; detail?: unknown } = {},
  ) {
    const startTime = options.startTime ?? timeline.now();
    if (startTime < 0)
      throw new TypeError(`'${String(startTime)}' cannot be negative.`);
    super(constructing, name, "mark", startTime, 0);
    this.detail = structuredClone(options.detail ?? null);
  }

  override toJSON(): Record<string, unknown> {
    return { ...super.toJSON(), detail: this.detail };
  }
}

export class PerformanceMeasureShim extends PerformanceEntryShim {
  readonly detail: unknown;

  constructor(
    key: typeof constructing,
    name: string,
    startTime: number,
    duration: number,
    detail: unknown,
  ) {
    super(key, name, "measure", startTime, duration);
    this.detail = detail;
  }

  override toJSON(): Record<string, unknown> {
    return { ...super.toJSON(), detail: this.detail };
  }
}

export class PerformanceObserverShim {
  static readonly supportedEntryTypes = supportedEntryTypes;

  readonly #callback: (
    list: PerformanceObserverEntryListShim,
    observer: PerformanceObserverShim,
  ) => void;
  #types = new Set<string>();
  #queue: Array<PerformanceEntryShim> = [];
  #isScheduled = false;

  constructor(
    callback: (
      list: PerformanceObserverEntryListShim,
      observer: PerformanceObserverShim,
    ) => void,
  ) {
    if (typeof callback !== "function")
      throw new TypeError("The callback must be a function.");
    this.#callback = callback;
  }

  observe(options: ObserveOptions = {}): void {
    const { entryTypes, type } = options;
    if ((entryTypes == null) === (type == null))
      throw new TypeError(
        "observe() needs either entryTypes or type, but not both.",
      );
    const requested = (entryTypes ?? [type ?? ""]).filter((name) =>
      supportedEntryTypes.includes(name),
    );
    this.#types = new Set(
      entryTypes == null ? [...this.#types, ...requested] : requested,
    );
    if (this.#types.size === 0) return;
    timeline.observers.add(this);
    if (type != null && options.buffered === true)
      for (const entry of matching(timeline.entries, undefined, type))
        this.queue(entry);
  }

  disconnect(): void {
    timeline.observers.delete(this);
    this.#types.clear();
    this.#queue = [];
  }

  takeRecords(): Array<PerformanceEntryShim> {
    const records = this.#queue;
    this.#queue = [];
    return records;
  }

  queue(entry: PerformanceEntryShim): void {
    if (!this.#types.has(entry.entryType)) return;
    this.#queue.push(entry);
    if (this.#isScheduled) return;
    this.#isScheduled = true;
    setTimeout(() => {
      this.#isScheduled = false;
      if (this.#queue.length === 0) return;
      const list = new PerformanceObserverEntryListShim(
        constructing,
        this.takeRecords(),
      );
      this.#callback(list, this);
    }, 0);
  }
}

export function createPerformance(
  clock: () => number,
  origin = clock(),
  timeOrigin = Date.now() - (clock() - origin),
): {
  performance: HostPerformance;
  PerformanceEntry: typeof PerformanceEntryShim;
  PerformanceMark: typeof PerformanceMarkShim;
  PerformanceMeasure: typeof PerformanceMeasureShim;
  PerformanceObserver: typeof PerformanceObserverShim;
  PerformanceObserverEntryList: typeof PerformanceObserverEntryListShim;
} {
  const now = (): number => clock() - origin;
  timeline.now = now;
  timeline.entries = [];
  timeline.observers.clear();
  const record = <Entry extends PerformanceEntryShim>(entry: Entry): Entry => {
    timeline.entries.push(entry);
    for (const observer of timeline.observers) observer.queue(entry);
    return entry;
  };
  const resolve = (mark: string | number): number => {
    if (typeof mark === "number") {
      if (mark < 0)
        throw new TypeError(`'${String(mark)}' cannot be negative.`);
      return mark;
    }
    const found = timeline.entries.findLast(
      (item) => item.entryType === "mark" && item.name === mark,
    );
    if (found == null)
      throw new DOMExceptionShim(
        `The mark '${mark}' does not exist.`,
        "SyntaxError",
      );
    return found.startTime;
  };
  const span = (
    start?: string | MeasureOptions,
    end?: string,
  ): { startTime: number; duration: number; detail: unknown } => {
    if (start == null || typeof start !== "object") {
      const startTime = start === undefined ? 0 : resolve(start);
      const endTime = end === undefined ? now() : resolve(end);
      return { startTime, duration: endTime - startTime, detail: null };
    }
    const detail = structuredClone(start.detail ?? null);
    if (start.start !== undefined && start.end !== undefined) {
      const startTime = resolve(start.start);
      return { startTime, duration: resolve(start.end) - startTime, detail };
    }
    if (start.start !== undefined) {
      const startTime = resolve(start.start);
      return {
        startTime,
        duration: start.duration ?? now() - startTime,
        detail,
      };
    }
    const endTime = start.end === undefined ? now() : resolve(start.end);
    const startTime =
      start.duration === undefined ? 0 : endTime - start.duration;
    return { startTime, duration: endTime - startTime, detail };
  };
  const clear = (type: EntryType, name?: string): void => {
    timeline.entries = timeline.entries.filter(
      (item) =>
        item.entryType !== type || (name !== undefined && item.name !== name),
    );
  };

  const performance = platformObject({
    timeOrigin,
    now,
    mark: (
      name: string,
      options?: { startTime?: number; detail?: unknown },
    ): PerformanceMarkShim => record(new PerformanceMarkShim(name, options)),
    measure(
      name: string,
      start?: string | MeasureOptions,
      end?: string,
    ): PerformanceMeasureShim {
      const { startTime, duration, detail } = span(start, end);
      return record(
        new PerformanceMeasureShim(
          constructing,
          name,
          startTime,
          duration,
          detail,
        ),
      );
    },
    getEntries: (): Array<PerformanceEntryShim> => [...timeline.entries],
    getEntriesByName: (
      name: string,
      type?: string,
    ): Array<PerformanceEntryShim> => matching(timeline.entries, name, type),
    getEntriesByType: (type: string): Array<PerformanceEntryShim> =>
      matching(timeline.entries, undefined, type),
    clearMarks(name?: string): void {
      clear("mark", name);
    },
    clearMeasures(name?: string): void {
      clear("measure", name);
    },
    toJSON: () => ({ timeOrigin }),
  });

  return {
    performance,
    PerformanceEntry: PerformanceEntryShim,
    PerformanceMark: PerformanceMarkShim,
    PerformanceMeasure: PerformanceMeasureShim,
    PerformanceObserver: PerformanceObserverShim,
    PerformanceObserverEntryList: PerformanceObserverEntryListShim,
  };
}
