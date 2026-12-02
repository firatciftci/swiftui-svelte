import { hasOwn } from "./builtins.ts";
import { DOMExceptionShim, EventShim, EventTargetShim } from "./events.ts";
import { platformObject } from "./platform.ts";

type SizeClass = "compact" | "regular";

/** The types of the values that the app sends from Swift with `svelteEnvironment(_:as:)`. Augment it with a property for each name, and `env.custom` reads them with those types. */
export interface CustomEnvironment extends Record<string, unknown> {}

/** An area of the screen that the device reserves: the fold of an iPhone Duo (`division`), or a camera, the Dynamic Island, or window controls that cover content (`occlusion`). */
export type ReservedRegion = Readonly<{
  /** `division` where the screen folds, or `occlusion` where hardware or system controls cover content. */
  kind: "division" | "occlusion";
  /** Whether the region is in effect right now, like the fold of an open iPhone Duo or a camera that's in use. */
  active: boolean;
  /** The horizontal position of the region's leading edge, in points. */
  x: number;
  /** The vertical position of the region's top edge, in points. */
  y: number;
  /** The region's width in points. */
  width: number;
  /** The region's height in points. */
  height: number;
  /** The space the system asks you to keep clear around the region, in points, as `{ top, leading, bottom, trailing }`. */
  margins: Readonly<{
    top: number;
    leading: number;
    bottom: number;
    trailing: number;
  }>;
}>;

/** How far a foldable iPhone, such as the iPhone Duo, is open. */
export type Hinge = Readonly<{
  /** `closed`, `partiallyOpen`, `fullyOpen` when it's open as far as it goes, or `unknown`. */
  status: "closed" | "partiallyOpen" | "fullyOpen" | "unknown";
  /** The hinge's angle in degrees. The system decides how often and how precisely it updates, so use `status` unless you need the exact angle. */
  angle: number;
}>;

export type HostEnvironment = {
  colorScheme: "light" | "dark";
  systemColorScheme: "light" | "dark";
  /** Whether the system draws Liquid Glass, as on iOS 26 and later. @platform ios */
  liquidGlass: boolean;
  reduceMotion: boolean;
  reduceTransparency: boolean;
  increaseContrast: boolean;
  voiceOver: boolean;
  switchControl: boolean;
  differentiateWithoutColor: boolean;
  invertColors: boolean;
  boldText: boolean;
  /** Whether the Button Shapes accessibility setting is on. @platform ios */
  buttonShapes: boolean;
  /** SwiftUI's `DynamicTypeSize` case name. For portable code, use `fontScale`. @platform ios */
  dynamicTypeSize:
    | "xSmall"
    | "small"
    | "medium"
    | "large"
    | "xLarge"
    | "xxLarge"
    | "xxxLarge"
    | "accessibility1"
    | "accessibility2"
    | "accessibility3"
    | "accessibility4"
    | "accessibility5";
  locale: string;
  languages: Array<string>;
  timeZone: string;
  layoutDirection: "leftToRight" | "rightToLeft";
  /** SwiftUI's horizontal size class. For portable code, use `viewportWidth`. @platform ios */
  horizontalSizeClass: SizeClass | null;
  /** SwiftUI's vertical size class. For portable code, use `viewportHeight`. @platform ios */
  verticalSizeClass: SizeClass | null;
  /** SwiftUI's scene phase: `active`, `inactive`, or `background`. @platform ios */
  scenePhase: "active" | "inactive" | "background";
  safeAreaInsets: Readonly<{
    top: number;
    leading: number;
    bottom: number;
    trailing: number;
  }>;
  keyboardHeight: number;
  /** The reserved regions that overlap the root view, such as an iPhone Duo's fold or the Dynamic Island, with frames in points from the view's top leading corner. Empty before iOS 27.1. @platform ios */
  reservedRegions: ReadonlyArray<ReservedRegion>;
  /** How far a foldable iPhone is open, or `null` on a device without a hinge and before iOS 27.1. @platform ios */
  hinge: Hinge | null;
  viewportWidth: number;
  viewportHeight: number;
  pixelRatio: number;
  fontScale: number;
  platform: string;
  /** The kind of Apple device: `phone`, `pad`, `tv`, `mac`, or `vision`. @platform ios */
  idiom: string;
  onLine: boolean;
  userAgent: string;
  /** The values that the app sends from Swift with `svelteEnvironment(_:as:)`, by name. Declare their types in `CustomEnvironment`. */
  custom: Partial<CustomEnvironment>;
};

export const environment: HostEnvironment & { processors: number } = {
  colorScheme: "light",
  systemColorScheme: "light",
  liquidGlass: false,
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
  locale: "en-US",
  languages: ["en-US"],
  timeZone: "UTC",
  layoutDirection: "leftToRight",
  horizontalSizeClass: null,
  verticalSizeClass: null,
  scenePhase: "active",
  safeAreaInsets: { top: 0, leading: 0, bottom: 0, trailing: 0 },
  keyboardHeight: 0,
  reservedRegions: [],
  hinge: null,
  viewportWidth: 0,
  viewportHeight: 0,
  pixelRatio: 1,
  fontScale: 1,
  platform: "unknown",
  idiom: "phone",
  onLine: true,
  userAgent: "sveltenative",
  processors: 1,
  custom: {},
};

const observers = new Set<(previous: HostEnvironment) => void>();

export function observeEnvironment(
  observer: (previous: HostEnvironment) => void,
): () => void {
  observers.add(observer);
  return () => void observers.delete(observer);
}

export function updateEnvironment(changes: Partial<HostEnvironment>): void {
  const previous = { ...environment };
  Object.assign(environment, changes);
  for (const observer of observers) {
    try {
      observer(previous);
    } catch (error) {
      reportError(error);
    }
  }
}

function feature(name: string, value: string | undefined): boolean | null {
  const yes = (expected: string, isOn: boolean): boolean | null =>
    value === undefined || value === expected
      ? isOn
      : value === "no-preference"
        ? !isOn
        : null;
  switch (name) {
    case "prefers-color-scheme": {
      if (value === undefined) return true;
      return value === "light" || value === "dark"
        ? value === environment.systemColorScheme
        : null;
    }
    case "prefers-reduced-motion": {
      return yes("reduce", environment.reduceMotion);
    }
    case "prefers-reduced-transparency": {
      return yes("reduce", environment.reduceTransparency);
    }
    case "prefers-contrast": {
      if (value === "less" || value === "custom") return false;
      return yes("more", environment.increaseContrast);
    }
    case "hover":
    case "any-hover": {
      return value === undefined
        ? false
        : value === "none"
          ? true
          : value === "hover"
            ? false
            : null;
    }
    case "pointer":
    case "any-pointer": {
      return value === undefined || value === "coarse"
        ? true
        : value === "fine" || value === "none"
          ? false
          : null;
    }
    default: {
      return null;
    }
  }
}

declare const __SVELTENATIVE_DEV__: boolean | undefined;

const isDevelopment =
  typeof __SVELTENATIVE_DEV__ !== "undefined" && __SVELTENATIVE_DEV__;

const warnedTerms = new Set<string>();

const measures = {
  width: () => environment.viewportWidth,
  height: () => environment.viewportHeight,
  "aspect-ratio": () =>
    environment.viewportHeight === 0
      ? null
      : environment.viewportWidth / environment.viewportHeight,
  resolution: () => environment.pixelRatio,
} satisfies Record<string, () => number | null>;

type Measured = keyof typeof measures;

function isMeasured(name: string): name is Measured {
  return hasOwn(measures, name);
}

const resolutionUnits: Record<string, number> = {
  dppx: 1,
  x: 1,
  dpi: 1 / 96,
  dpcm: 2.54 / 96,
};

function amount(name: Measured, text: string): number | null {
  if (name === "aspect-ratio") {
    const ratio =
      /^(\d+(?:\.\d+)?|\.\d+)(?:\s*\/\s*(\d+(?:\.\d+)?|\.\d+))?$/.exec(text);
    const denominator = Number(ratio?.[2] ?? 1);
    return ratio == null || denominator === 0
      ? null
      : Number(ratio[1]) / denominator;
  }
  const match = /^(-?(?:\d+(?:\.\d+)?|\.\d+))([a-z]*)$/.exec(text);
  const number = Number(match?.[1]);
  const unit = match?.[2] ?? "";
  const scale =
    name === "resolution"
      ? resolutionUnits[unit]
      : unit === "px"
        ? 1
        : unit === "em" || unit === "rem"
          ? 16 * environment.fontScale
          : unit === "" && number === 0
            ? 0
            : undefined;
  return match == null || scale == null ? null : number * scale;
}

const comparisons: Record<string, (left: number, right: number) => boolean> = {
  "<": (left, right) => left < right,
  "<=": (left, right) => left <= right,
  ">": (left, right) => left > right,
  ">=": (left, right) => left >= right,
  "=": (left, right) => left === right,
};

function isRelated(left: number, operator: string, right: number): boolean {
  return comparisons[operator]?.(left, right) ?? false;
}

function range(text: string): boolean | null {
  const parts = text.split(/\s*([<>]=?|=)\s*/);
  if (parts.length === 3) {
    const [left = "", operator = "", right = ""] = parts;
    if (isMeasured(left)) {
      const actual = measures[left]();
      const expected = amount(left, right);
      return actual == null || expected == null
        ? null
        : isRelated(actual, operator, expected);
    }
    if (isMeasured(right)) {
      const actual = measures[right]();
      const expected = amount(right, left);
      return actual == null || expected == null
        ? null
        : isRelated(expected, operator, actual);
    }
    return null;
  }
  if (parts.length === 5) {
    const [low = "", first = "", name = "", second = "", high = ""] = parts;
    if (!isMeasured(name)) return null;
    const actual = measures[name]();
    const lower = amount(name, low);
    const upper = amount(name, high);
    if (actual == null || lower == null || upper == null) return null;
    return isRelated(lower, first, actual) && isRelated(actual, second, upper);
  }
  return null;
}

function evaluate(text: string): boolean | null {
  if (/[<>=]/.test(text)) return range(text);
  const match = /^([a-z-]+)(?:\s*:(.+))?$/.exec(text);
  if (match == null) return null;
  const name = match[1] ?? "";
  const value = match[2]?.trim();
  const bound = /^(min|max)-(.+)$/.exec(name);
  const base = bound?.[2] ?? name;
  if (isMeasured(base)) {
    const actual = measures[base]();
    if (value === undefined)
      return bound == null && actual != null ? actual !== 0 : null;
    const expected = amount(base, value);
    if (actual == null || expected == null) return null;
    return isRelated(
      actual,
      bound?.[1] === "min" ? ">=" : bound?.[1] === "max" ? "<=" : "=",
      expected,
    );
  }
  if (name === "orientation") {
    if (value === undefined) return true;
    const isPortrait = environment.viewportHeight >= environment.viewportWidth;
    if (value === "portrait") return isPortrait;
    return value === "landscape" ? !isPortrait : null;
  }
  return feature(name, value);
}

function term(part: string, media: string): boolean | null {
  const inner = /^\((.*)\)$/.exec(part);
  const value = inner == null ? null : evaluate((inner[1] ?? "").trim());
  if (value == null && isDevelopment && !warnedTerms.has(part)) {
    warnedTerms.add(part);
    console.warn(
      `matchMedia() can't evaluate "${part}" in "${media}", so that query doesn't match. It supports width, height, aspect-ratio, orientation, resolution, prefers-color-scheme, prefers-reduced-motion, prefers-reduced-transparency, prefers-contrast, hover, and pointer, with lengths in px, em, or rem.`,
    );
  }
  return value;
}

function doesQueryMatch(query: string, media: string): boolean {
  let text = query.trim().toLowerCase();
  if (text === "") return true;
  let isNegate = false;
  if (text.startsWith("not ")) {
    isNegate = true;
    text = text.slice(4).trim();
  } else if (text.startsWith("only ")) {
    text = text.slice(5).trim();
  }
  let isResult = true;
  for (const part of text.split(/\s+and\s+/)) {
    const trimmed = part.trim();
    if (trimmed === "all" || trimmed === "screen") continue;
    if (trimmed === "print") {
      isResult = false;
      continue;
    }
    const value = term(trimmed, media);
    if (value == null) return false;
    if (!value) isResult = false;
  }
  return isNegate ? !isResult : isResult;
}

function doesMediaMatch(media: string): boolean {
  if (media.trim() === "") return true;
  return media.split(",").some((query) => doesQueryMatch(query, media));
}

export class MediaQueryListEventShim extends EventShim {
  readonly matches: boolean;
  readonly media: string;

  constructor(
    type: string,
    init: { matches?: boolean; media?: string } & EventInit = {},
  ) {
    super(type, init);
    this.matches = Boolean(init.matches);
    this.media = init.media ?? "";
  }
}

const watched = new Map<MediaQueryListShim, number>();

export class MediaQueryListShim extends EventTargetShim {
  #last: boolean;
  #handler: ((event: MediaQueryListEventShim) => unknown) | null = null;
  readonly media: string;

  constructor(media: string) {
    super();
    this.media = media.trim().replaceAll(/\s+/g, " ").toLowerCase();
    this.#last = doesMediaMatch(this.media);
  }

  #watch(delta: number): void {
    const count = (watched.get(this) ?? 0) + delta;
    if (count > 0) watched.set(this, count);
    else watched.delete(this);
  }

  get matches(): boolean {
    return doesMediaMatch(this.media);
  }

  get onchange(): ((event: MediaQueryListEventShim) => unknown) | null {
    return this.#handler;
  }

  set onchange(handler: ((event: MediaQueryListEventShim) => unknown) | null) {
    if (handler != null && this.#handler == null) this.#watch(1);
    if (handler == null && this.#handler != null) this.#watch(-1);
    this.#handler = handler;
  }

  override addEventListener(
    ...args: Parameters<EventTargetShim["addEventListener"]>
  ): void {
    if (args[0] === "change" && args[1] != null) this.#watch(1);
    super.addEventListener(...args);
  }

  override removeEventListener(
    ...args: Parameters<EventTargetShim["removeEventListener"]>
  ): void {
    if (args[0] === "change" && args[1] != null) this.#watch(-1);
    super.removeEventListener(...args);
  }

  addListener(
    listener: ((event: MediaQueryListEventShim) => void) | null,
  ): void {
    this.addEventListener("change", listener);
  }

  removeListener(
    listener: ((event: MediaQueryListEventShim) => void) | null,
  ): void {
    this.removeEventListener("change", listener);
  }

  refresh(): void {
    const isMatches = doesMediaMatch(this.media);
    if (isMatches === this.#last) return;
    this.#last = isMatches;
    this.dispatchEvent(
      new MediaQueryListEventShim("change", {
        matches: isMatches,
        media: this.media,
      }),
    );
  }
}

observeEnvironment(() => {
  for (const list of watched.keys()) list.refresh();
});

export function matchMediaShim(media: string): MediaQueryListShim {
  return new MediaQueryListShim(media);
}

type HostNavigator = {
  readonly language: string;
  readonly languages: ReadonlyArray<string>;
  readonly onLine: boolean;
  readonly userAgent: string;
  readonly hardwareConcurrency: number;
  readonly cookieEnabled: boolean;
  readonly clipboard: Pick<Clipboard, "readText" | "writeText">;
  canShare: (data?: ShareData) => boolean;
  share: (data?: ShareData) => Promise<void>;
};

type NativeSharing = {
  clipboard: {
    readText: () => Promise<string | null>;
    writeText: (text: string) => Promise<void>;
  };
  share: (options: {
    text?: string;
    url?: string;
    subject?: string;
  }) => Promise<{ completed: boolean }>;
};

function notAllowed(error: unknown): DOMExceptionShim {
  const reason = error instanceof Error ? error.message : String(error);
  return new DOMExceptionShim(reason, "NotAllowedError");
}

function shareOptions(
  data: ShareData,
): { text?: string; url?: string; subject?: string } | null {
  const { title, text, url, files } = data;
  if (files != null && files.length > 0) return null;
  if (title == null && text == null && url == null) return null;
  let href: string | undefined;
  if (url != null) {
    if (!URL.canParse(url)) return null;
    href = new URL(url).href;
  }
  return { subject: title, text, url: href };
}

export function createNavigator(native?: NativeSharing): HostNavigator {
  const clipboard = platformObject({
    async readText(): Promise<string> {
      if (native == null) throw notAllowed("The clipboard isn't available.");
      try {
        return (await native.clipboard.readText()) ?? "";
      } catch (error) {
        throw notAllowed(error);
      }
    },
    async writeText(text: unknown): Promise<void> {
      if (native == null) throw notAllowed("The clipboard isn't available.");
      try {
        await native.clipboard.writeText(String(text));
      } catch (error) {
        throw notAllowed(error);
      }
    },
  });
  return platformObject({
    clipboard,
    canShare(data: ShareData = {}): boolean {
      return shareOptions(data) != null;
    },
    async share(data: ShareData = {}): Promise<void> {
      const options = shareOptions(data);
      if (options == null)
        throw new TypeError(
          "navigator.share needs a title, text, or a valid URL, and can't share files.",
        );
      if (native == null) throw notAllowed("Sharing isn't available.");
      let isCompleted: boolean;
      try {
        ({ completed: isCompleted } = await native.share(options));
      } catch (error) {
        throw notAllowed(error);
      }
      if (!isCompleted)
        throw new DOMExceptionShim(
          "The user canceled the share.",
          "AbortError",
        );
    },
    get language(): string {
      return environment.languages[0] ?? "en-US";
    },
    get languages(): ReadonlyArray<string> {
      return Object.freeze([...environment.languages]);
    },
    get onLine(): boolean {
      return environment.onLine;
    },
    get userAgent(): string {
      return environment.userAgent;
    },
    get hardwareConcurrency(): number {
      return environment.processors;
    },
    get cookieEnabled(): boolean {
      return true;
    },
  });
}
