import { flushSync } from "svelte";
import { stats } from "@sveltenative/swiftui";
import { settle } from "./bridge.ts";
import {
  clear,
  create,
  reverse,
  swap,
  update,
} from "./components/bench.svelte.ts";

export const operations = {
  create,
  update,
  swap,
  reverse,
  clear,
} satisfies Record<string, (count: number) => void>;

export const names = ["create", "update", "swap", "reverse", "clear"] as const;

export async function measure(
  change: () => void,
): Promise<{ ops: number; ms: number }> {
  const before = stats.ops;
  const start = performance.now();
  flushSync(change);
  await settle();
  return { ops: stats.ops - before, ms: performance.now() - start };
}
