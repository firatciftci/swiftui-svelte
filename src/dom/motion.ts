import type { TransitionConfig } from "svelte/transition";
import { cubicOut } from "svelte/easing";

function duration(): number {
  return matchMedia("(prefers-reduced-motion: reduce)").matches ? 0 : 350;
}

export function slide(_node: Element): TransitionConfig {
  return {
    duration: duration(),
    easing: cubicOut,
    css: (t) => `transform: translateX(${String((1 - t) * 100)}%);`,
  };
}
