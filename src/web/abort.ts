import {
  DOMExceptionShim,
  EventShim,
  EventTargetShim,
  hasListeners,
} from "./events.ts";
import { platformObject } from "./platform.ts";

const reasons = new WeakMap<AbortSignalShim, unknown>();
const constructing = Symbol("constructing");
const timers = new FinalizationRegistry<ReturnType<typeof setTimeout>>((id) => {
  clearTimeout(id);
});
type Anchor = { signal?: AbortSignalShim };
type Dependent = { ref: WeakRef<AbortSignalShim>; anchor: Anchor };

const anchors = new WeakMap<AbortSignalShim, Anchor>();
const released = new FinalizationRegistry<() => void>((forget) => forget());
const handlers = new WeakMap<
  AbortSignalShim,
  (this: AbortSignalShim, event: EventShim) => unknown
>();

function hold(signal: AbortSignalShim): void {
  const anchor = anchors.get(signal);
  if (anchor == null) return;
  const isListened =
    !reasons.has(signal) &&
    (handlers.has(signal) || hasListeners(signal, "abort"));
  anchor.signal = isListened ? signal : undefined;
}

const dependents = new WeakMap<AbortSignalShim, Set<Dependent>>();
const sourcesOf = new WeakMap<AbortSignalShim, Array<AbortSignalShim>>();

function abort(signal: AbortSignalShim, reason: unknown): void {
  if (reasons.has(signal)) return;
  reasons.set(
    signal,
    reason === undefined
      ? new DOMExceptionShim("The operation was aborted.", "AbortError")
      : reason,
  );
  const following: Array<AbortSignalShim> = [];
  const waiting = dependents.get(signal) ?? [];
  for (const { ref } of waiting) {
    const dependent = ref.deref();
    if (dependent == null || reasons.has(dependent)) continue;
    reasons.set(dependent, reasons.get(signal));
    following.push(dependent);
  }
  dependents.delete(signal);
  for (const target of [signal, ...following]) {
    const anchor = anchors.get(target);
    if (anchor != null) anchor.signal = undefined;
    sourcesOf.delete(target);
    target.dispatchEvent(new EventShim("abort"));
  }
}

export class AbortSignalShim extends EventTargetShim {
  static abort(reason?: unknown): AbortSignalShim {
    const signal = new AbortSignalShim(constructing);
    abort(signal, reason);
    return signal;
  }

  static timeout(milliseconds: number): AbortSignalShim {
    const signal = new AbortSignalShim(constructing);
    const anchor: Anchor = {};
    const target = new WeakRef(signal);
    const id = setTimeout(() => {
      const live = anchor.signal ?? target.deref();
      if (live == null) return;
      abort(
        live,
        new DOMExceptionShim("The operation timed out.", "TimeoutError"),
      );
    }, milliseconds);
    anchors.set(signal, anchor);
    timers.register(signal, id);
    return signal;
  }

  static any(
    signals: Iterable<AbortSignal | AbortSignalShim>,
  ): AbortSignalShim {
    const combined = new AbortSignalShim(constructing);
    const given = [...signals];
    const done = given.find((source) => source.aborted);
    if (done != null) {
      abort(combined, done.reason);
      return combined;
    }
    const anchor: Anchor = {};
    const dependent: Dependent = { ref: new WeakRef(combined), anchor };
    const sources = new Set<AbortSignalShim>();
    for (const source of given) {
      if (!(source instanceof this)) {
        const target = dependent.ref;
        source.addEventListener(
          "abort",
          () => {
            const signal = anchor.signal ?? target.deref();
            if (signal != null) abort(signal, source.reason);
          },
          { once: true },
        );
        continue;
      }
      const roots = sourcesOf.get(source) ?? [source];
      for (const root of roots) sources.add(root);
    }
    for (const source of sources) {
      let set = dependents.get(source);
      if (set == null) {
        set = new Set();
        dependents.set(source, set);
      }
      set.add(dependent);
    }
    anchors.set(combined, anchor);
    sourcesOf.set(combined, [...sources]);
    const entry = new WeakRef(dependent);
    const refs = Array.from(sources, (source) => new WeakRef(source));
    released.register(combined, () => {
      const stale = entry.deref();
      if (stale == null) return;
      for (const root of refs) {
        const source = root.deref();
        if (source != null) dependents.get(source)?.delete(stale);
      }
    });
    return combined;
  }

  constructor(key?: typeof constructing) {
    super();
    if (key !== constructing) throw new TypeError("Illegal constructor");
  }

  get onabort(): ((this: AbortSignalShim, event: EventShim) => unknown) | null {
    return handlers.get(this) ?? null;
  }

  set onabort(
    handler: ((this: AbortSignalShim, event: EventShim) => unknown) | null,
  ) {
    if (handler == null) handlers.delete(this);
    else handlers.set(this, handler);
    hold(this);
  }

  override addEventListener(
    ...[type, ...rest]: Parameters<EventTargetShim["addEventListener"]>
  ): void {
    super.addEventListener(type, ...rest);
    if (type === "abort") hold(this);
  }

  override removeEventListener(
    ...[type, ...rest]: Parameters<EventTargetShim["removeEventListener"]>
  ): void {
    super.removeEventListener(type, ...rest);
    if (type === "abort") hold(this);
  }

  get aborted(): boolean {
    return reasons.has(this);
  }

  get reason(): unknown {
    return reasons.get(this);
  }

  throwIfAborted(): void {
    if (reasons.has(this)) throw reasons.get(this);
  }
}

export class AbortControllerShim {
  static {
    platformObject(this.prototype);
  }

  readonly signal = new AbortSignalShim(constructing);

  abort(reason?: unknown): void {
    abort(this.signal, reason);
  }
}
