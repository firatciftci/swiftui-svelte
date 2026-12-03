import { flushSync as flush, tick as wait } from "svelte";
import { commit } from "./host.ts";

export * from "svelte";

export function drain(): void {
  flush();
  commit();
}

export function flushSync<T = void>(fn?: () => T): T {
  const result = flush(fn);
  commit();
  return result;
}

export async function tick(): Promise<void> {
  await wait();
  drain();
}
