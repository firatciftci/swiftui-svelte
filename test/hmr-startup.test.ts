import { existsSync, statSync } from "node:fs";
import path from "node:path";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import type { App } from "./hmr-harness.ts";
import { edit, label, startApp, until } from "./hmr-harness.ts";

describe("hot module replacement after a failed start", () => {
  let app: App;
  let restore = "";

  beforeAll(async () => {
    app = await startApp(async (root) => {
      restore = await edit(path.join(root, "src", "Label.svelte"), (source) =>
        source.replace("</txt>", "</txt"),
      );
    });
  }, 60_000);

  afterAll(async () => {
    await app.close();
  });

  it("reports the error and reloads the app once the file is fixed", async () => {
    const error = await until(() => app.errors[0]);
    expect(error.message).toContain("Label.svelte");
    expect(label()).toBeUndefined();
    await until(() => (existsSync(app.outFile) ? true : null));
    const before = statSync(app.outFile).mtimeMs;
    await edit(path.join(app.root, "src", "Label.svelte"), () => restore);
    await until(() => (statSync(app.outFile).mtimeMs > before ? true : null));
  }, 30_000);
});
