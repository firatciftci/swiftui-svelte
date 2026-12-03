declare module "svelte/internal/client" {
  type TransitionManager = {
    is_global: boolean;
    in: () => void;
    out: (callback?: () => void) => void;
    stop: () => void;
  };
  type AnimationManager = {
    measure: () => void;
    apply: () => void;
    fix: () => void;
    unfix: () => void;
  };
  export type Effect = {
    f: number;
    parent: Effect | null;
    nodes: {
      t: Array<TransitionManager> | null;
      a: AnimationManager | null;
    } | null;
  };
  export function proxy<T>(value: T): T;
  export const raf: {
    tick: (callback: (time: number) => void) => number;
    now: () => number;
    tasks: Set<unknown>;
  };
  export const active_effect: Effect | null;
  export const should_intro: boolean;
  export const BLOCK_EFFECT: number;
  export const EFFECT_TRANSPARENT: number;
  export const REACTION_RAN: number;
  export function queue_micro_task(callback: () => void): void;
  export function without_reactive_context<T>(callback: () => T): T;
  export function loop(shouldContinue: (now: number) => boolean): {
    abort: () => void;
  };
}
