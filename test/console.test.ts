import { afterEach, expect, it, vi } from "vitest";

const methods = { ...console };

afterEach(() => {
  Object.assign(console, methods);
});

it("logs an error's message before its stack, which JavaScriptCore leaves out", async () => {
  const log = vi.fn<(level: string, message: string) => void>();
  vi.stubGlobal("__nativeLog", log);
  vi.resetModules();
  await import("@sveltenative/swiftui/host");
  const thrown = new Error("Broken on purpose");
  Object.defineProperty(thrown, "stack", {
    value: "load@file:///app/app.js:1:200\nglobal code@file:///app/app.js:1:10",
  });
  console.warn("Load failed:", thrown);
  const bare = new Error("No stack");
  Object.defineProperty(bare, "stack", { value: "" });
  console.warn(bare);
  const native = new TypeError("Already prefixed");
  console.warn(native);
  expect(log.mock.calls).toEqual([
    [
      "warn",
      "Load failed: Error: Broken on purpose\nload@file:///app/app.js:1:200\nglobal code@file:///app/app.js:1:10",
    ],
    ["warn", "Error: No stack"],
    ["warn", native.stack],
  ]);
});
