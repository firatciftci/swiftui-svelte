import { Buffer } from "node:buffer";
import { setImmediate } from "node:timers";
import vm from "node:vm";
import type { Snapshot, SnapshotValue as Value } from "./snapshot.ts";
import { protocol } from "./protocol.ts";
import {
  encodeSnapshotCommit,
  hideOffscreen,
  parseSnapshotCommit,
} from "./snapshot.ts";

type Environment = Record<string, unknown>;

export type PrerenderOptions = {
  component?: string;
  props?: Record<string, unknown>;
  locales?: Array<string>;
  maximumVariants?: number;
};

export type PrerenderResult =
  | { snapshot: Snapshot; warnings: Array<string> }
  | { snapshot: null; warnings: Array<string> };

type Recording = {
  commit: string;
  reads: Map<string, string | null>;
  final: Map<string, string>;
  isSettled: boolean;
};

type Run = { environment: Environment; clock: number; seed: number };

type Axis = {
  key: string;
  values: Array<Value>;
  probes: Array<Value>;
  apply: (environment: Environment, value: Value) => Environment;
};

const fontScales: Record<string, number> = {
  xSmall: 14 / 17,
  small: 15 / 17,
  medium: 16 / 17,
  large: 1,
  xLarge: 19 / 17,
  xxLarge: 21 / 17,
  xxxLarge: 23 / 17,
  accessibility1: 28 / 17,
  accessibility2: 33 / 17,
  accessibility3: 40 / 17,
  accessibility4: 47 / 17,
  accessibility5: 53 / 17,
};

const baseEnvironment: Environment = {
  colorScheme: "light",
  systemColorScheme: "light",
  liquidGlass: true,
  reduceMotion: false,
  reduceTransparency: false,
  increaseContrast: false,
  voiceOver: false,
  switchControl: false,
  differentiateWithoutColor: false,
  invertColors: false,
  boldText: false,
  buttonShapes: false,
  dynamicTypeSize: "large",
  locale: "en",
  languages: ["en"],
  timeZone: "UTC",
  layoutDirection: "leftToRight",
  horizontalSizeClass: "compact",
  verticalSizeClass: "regular",
  scenePhase: "active",
  safeAreaInsets: { top: 62, leading: 0, bottom: 34, trailing: 0 },
  keyboardHeight: 0,
  reservedRegions: [],
  hinge: null,
  viewportWidth: 402,
  viewportHeight: 778,
  pixelRatio: 3,
  fontScale: 1,
  platform: "ios",
  idiom: "phone",
  onLine: true,
  processors: 6,
  userAgent: "sveltenative (iOS 26.0.0)",
  custom: {},
};

const flags = [
  "liquidGlass",
  "reduceMotion",
  "reduceTransparency",
  "increaseContrast",
  "voiceOver",
  "switchControl",
  "differentiateWithoutColor",
  "invertColors",
  "boldText",
  "buttonShapes",
];

const hostDependent: Array<[label: string, change: Environment]> = [
  ["the viewport size", { viewportWidth: 744, viewportHeight: 1069 }],
  ["the viewport size", { viewportWidth: 320, viewportHeight: 548 }],
  [
    "the safe area",
    { safeAreaInsets: { top: 0, leading: 0, bottom: 0, trailing: 0 } },
  ],
  ["the pixel ratio", { pixelRatio: 2 }],
  ["the time zone", { timeZone: "Asia/Tokyo" }],
  ["the device's languages", { languages: ["en", "fr"] }],
];

function direction(locale: string): "leftToRight" | "rightToLeft" {
  const info = (
    new Intl.Locale(locale) as Intl.Locale & {
      getTextInfo?: () => { direction?: string };
      textInfo?: { direction?: string };
    }
  ).getTextInfo?.() ?? { direction: "ltr" };
  return info.direction === "rtl" ? "rightToLeft" : "leftToRight";
}

function set(key: string): Axis["apply"] {
  return (environment, value) => ({ ...environment, [key]: value });
}

function axesFor(locales: Array<string>): Array<Axis> {
  const sizes = Object.keys(fontScales);
  return [
    {
      key: "colorScheme",
      values: ["light", "dark"],
      probes: ["dark"],
      apply: (environment, value) => ({
        ...environment,
        colorScheme: value,
        systemColorScheme: value,
      }),
    },
    {
      key: "localization",
      values: locales,
      probes: [...locales.slice(1), ...(locales.length > 1 ? [] : ["ar"])],
      apply: (environment, value) => {
        const locale = String(value);
        return {
          ...environment,
          locale,
          languages: [locale],
          layoutDirection: direction(locale),
        };
      },
    },
    {
      key: "dynamicTypeSize",
      values: sizes,
      probes: ["xSmall", "xxxLarge", "accessibility5"],
      apply: (environment, value) => ({
        ...environment,
        dynamicTypeSize: value,
        fontScale: fontScales[String(value)] ?? 1,
      }),
    },
    {
      key: "horizontalSizeClass",
      values: ["compact", "regular"],
      probes: ["regular"],
      apply: set("horizontalSizeClass"),
    },
    {
      key: "verticalSizeClass",
      values: ["regular", "compact"],
      probes: ["compact"],
      apply: set("verticalSizeClass"),
    },
    {
      key: "idiom",
      values: ["phone", "pad"],
      probes: ["pad"],
      apply: set("idiom"),
    },
    ...flags.map((key): Axis => ({
      key,
      values: [baseEnvironment[key] === true, baseEnvironment[key] !== true],
      probes: [baseEnvironment[key] !== true],
      apply: set(key),
    })),
  ];
}

function random(seed: number): () => number {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d_2b_79_f5) >>> 0;
    let mixed = Math.imul(state ^ (state >>> 15), state | 1);
    mixed ^= mixed + Math.imul(mixed ^ (mixed >>> 7), mixed | 61);
    return ((mixed ^ (mixed >>> 14)) >>> 0) / 4_294_967_296;
  };
}

class RecordingStorage {
  readonly items = new Map<string, string>();
  readonly reads = new Map<string, string | null>();

  get length(): number {
    return this.items.size;
  }

  key(index: number): string | null {
    let position = 0;
    for (const key of this.items.keys())
      if (position++ === Math.trunc(index)) return key;
    return null;
  }

  getItem(key: unknown): string | null {
    const name = String(key);
    const value = this.items.get(name) ?? null;
    if (!this.reads.has(name)) this.reads.set(name, value);
    return value;
  }

  setItem(key: unknown, value: unknown): void {
    this.items.set(String(key), String(value));
  }

  removeItem(key: unknown): void {
    this.items.delete(String(key));
  }

  clear(): void {
    this.items.clear();
  }
}

type Timer = {
  id: number;
  due: number;
  callback: unknown;
  args: Array<unknown>;
  interval: number | null;
};

async function drain(): Promise<void> {
  await new Promise<void>((resolve) => {
    setImmediate(resolve);
  });
}

function noop(): void {}

function textDecoder(label: string, isFatal: boolean): unknown {
  let decoder: TextDecoder;
  try {
    decoder = new TextDecoder(label, { fatal: isFatal });
  } catch {
    return null;
  }
  return {
    encoding: decoder.encoding,
    decode(bytes: Uint8Array, isStream: boolean): string | null {
      try {
        return decoder.decode(bytes, { stream: isStream });
      } catch {
        return null;
      }
    },
  };
}

function isFunction(
  value: unknown,
): value is (...args: Array<unknown>) => unknown {
  return typeof value === "function";
}

function install(
  context: vm.Context,
  run: Run,
  storage: RecordingStorage,
  commits: Array<string>,
  errors: Array<string>,
  timers: Map<number, Timer>,
): void {
  const next = { timer: 1 };
  const schedule =
    (isRepeating: boolean) =>
    (callback: unknown, delay?: unknown, ...args: Array<unknown>): number => {
      const id = next.timer++;
      const milliseconds = Math.max(0, Number(delay) || 0);
      timers.set(id, {
        id,
        due: milliseconds,
        callback,
        args,
        interval: isRepeating ? Math.max(milliseconds, 4) : null,
      });
      return id;
    };
  const clear = (id: unknown): void => {
    timers.delete(Number(id));
  };
  const fill = random(run.seed + 1);
  const globals: Record<string, unknown> = {
    queueMicrotask,
    setTimeout: schedule(false),
    setInterval: schedule(true),
    clearTimeout: clear,
    clearInterval: clear,
    localStorage: storage,
    sessionStorage: new RecordingStorage(),
    __nativeCommit: (json: string) => {
      commits.push(json);
    },
    __nativeNow: () => 0,
    __nativeTimeOrigin: run.clock,
    __nativeProtocol: protocol,
    __nativeEnvironment: () => JSON.stringify(run.environment),
    __nativeModules: () => "{}",
    __nativeInvoke: noop,
    __nativeAction: noop,
    __nativeRequestFrame: noop,
    __nativeWatchFrames: noop,
    __nativeGC: noop,
    __nativeCall: noop,
    __nativeCancel: noop,
    __nativePull: noop,
    __nativeRelease: noop,
    __nativeFetch: noop,
    __nativeFetchCancel: noop,
    __nativeFetchPause: noop,
    __nativeWebSocketOpen: noop,
    __nativeWebSocketSend: noop,
    __nativeWebSocketClose: noop,
    __nativeStats: () => ({ nodes: 0, maxFrameGapMs: 0, applyMs: 0 }),
    __nativeLog: (level: string, message: string) => {
      if (level === "error") errors.push(message);
    },
    __nativeReportError: (error: unknown) => {
      errors.push(
        error instanceof Error ? (error.stack ?? error.message) : String(error),
      );
    },
    __nativeRandomFill: (bytes: Uint8Array) => {
      for (let index = 0; index < bytes.length; index++)
        bytes[index] = Math.floor(fill() * 256);
    },
    __nativeSubtle: noop,
    __nativeTextDecoder: textDecoder,
    __nativeUTF8Encode: (text: string) => new TextEncoder().encode(text),
    __nativeAtob: (data: string) => {
      const cleaned = data.replaceAll(/[\t\n\f\r ]/g, "");
      if (!/^[+/\da-z]*={0,2}$/i.test(cleaned) || cleaned.length % 4 === 1)
        return null;
      return Buffer.from(cleaned, "base64").toString("latin1");
    },
    __nativeBtoa: (data: string) =>
      [...data].some((character) => (character.codePointAt(0) ?? 0) > 255)
        ? null
        : Buffer.from(data, "latin1").toString("base64"),
  };
  for (const [name, value] of Object.entries(globals)) context[name] = value;
  const realm = vm.runInContext("({ Date, Math, Reflect })", context) as {
    Date: DateConstructor & (new (...values: Array<unknown>) => Date);
    Math: Math;
    Reflect: typeof Reflect;
  };
  const RealDate = realm.Date;
  const now = run.clock;
  context.Date = new Proxy(RealDate, {
    construct: (_target, args: Array<unknown>) =>
      args.length === 0 ? new RealDate(now) : new RealDate(...args),
    apply: () => new RealDate(now).toString(),
    get: (target, key, receiver): unknown =>
      key === "now" ? () => now : realm.Reflect.get(target, key, receiver),
  });
  realm.Math.random = random(run.seed);
}

function firstDue(timers: Map<number, Timer>): Timer | undefined {
  let first: Timer | undefined;
  for (const timer of timers.values())
    if (timer.due <= 0 && (first == null || timer.id < first.id)) first = timer;
  return first;
}

async function runTimers(
  timers: Map<number, Timer>,
  isDone: () => boolean,
  report: (error: unknown) => void,
): Promise<void> {
  for (let round = 0; round < 1000 && !isDone(); round++) {
    await drain();
    if (isDone()) return;
    const timer = firstDue(timers);
    if (timer == null) return;
    if (timer.interval == null) timers.delete(timer.id);
    else timer.due = timer.interval;
    try {
      if (isFunction(timer.callback)) timer.callback(...timer.args);
    } catch (error) {
      report(error);
    }
  }
}

async function record(
  script: vm.Script,
  run: Run,
  component: string,
  props: Record<string, unknown>,
): Promise<Recording> {
  const storage = new RecordingStorage();
  const commits: Array<string> = [];
  const errors: Array<string> = [];
  const timers = new Map<number, Timer>();
  const context = vm.createContext({});
  install(context, run, storage, commits, errors, timers);
  const report = (error: unknown): void => {
    errors.push(
      error instanceof Error ? (error.stack ?? error.message) : String(error),
    );
  };
  script.runInContext(context);
  const mount = context.__svelteMount as unknown;
  if (!isFunction(mount))
    throw new Error(
      "The bundle doesn't define __svelteMount. Prerender the bundle that svelteNative() builds.",
    );
  mount(1, component, JSON.stringify({ props, actions: [], hydrate: 1 }));
  await runTimers(timers, () => commits.length > 0, report);
  const [commit] = commits;
  if (commit == null) {
    const reason = errors.length > 0 ? ` It threw: ${errors.join("\n")}` : "";
    throw new Error(`The app didn't show "${component}".${reason}`);
  }
  if (errors.length > 0)
    throw new Error(
      `The app threw while it rendered "${component}": ${errors.join("\n")}`,
    );
  await drain();
  return {
    commit: encodeSnapshotCommit(hideOffscreen(parseSnapshotCommit(commit))),
    reads: storage.reads,
    final: storage.items,
    isSettled: commits.length === 1,
  };
}

function difference(a: string, b: string): string {
  let index = 0;
  while (index < a.length && a[index] === b[index]) index++;
  const start = Math.max(0, index - 60);
  return `${a.slice(start, index + 60)} became ${b.slice(start, index + 60)}`;
}

type Render = (
  environment: Environment,
  change?: Partial<Run>,
) => Promise<Recording>;

async function findUnpredictable(
  render: Render,
  base: Environment,
  first: Recording,
): Promise<string | null> {
  const probes: Array<[reason: string, recording: () => Promise<Recording>]> = [
    [
      "reads the clock while it renders",
      async () => render(base, { clock: Date.UTC(2031, 5, 15, 12) }),
    ],
    [
      "uses random numbers while it renders",
      async () => render(base, { seed: 7 }),
    ],
    ...hostDependent.map(
      ([label, change]): [string, () => Promise<Recording>] => [
        `depends on ${label}, which the app only knows after layout`,
        async () => render({ ...base, ...change }),
      ],
    ),
  ];
  for (const [reason, recording] of probes) {
    const { commit } = await recording();
    if (commit !== first.commit)
      return `${reason}, so it gets no snapshot. The first change: ${difference(first.commit, commit)}`;
  }
  return null;
}

async function relevantAxes(
  render: Render,
  axes: Array<Axis>,
  base: Environment,
  first: Recording,
): Promise<Array<Axis>> {
  const relevant: Array<Axis> = [];
  for (const axis of axes) {
    for (const value of axis.probes) {
      const probe = await render(axis.apply(base, value));
      if (probe.commit === first.commit) continue;
      relevant.push(axis);
      break;
    }
  }
  return relevant;
}

function allowedStorage(
  first: Recording,
): Record<string, Array<string | null>> {
  const storage: Record<string, Array<string | null>> = {};
  for (const [key, value] of first.reads) {
    const final = first.final.get(key) ?? null;
    storage[key] = final === value ? [value] : [value, final];
  }
  return storage;
}

function product(axes: Array<Axis>): Array<Array<Value>> {
  let combinations: Array<Array<Value>> = [[]];
  for (const axis of axes) {
    const next: Array<Array<Value>> = [];
    for (const combination of combinations)
      for (const value of axis.values) next.push([...combination, value]);
    combinations = next;
  }
  return combinations;
}

export async function prerender(
  code: string,
  {
    component = "default",
    props = {},
    locales = ["en"],
    maximumVariants = 32,
  }: PrerenderOptions = {},
): Promise<PrerenderResult> {
  const script = new vm.Script(code, { filename: "app.js" });
  const warnings: Array<string> = [];
  const axes = axesFor(locales);
  const [locale = "en"] = locales;
  const localization = axes.find((axis) => axis.key === "localization");
  const base = localization?.apply(baseEnvironment, locale) ?? baseEnvironment;
  const clock = Date.UTC(2026, 0, 1);
  const render: Render = async (environment, change = {}) =>
    record(
      script,
      { environment, clock, seed: 1, ...change },
      component,
      props,
    );
  const first = await render(base);
  if (!first.isSettled)
    warnings.push(
      `"${component}" changes right after it hydrates, so its snapshot shows the screen before that change.`,
    );
  const unpredictable = await findUnpredictable(render, base, first);
  if (unpredictable != null)
    return {
      snapshot: null,
      warnings: [...warnings, `"${component}" ${unpredictable}`],
    };
  const relevant = await relevantAxes(render, axes, base, first);
  const combinations = product(relevant);
  if (combinations.length > maximumVariants) {
    const keys = relevant.map((axis) => axis.key).join(", ");
    const reason = `changes with ${keys}, which makes ${String(combinations.length)} variants (more than ${String(maximumVariants)}), so it gets no snapshot.`;
    return {
      snapshot: null,
      warnings: [...warnings, `"${component}" ${reason}`],
    };
  }
  const variants: Array<Record<string, Value>> = [];
  const commits: Array<string> = [];
  for (const combination of combinations) {
    let environment = base;
    const key: Record<string, Value> = {};
    for (const [index, axis] of relevant.entries()) {
      const value = combination[index] ?? null;
      environment = axis.apply(environment, value);
      key[axis.key] = value;
    }
    const recording =
      combination.length === 0 ? first : await render(environment);
    variants.push(key);
    commits.push(recording.commit);
  }
  return {
    snapshot: {
      header: {
        format: 1,
        protocol,
        component,
        props,
        bundle: { bytes: Buffer.byteLength(code) },
        storage: allowedStorage(first),
        keys: relevant.map((axis) => axis.key),
        variants,
      },
      commits,
    },
    warnings,
  };
}
