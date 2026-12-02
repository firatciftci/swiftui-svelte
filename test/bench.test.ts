import { existsSync } from "node:fs";
import { flushSync } from "svelte";
import { describe, expect, it } from "vitest";
import { measure, names, operations } from "./bench.ts";
import { mountComponent, settle } from "./bridge.ts";
import Table from "./components/Table.svelte";
import { benchmark, jsc } from "./jsc/run.ts";

const budgets: Record<number, Record<(typeof names)[number], number>> = {
  1000: { create: 1004, update: 100, swap: 2, reverse: 999, clear: 1000 },
  10_000: {
    create: 10_004,
    update: 1000,
    swap: 2,
    reverse: 9999,
    clear: 10_000,
  },
};

describe("benchmarks", () => {
  for (const [count, budget] of Object.entries(budgets)) {
    it(`keeps ${count} rows within the op budget`, async () => {
      const stop = mountComponent(Table);
      flushSync();
      await settle();
      for (const name of names) {
        const result = await measure(() => operations[name](Number(count)));
        expect
          .soft(result.ops, `${name} ops`)
          .toBeLessThanOrEqual(budget[name]);
      }
      stop();
    }, 120_000);
  }
});

const retainedBudget = 160;
const rowBudgets: Record<string, number> = {
  "each-empty": 630,
  "txt-static": 900,
  txt: 1590,
  "vstack-txt": 1710,
  attrs: 2100,
  class: 1800,
  snippet: 1730,
  pass: 3680,
  props: 3680,
  "hover-plain": 4180,
  hover: 5200,
  button: 2100,
  table: 4160,
};

describe.skipIf(!existsSync(jsc))(
  "rows in JavaScriptCore without the JIT",
  () => {
    it("keeps every row shape within its memory budget", async () => {
      const report = await benchmark();
      for (const [shape, bytes] of Object.entries(rowBudgets)) {
        const sample = report[shape];
        expect(sample, shape).toBeDefined();
        if (sample == null) continue;
        expect
          .soft(sample.bytes, `${shape} bytes per row`)
          .toBeLessThanOrEqual(bytes);
        expect
          .soft(sample.retained, `${shape} bytes per row after unmounting`)
          .toBeLessThanOrEqual(retainedBudget);
      }
    }, 300_000);
  },
);
