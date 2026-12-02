import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import type { BatchResult } from "@sveltenative/swiftui/test-host";
import { protocol } from "@sveltenative/swiftui";
import {
  applyBatch,
  holdEvent,
  latestRoot,
  native,
  nodeWithID,
  restart,
  serialize,
  showSnapshot,
} from "./bridge.ts";

type Event = [id: number, type: string];

type Fixture = {
  protocol: number;
  cases: Array<{
    label: string;
    rule: string;
    snapshot?: { mount: number; commit: string };
    held?: Array<Event>;
    batches: Array<{ commit: string; result: BatchResult }>;
    kept?: Array<number>;
    delivered?: Array<Event>;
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
    (_, { snapshot, held, batches, kept, delivered, rule, tree }) => {
      restart();
      if (snapshot != null) showSnapshot(snapshot.commit, snapshot.mount);
      const ids = Array.from({ length: 64 }, (_, index) => index + 1);
      const before = ids.map((id) => nodeWithID(id));
      const events = held ?? [];
      for (const [id, type] of events) holdEvent(id, type);
      for (const [index, batch] of batches.entries()) {
        const result = applyBatch(batch.commit);
        expect(result, `batch ${index} (${rule})`).toBe(batch.result);
        if (result === "malformed") expect(native.error).not.toBeNull();
      }
      expect(serialize(latestRoot()), rule).toBe(tree);
      if (kept != null) {
        const survivors = ids.filter((id) => {
          const node = nodeWithID(id);
          return node != null && node === before[id - 1];
        });
        expect(survivors, rule).toEqual(kept);
      }
      expect(native.delivered, rule).toEqual(delivered ?? []);
    },
  );
});
