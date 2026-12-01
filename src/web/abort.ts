import { DOMExceptionShim, EventShim, EventTargetShim } from "./events.ts";
import { platformObject } from "./platform.ts";

const reasons = new WeakMap<AbortSignalShim, unknown>();
const constructing = Symbol("constructing");
const released = new FinalizationRegistry<() => void>((detach) => detach());
const timers = new FinalizationRegistry<ReturnType<typeof setTimeout>>((id) => {
  clearTimeout(id);
});
const anchors = new WeakMap<AbortSignalShim, { signal?: AbortSignalShim }>();
const handlers = new WeakMap<
  AbortSignalShim,
  (this: AbortSignalShim, event: EventShim) => unknown
>();

function hold(signal: AbortSignalShim): void {
  const anchor = anchors.get(signal);
  if (anchor != null && !reasons.has(signal)) anchor.signal = signal;
}

function abort(signal: AbortSignalShim, reason: unknown): void {
  if (reasons.has(signal)) return;
  reasons.set(
    signal,
    reason === undefined
      ? new DOMExceptionShim("The operation was aborted.", "AbortError")
      : reason,
  );
  signal.dispatchEvent(new EventShim("abort"));
}

export class AbortSignalShim extends EventTargetShim {
  static abort(reason?: unknown): AbortSignalShim {
    const signal = new AbortSignalShim(constructing);
    abort(signal, reason);
    return signal;
  }

  static timeout(milliseconds: number): AbortSignalShim {
    const signal = new AbortSignalShim(constructing);
    const anchor: { signal?: AbortSignalShim } = {};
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
    const sources = [...signals];
    const done = sources.find((source) => source.aborted);
    if (done != null) {
      abort(combined, done.reason);
      return combined;
    }
    const target = new WeakRef(combined);
    const listeners: Array<() => void> = [];
    const detach = (): void => {
      for (const [index, source] of sources.entries()) {
        const listener = listeners[index];
        if (listener != null) source.removeEventListener("abort", listener);
      }
    };
    for (const source of sources) {
      const listener = (): void => {
        detach();
        const signal = target.deref();
        if (signal != null) abort(signal, source.reason);
      };
      listeners.push(listener);
      source.addEventListener("abort", listener, { once: true });
    }
    released.register(combined, detach);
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
    if (handler == null) {
      handlers.delete(this);
      return;
    }
    handlers.set(this, handler);
    hold(this);
  }

  override addEventListener(
    ...[type, ...rest]: Parameters<EventTargetShim["addEventListener"]>
  ): void {
    if (type === "abort") hold(this);
    super.addEventListener(type, ...rest);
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
