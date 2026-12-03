import type { Component } from "svelte";
import { flushSync } from "svelte";
import type { AnimationOptions, Rect } from "../elements.ts";
import type { Ref } from "../renderer.ts";

export { move } from "../move.ts";
export { protocol } from "../protocol.ts";
export type { Ref } from "../renderer.ts";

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

function elementOf(node: unknown): HTMLElement | null {
  return node instanceof HTMLElement ? node : null;
}

function focusTarget(element: HTMLElement): HTMLElement {
  if (element.matches("input, textarea, select, button, a[href], [tabindex]"))
    return element;
  return (
    element.querySelector<HTMLElement>(
      "input, textarea, select, button, a[href], [tabindex]",
    ) ?? element
  );
}

type Attached = Ref & { node: HTMLElement | null };

export function ref(): Ref {
  const attach = ((node: unknown) => {
    const element = elementOf(node);
    attach.node = element;
    return () => {
      if (attach.node === element) attach.node = null;
    };
  }) as Attached;
  attach.node = null;
  attach.focus = () => {
    if (attach.node != null) focusTarget(attach.node).focus();
  };
  attach.blur = () => {
    if (attach.node != null) focusTarget(attach.node).blur();
  };
  attach.scrollIntoView = (options = {}) => {
    attach.node?.scrollIntoView({
      behavior: options.animated === false ? "instant" : "smooth",
      block: "nearest",
    });
  };
  attach.scrollTo = (
    target: "top" | "bottom" | { x?: number; y?: number },
    options: { animated?: boolean } = {},
  ) => {
    const node = attach.node;
    if (node == null) return;
    const behavior = options.animated === false ? "instant" : "smooth";
    if (target === "top") node.scrollTo({ top: 0, behavior });
    else if (target === "bottom")
      node.scrollTo({ top: node.scrollHeight, behavior });
    else node.scrollTo({ left: target.x, top: target.y, behavior });
  };
  attach.measure = async (): Promise<Rect | null> => {
    const rect = attach.node?.getBoundingClientRect();
    return rect == null
      ? null
      : { x: rect.x, y: rect.y, width: rect.width, height: rect.height };
  };
  return attach;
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
