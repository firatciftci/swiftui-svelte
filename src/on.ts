import { createEventDispatcher } from "svelte";

type Handler = (this: unknown, event: Event) => unknown;
type Entry = [handler: unknown, modifiers: string, key: number];

const forwarding: { event: Event | null; self: unknown } = {
  event: null,
  self: undefined,
};

const fired = new WeakMap<object, Set<number>>();

function firedOn(target: object | null, own: Set<number>): Set<number> {
  if (target == null) return own;
  const keys = fired.get(target) ?? new Set<number>();
  fired.set(target, keys);
  return keys;
}

function handlerOf(candidate: unknown): Handler | undefined {
  const values: ReadonlyArray<unknown> = Array.isArray(candidate)
    ? candidate
    : [candidate];
  const handler = values.findLast((value) => typeof value === "function");
  return typeof handler === "function" ? (handler as Handler) : undefined;
}

function isSkipped(
  event: Event,
  modifiers: string,
  key: number,
  own: Set<number>,
): boolean {
  if (modifiers.includes("self") && event.target !== event.currentTarget)
    return true;
  if (modifiers.includes("trusted") && !event.isTrusted) return true;
  if (!modifiers.includes("once")) return false;
  const keys = firedOn(event.currentTarget, own);
  if (keys.has(key)) return true;
  keys.add(key);
  return false;
}

function applyModifiers(event: Event, modifiers: string): void {
  if (modifiers.includes("preventDefault")) event.preventDefault();
  if (modifiers.includes("stopPropagation")) event.stopPropagation();
  if (modifiers.includes("stopImmediatePropagation"))
    event.stopImmediatePropagation();
}

function watchImmediateStop(event: Event): {
  isStopped: () => boolean;
  restore: () => void;
} {
  const state = { isStopped: false };
  const stop = event.stopImmediatePropagation.bind(event);
  const outer = Object.getOwnPropertyDescriptor(
    event,
    "stopImmediatePropagation",
  );
  Object.defineProperty(event, "stopImmediatePropagation", {
    configurable: true,
    value: () => {
      state.isStopped = true;
      stop();
    },
  });
  return {
    isStopped: () => state.isStopped,
    restore: () => {
      if (outer == null)
        Reflect.deleteProperty(event, "stopImmediatePropagation");
      else Object.defineProperty(event, "stopImmediatePropagation", outer);
    },
  };
}

export function on(...entries: Array<Entry>): Handler {
  const own = new Set<number>();
  return function (this: unknown, event: Event): void {
    const self = forwarding.event === event ? forwarding.self : this;
    const watch = watchImmediateStop(event);
    try {
      for (const [candidate, modifiers, key] of entries) {
        if (watch.isStopped()) return;
        const handler = handlerOf(candidate);
        if (handler == null || isSkipped(event, modifiers, key, own)) continue;
        applyModifiers(event, modifiers);
        handler.call(self, event);
      }
    } finally {
      watch.restore();
    }
  };
}

export function forwarder(): Handler {
  const component = { dispatch: createEventDispatcher() };
  return function (this: unknown, event: Event): void {
    const outer = { ...forwarding };
    const { CustomEvent } = globalThis;
    Object.assign(forwarding, { event, self: this });
    Reflect.set(
      globalThis,
      "CustomEvent",
      new Proxy(CustomEvent, {
        construct: () => {
          Reflect.set(globalThis, "CustomEvent", CustomEvent);
          return event;
        },
      }),
    );
    try {
      component.dispatch(event.type);
    } finally {
      Reflect.set(globalThis, "CustomEvent", CustomEvent);
      Object.assign(forwarding, outer);
    }
  };
}
