import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import type { BatchResult } from "@sveltenative/swiftui/test-host";
import { protocol } from "@sveltenative/swiftui";
import {
  applyBatch,
  latestRoot,
  native,
  restart,
  serialize,
} from "./bridge.ts";

type Fixture = {
  protocol: number;
  cases: Array<{
    label: string;
    rule: string;
    batches: Array<{ commit: string; result: BatchResult }>;
    tree: string;
  }>;
};

const fixture = JSON.parse(
  readFileSync(
    path.resolve(import.meta.dirname, "../conformance/batches.json"),
    "utf8",
  ),
) as Fixture;

describe("conformance/batches.json", () => {
  it("covers the protocol that the mirror host implements", () => {
    expect(fixture.protocol).toBe(protocol);
    expect(fixture.cases.length).toBeGreaterThan(20);
  });

  it.each(fixture.cases.map((entry) => [entry.label, entry] as const))(
    "%s",
    (_, { batches, rule, tree }) => {
      restart();
      for (const [index, batch] of batches.entries()) {
        const result = applyBatch(batch.commit);
        expect(result, `batch ${index} (${rule})`).toBe(batch.result);
        if (result === "malformed") expect(native.error).not.toBeNull();
      }
      expect(serialize(latestRoot()), rule).toBe(tree);
    },
  );
});
