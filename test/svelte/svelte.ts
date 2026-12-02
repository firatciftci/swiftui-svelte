import { flushSync as flush, tick as wait } from "svelte";
import { commitNow } from "../../src/renderer.ts";

export * from "svelte";

export function drain(): void {
  flush();
  commitNow();
}

export function flushSync<T = void>(fn?: () => T): T {
  const result = flush(fn);
  commitNow();
  return result;
}

export async function tick(): Promise<void> {
  await wait();
  drain();
}
