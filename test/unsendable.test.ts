import { flushSync } from "svelte";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  byTestId,
  invocations,
  mountComponent,
  reset,
  settle,
} from "./bridge.ts";
import {
  child,
  FailsOnSecondRead,
  resetUnsendable,
  unsendable,
} from "./components/sendable.svelte.ts";
import Unsendable from "./components/Unsendable.svelte";

let unmount: (() => void) | undefined;

async function update(change: () => void): Promise<void> {
  change();
  flushSync();
  await settle();
}

function nested(depth: number): unknown {
  let value: unknown = 1;
  for (let level = 0; level < depth; level++) value = [value];
  return value;
}

beforeEach(() => {
  reset();
  resetUnsendable();
});

afterEach(() => {
  unmount?.();
  unmount = undefined;
  vi.restoreAllMocks();
  vi.useRealTimers();
});

describe("attribute values that can't be sent", () => {
  it("leaves out a value that refers to itself and keeps committing", async () => {
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    const cyclic: Record<string, unknown> = { name: "loop" };
    cyclic.self = cyclic;
    unsendable.attributes = { cyclic };
    unsendable.show = true;
    unmount = mountComponent(Unsendable);
    flushSync();
    const measured = child.measure();
    await settle();
    expect(byTestId("holder")?.attributes.has("cyclic")).toBe(false);
    const request = invocations.find(({ method }) => method === "measure");
    expect(request).toMatchObject({ id: byTestId("child")?.id, known: true });
    globalThis.__svelteReply(Number(request?.options.request), null);
    await expect(measured).resolves.toBeNull();
    expect(warn).toHaveBeenCalledWith(
      expect.stringContaining("<vstack> cyclic isn't sent to the app"),
    );
    await update(() => (unsendable.label = "after"));
    expect(byTestId("label")?.children[0]?.text).toBe("after");
  });

  it("leaves out a value nested more than 512 levels deep", async () => {
    vi.spyOn(console, "warn").mockImplementation(() => {});
    unmount = mountComponent(Unsendable);
    flushSync();
    await settle();
    await update(
      () =>
        (unsendable.attributes = { deep: nested(513), shallow: nested(512) }),
    );
    expect(byTestId("holder")?.attributes.has("deep")).toBe(false);
    expect(byTestId("holder")?.attributes.get("shallow")).toEqual(nested(512));
  });

  it("drops a batch that fails to serialize without losing step with the host", async () => {
    vi.useFakeTimers({ toFake: ["setTimeout"] });
    unmount = mountComponent(Unsendable);
    flushSync();
    await settle();
    const committed = invocations.length;
    unsendable.attributes = { fresh: new FailsOnSecondRead() };
    unsendable.show = true;
    flushSync();
    const measured = child.measure();
    await settle();
    await expect(measured).resolves.toBeNull();
    expect(invocations).toHaveLength(committed);
    expect(() => vi.runOnlyPendingTimers()).toThrow("read twice");
    expect(byTestId("child")).toBeUndefined();

    await update(() => {
      unsendable.attributes = { fresh: 5 };
      unsendable.label = "after";
    });
    expect(byTestId("holder")?.attributes.get("fresh")).toBe(5);
    expect(byTestId("label")?.children[0]?.text).toBe("after");
    await update(() => (unsendable.show = false));
    await update(() => (unsendable.show = true));
    expect(byTestId("child")?.children[0]?.text).toBe("child");
  });
});
