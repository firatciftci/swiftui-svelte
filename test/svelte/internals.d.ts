declare module "svelte/internal/client" {
  export function proxy<T>(value: T): T;
  export const raf: {
    tick: (callback: (time: number) => void) => number;
    now: () => number;
    tasks: Set<unknown>;
  };
}

declare module "svelte/src/utils.js" {
  export function is_boolean_attribute(name: string): boolean;
}

declare module "svelte/src/internal/client/custom-renderer/state.js" {
  export function push_renderer(renderer: unknown): unknown;
  export function pop_renderer(previous: unknown): void;
}

declare module "svelte/src/internal/client/reactivity/batch.js" {
  export function clear(): void;
}
