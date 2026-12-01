import { flushSync } from "svelte";
import { afterEach, beforeEach, expect, it } from "vitest";
import { stats } from "@sveltenative/swiftui";
import { registerClasses } from "@sveltenative/swiftui/renderer";
import { find, mountComponent, reset, settle } from "./bridge.ts";
import Classes from "./components/Classes.svelte";

const table = {
  tokens: {
    "md:p-2": [{ order: 1, when: [">=768"], attrs: { padding: 8 } }],
    "pt-safe": [
      {
        order: 2,
        dynamic: true,
        attrs: { padding: { top: { op: "insetTop", args: [] } } },
      },
    ],
  },
  statics: {},
  breakpoints: [768],
};

let unmount: (() => void) | undefined;

async function environment(changes: Record<string, unknown>): Promise<void> {
  globalThis.__svelteEnvironment(JSON.stringify(changes));
  flushSync();
  await settle();
}

beforeEach(async () => {
  reset();
  registerClasses(table);
  await environment({
    viewportWidth: 800,
    safeAreaInsets: { top: 0, leading: 0, bottom: 0, trailing: 0 },
  });
});

afterEach(async () => {
  unmount?.();
  unmount = undefined;
  registerClasses({ tokens: {}, statics: {}, breakpoints: [] });
  await environment({
    viewportWidth: 0,
    safeAreaInsets: { top: 0, leading: 0, bottom: 0, trailing: 0 },
  });
});

it("doesn't resolve classes again on a resize that stays inside a breakpoint", async () => {
  unmount = mountComponent(Classes, { className: "md:p-2" });
  flushSync();
  await settle();
  const before = stats.classResolves;
  await environment({ viewportWidth: 900 });
  expect(stats.classResolves).toBe(before);
  await environment({ viewportWidth: 700 });
  expect(stats.classResolves).toBe(before + 1);
  expect(find("vstack")?.attributes.has("padding")).toBe(false);
});

it("resolves classes that read the safe area again when it changes", async () => {
  unmount = mountComponent(Classes, { className: "pt-safe" });
  flushSync();
  await settle();
  const before = stats.classResolves;
  await environment({ viewportWidth: 900 });
  expect(stats.classResolves).toBe(before);
  await environment({
    safeAreaInsets: { top: 44, leading: 0, bottom: 0, trailing: 0 },
  });
  expect(find("vstack")?.attributes.get("padding")).toEqual({ top: 44 });
});
