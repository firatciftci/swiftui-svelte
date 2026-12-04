import type { Component } from "svelte";
import { flushSync } from "svelte";
import type { AnimationOptions } from "../elements.ts";

export { move } from "../move.ts";
export { protocol } from "../protocol.ts";
export { attachSignal } from "./signals.ts";

const components = new Map<string, Component<never>>();

export const stats = {
  live: 0,
  commits: 0,
  ops: 0,
  bytes: 0,
  serializeMs: 0,
  nativeMs: 0,
  lastCommitEnd: 0,
  classResolves: 0,
};

export function appComponent(name = "default"): Component<never> | undefined {
  return components.get(name);
}

export function mountApp(
  app: Component<never> | Record<string, Component<never>>,
): void {
  if (typeof app === "function") components.set("default", app);
  else
    for (const [name, component] of Object.entries(app))
      components.set(name, component);
}

export function withAnimation<T>(
  fn: () => T,
  _animation: AnimationOptions = true,
  oncomplete?: () => void,
): T | undefined {
  const result = flushSync(fn);
  if (oncomplete != null) requestAnimationFrame(() => oncomplete());
  return result;
}
