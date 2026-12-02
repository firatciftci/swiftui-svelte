import { raf as svelteRaf } from "svelte/internal/client";
import { assert } from "vitest";
import { flushSync } from "./svelte.ts";

export function test<Config>(config: Config): Config {
  return config;
}

export function assert_ok(value: unknown): asserts value {
  assert.isTrue(Boolean(value), `Expected truthy value, got ${String(value)}`);
}

export function ok(value: unknown): asserts value {
  assert.isTrue(Boolean(value), `Expected truthy value, got ${String(value)}`);
}

export const async_mode = true;

export function create_deferred(): {
  promise: Promise<unknown>;
  resolve: (value?: unknown) => void;
  reject: (reason?: unknown) => void;
} {
  const { promise, resolve, reject } = Promise.withResolvers<unknown>();
  return { promise, resolve, reject };
}

export function normalise_inspect_logs(logs: Array<unknown>): Array<unknown> {
  const normalised: Array<unknown> = [];
  for (const log of logs) {
    if (log === "stack trace") continue;
    if (log instanceof Error) {
      const line = log.stack
        ?.trim()
        .split("\n")
        .filter((candidate) => !candidate.includes("at Module.get_stack"))[1];
      const match = line == null ? null : /(at .+) /.exec(line);
      if (match?.[1] != null) normalised.push(match[1]);
    } else normalised.push(log);
  }
  return normalised;
}

export function normalise_trace_logs(
  logs: Array<unknown>,
): Array<{ log: unknown; highlighted?: boolean }> {
  const normalised: Array<{ log: unknown; highlighted?: boolean }> = [];
  const pending = [...logs];
  while (pending.length > 0) {
    const log = pending.shift();
    if (log instanceof Error) continue;
    if (typeof log === "string" && log.includes("%c")) {
      const parts = log.split("%c");
      const first = (parts.shift() ?? "").trim();
      if (first !== "") normalised.push({ log: first });
      for (const part of parts) {
        const text = part.trim();
        const style = pending.shift();
        if (!/\(.+ms\)/.test(text))
          normalised.push({
            log: text,
            highlighted: style === "color: CornflowerBlue; font-weight: bold",
          });
      }
    } else normalised.push({ log });
  }
  return normalised;
}

const ticks = new Set<(time: number) => void>();

export const raf = {
  time: 0,
  tick(time: number): void {
    raf.time = time;
    flushSync();
    for (const tick of ticks) tick(raf.time);
  },
  reset(): void {
    raf.time = 0;
    ticks.clear();
    svelteRaf.tick = (callback: (time: number) => void) => {
      ticks.add(callback);
      return 0;
    };
    svelteRaf.now = () => raf.time;
    svelteRaf.tasks.clear();
  },
};
