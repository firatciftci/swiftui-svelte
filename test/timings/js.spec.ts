import { existsSync, mkdirSync, writeFileSync } from "node:fs";
import path from "node:path";
import process from "node:process";
import { flushSync } from "svelte";
import { expect, it } from "vitest";
import { measure, names, operations } from "../bench.ts";
import { mountComponent, settle } from "../bridge.ts";
import Table from "../components/Table.svelte";
import { benchmark, jsc } from "../jsc/run.ts";

const timings: Record<string, number> = {};

it("times row operations in Node", async () => {
  for (const count of [1000, 10_000]) {
    const stop = mountComponent(Table);
    flushSync();
    await settle();
    for (const name of names) {
      const { ms } = await measure(() => operations[name](count));
      timings[`js ${name} ${count} rows`] = ms;
    }
    stop();
  }
}, 300_000);

it.skipIf(!existsSync(jsc))(
  "times row shapes in JavaScriptCore without the JIT",
  async () => {
    const report = await benchmark();
    for (const [shape, sample] of Object.entries(report)) {
      for (const phase of ["mount", "update", "swap", "unmount"] as const)
        timings[`jsc ${shape} ${phase}`] = sample[phase];
    }
  },
  300_000,
);

it("writes the timings", () => {
  expect(Object.keys(timings).length).toBeGreaterThan(0);
  const directory = path.resolve(process.env.SVELTENATIVE_TIMINGS ?? "timings");
  mkdirSync(directory, { recursive: true });
  writeFileSync(
    path.join(directory, "js.json"),
    `${JSON.stringify(timings, null, 2)}\n`,
  );
});
