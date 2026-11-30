import { expect, it, vi } from "vitest";
import { updated } from "@sveltenative/swiftui/kit/state";

const answers = [false, true];

it("reports a newer bundle once the host finds one", async () => {
  vi.stubGlobal("__nativeModules", () => JSON.stringify({}));
  vi.stubGlobal(
    "__nativeCall",
    (id: number, module: string, method: string) => {
      if (module !== "bundle" || method !== "isUpdated") return;
      const isNewer = answers.shift() ?? false;
      queueMicrotask(() => {
        globalThis.__svelteNativeReply(id, null, JSON.stringify(isNewer), []);
      });
    },
  );
  expect(updated.current).toBe(false);
  await expect(updated.check()).resolves.toBe(false);
  expect(updated.current).toBe(false);
  await expect(updated.check()).resolves.toBe(true);
  expect(updated.current).toBe(true);
  await expect(updated.check()).resolves.toBe(true);
});
