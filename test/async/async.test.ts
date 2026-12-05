import { flushSync } from "svelte";
import { afterEach, expect, it } from "vitest";
import {
  byTestId,
  dispatch,
  mountComponent,
  settle,
} from "@sveltenative/core/test-host";
import Loader from "./Loader.svelte";
import Skipped from "./Skipped.svelte";

let unmount: (() => void) | undefined;

afterEach(() => {
  unmount?.();
  unmount = undefined;
});

async function until(isReady: () => boolean): Promise<void> {
  flushSync();
  await settle();
  while (!isReady()) {
    await new Promise((resolve) => setTimeout(resolve, 1));
    flushSync();
    await settle();
  }
}

function text(id: string): string | undefined {
  return byTestId(id)?.children[0]?.text;
}

it("shows a boundary's pending snippet until await in markup resolves", async () => {
  unmount = mountComponent(Loader);
  flushSync();
  await settle();
  expect(text("pending")).toBe("Loading");
  await until(() => byTestId("pending") == null);
  expect(text("value")).toBe("Loaded 1");
  expect(text("doubled")).toBe("2");
  dispatch(byTestId("next"), "click");
  await until(() => text("value") === "Loaded 2" && text("doubled") === "4");
  expect(text("value")).toBe("Loaded 2");
  expect(text("doubled")).toBe("4");
});

it("shows a boundary's failed snippet when an await in markup rejects", async () => {
  unmount = mountComponent(Loader, { fails: true });
  await until(() => text("failed") != null);
  expect(text("failed")).toBe("Offline");
});

it("keeps a branch that a pending batch skips after its anchor is removed", async () => {
  unmount = mountComponent(Skipped);
  flushSync();
  await settle();
  const count = byTestId("count");
  flushSync(() => dispatch(byTestId("show"), "click"));
  await settle();
  expect(text("count")).toBe("0");
  flushSync(() => dispatch(count, "click"));
  await settle();
  expect(text("count")).toBe("1");
});
