import { describe, expect, it } from "vitest";
import type { SnapshotNode } from "@sveltenative/swiftui/snapshot";
import type { MirrorNode } from "@sveltenative/swiftui/test-host";
import { opcodes } from "@sveltenative/swiftui/protocol";
import { encodeSnapshotCommit } from "@sveltenative/swiftui/snapshot";
import {
  commits,
  find,
  holdEvent,
  lastMount,
  mountComponent,
  native,
  nodeWithID,
  ops,
  reset,
  serialize,
  showSnapshot,
} from "./bridge.ts";
import Screen from "./prerender/Screen.svelte";

function snapshotOf(node: MirrorNode, offset: number): SnapshotNode {
  return {
    id: node.id + offset,
    name: node.kind === "text" ? null : node.name,
    text: node.text,
    attributes: [...node.attributes],
    children: node.children.map((child) => snapshotOf(child, offset)),
  };
}

function ids(node: MirrorNode): Array<number> {
  return [node.id, ...node.children.flatMap((child) => ids(child))];
}

function operations(): Array<string> {
  return ops.map((op) => op.op).filter((op) => op !== "name");
}

async function macrotask(): Promise<void> {
  await new Promise((resolve) => setTimeout(resolve, 0));
}

async function prerendered(hydrate: number, offset: number): Promise<string> {
  const unmount = mountComponent(Screen, { title: "Hi" }, [], hydrate);
  await macrotask();
  const root = native.roots.get(lastMount());
  if (root == null) throw new Error("the first mount didn't hydrate");
  const commit = encodeSnapshotCommit({
    root: root.id + offset,
    mount: lastMount() + 1,
    children: root.children.map((child) => snapshotOf(child, offset)),
  });
  unmount();
  return commit;
}

describe("hydration", () => {
  it("holds the first batch until a macrotask and sends it as root and adopt operations", async () => {
    reset();
    const unmount = mountComponent(Screen, {}, [], 5_000_000);
    expect(commits).toEqual([]);
    await macrotask();
    expect(operations()).toEqual(["root", "adopt"]);
    expect(ops[0]).toMatchObject({ op: "root", id: 5_000_000 });
    expect(JSON.parse(commits[0] ?? "[]")).toContain(opcodes.adopt);
    unmount();
  });

  it("claims every prerendered node and delivers the events that arrived before hydration", async () => {
    const snapshot = await prerendered(6_000_000, 1_000_000);
    showSnapshot(snapshot, lastMount() + 1);
    const before = native.root;
    if (before == null) throw new Error("the snapshot didn't show");
    expect(serialize(before)).toContain('#text "Hi"');
    const button = find("button", before);
    if (button == null) throw new Error("the snapshot has no button");
    const shown = ids(before).map((id) => nodeWithID(id));
    holdEvent(button.id, "click");
    reset();
    const unmount = mountComponent(Screen, { title: "Hi" }, [], 7_000_000);
    await macrotask();
    expect(operations()).toEqual(["root", "adopt"]);
    expect(native.root).toBe(before);
    expect(ids(before).map((id) => nodeWithID(id))).toEqual(shown);
    expect(native.delivered).toEqual([[button.id, "click"]]);
    for (const [id, type] of native.delivered)
      globalThis.__svelteDispatch(id, type, null);
    await macrotask();
    expect(serialize(native.root)).toContain('#text "Tapped 1"');
    unmount();
  });

  it("builds fresh nodes and drops held events when the snapshot's IDs don't match", async () => {
    const snapshot = await prerendered(8_000_000, 500_000);
    showSnapshot(snapshot, lastMount() + 1);
    const before = native.root;
    const button = find("button", before);
    if (before == null || button == null)
      throw new Error("the snapshot didn't show");
    holdEvent(button.id, "click");
    const unmount = mountComponent(Screen, { title: "Hi" }, [], 9_000_000);
    await macrotask();
    expect(nodeWithID(button.id)).toBeUndefined();
    expect(native.delivered).toEqual([]);
    expect(serialize(native.root)).toContain('#text "Tapped 0"');
    unmount();
  });
});
