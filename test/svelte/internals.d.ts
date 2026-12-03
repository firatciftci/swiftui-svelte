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
