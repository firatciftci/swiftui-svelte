import type { Attachment } from "svelte/attachments";
import { untrack } from "svelte";

export type ThisBinding = {
  get: (...parts: Array<unknown>) => unknown;
  set: (element: Element | null, ...parts: Array<unknown>) => void;
  parts?: () => Array<unknown>;
};

export function bindThis(binding: ThisBinding | undefined): Attachment {
  return (element) => {
    if (binding == null) return;
    let parts: Array<unknown> | undefined;
    $effect.pre(() => {
      const previous = parts;
      const current = binding.parts?.() ?? [];
      parts = current;
      untrack(() => {
        if (binding.get(...current) === element) return;
        binding.set(element, ...current);
        if (previous != null && binding.get(...previous) === element)
          binding.set(null, ...previous);
      });
    });
    return () => {
      queueMicrotask(() => {
        if (parts != null && binding.get(...parts) === element)
          binding.set(null, ...parts);
      });
    };
  };
}
