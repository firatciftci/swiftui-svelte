import { isHermes } from "./web/es.ts";
import "./web/install.ts";
import "./app.ts";

const resolved = Promise.resolve();
globalThis.queueMicrotask ??= (task) =>
  void resolved.then(() => {
    try {
      task();
    } catch (error) {
      reportError(error);
    }
  });

if (typeof requestAnimationFrame === "undefined") {
  let callbacks = new Map<number, FrameRequestCallback>();
  let nextFrameId = 1;
  globalThis.__svelteFrame = (time) => {
    const due = callbacks;
    callbacks = new Map();
    for (const callback of due.values()) {
      try {
        callback(time);
      } catch (error) {
        reportError(error);
      }
    }
  };
  globalThis.requestAnimationFrame = (callback) => {
    if (callbacks.size === 0) __nativeRequestFrame();
    const id = nextFrameId++;
    callbacks.set(id, callback);
    return id;
  };
  globalThis.cancelAnimationFrame = (id) => void callbacks.delete(id);
}

function format(value: unknown): string {
  if (typeof value === "string") return value;
  if (value instanceof Error) {
    const heading = String(value);
    const stack = value.stack ?? "";
    if (stack === "") return heading;
    return stack.startsWith(heading) ? stack : `${heading}\n${stack}`;
  }
  try {
    return JSON.stringify(value) ?? String(value);
  } catch {
    return String(value);
  }
}

if (typeof __nativeLog === "function") {
  if (isHermes) globalThis.console ??= {} as Console;
  for (const level of ["log", "info", "warn", "error", "debug"] as const) {
    console[level] = (...args: Array<unknown>) =>
      __nativeLog(level, args.map((arg) => format(arg)).join(" "));
  }
}
