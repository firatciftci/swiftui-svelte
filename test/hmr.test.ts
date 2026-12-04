import { existsSync, readFileSync, statSync } from "node:fs";
import path from "node:path";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import type { App } from "./hmr-harness.ts";
import { byTestId, dispatch, settle } from "./bridge.ts";
import { edit, label, repository, startApp, until } from "./hmr-harness.ts";

describe("hot module replacement", () => {
  let app: App;
  let labelFile = "";

  beforeAll(async () => {
    app = await startApp();
    labelFile = path.join(app.root, "src", "Label.svelte");
    expect(app.errors).toEqual([]);
    await settle();
  }, 60_000);

  afterAll(async () => {
    await app.close();
  });

  it("writes a dev bundle that runs the app from the dev server", async () => {
    const bundle = await until(() => {
      const text = existsSync(app.outFile)
        ? readFileSync(app.outFile, "utf8")
        : "";
      return text.includes(app.endpoint) ? text : null;
    });
    expect(bundle).toContain(app.endpoint);
    expect(bundle).toContain('"/src/main.ts"');
    expect(bundle).toContain("swiftui://svelte/internal/client");
    expect(bundle).not.toContain("createRequire(");
    expect(bundle.replaceAll(repository, "").length).toBeLessThan(1_275_000);
    const loaded = [
      ...(app.server.environments.native?.moduleGraph.idToModuleMap.keys() ??
        []),
    ];
    expect(loaded).toContain(labelFile);
    const outside = loaded.filter(
      (id) => id.includes("/node_modules/") || id.startsWith(repository),
    );
    expect(outside).toHaveLength(1);
    expect(outside[0]).toMatch(
      /\/node_modules\/\.vite\/deps_native\/greeting\.js/,
    );
  }, 30_000);

  it("swaps an edited component and keeps its parent's state", async () => {
    expect(byTestId("greeting")?.children[0]?.text).toBe("Hello, HMR");
    expect(label()).toBe("Count: 0");
    dispatch(byTestId("increment"), "click");
    dispatch(byTestId("increment"), "click");
    await settle();
    expect(label()).toBe("Count: 2");
    await edit(labelFile, (source) => source.replace("Count:", "Total:"));
    await until(() => (label() === "Total: 2" ? true : null));
    expect(app.errors).toEqual([]);
    expect(app.recoveries()).toBe(0);
  }, 30_000);

  it("swaps a component that mounted after the app started", async () => {
    dispatch(byTestId("details"), "click");
    await settle();
    expect(byTestId("details-screen")?.attributes.get("title")).toBe("Details");
    await edit(path.join(app.root, "src", "Details.svelte"), (source) =>
      source.replace('title="Details"', 'title="More"'),
    );
    await until(() =>
      byTestId("details-screen")?.attributes.get("title") === "More"
        ? true
        : null,
    );
    expect(label()).toBe("Total: 2");
  }, 30_000);

  it("reports a syntax error and recovers when it's fixed", async () => {
    const fixed = await edit(labelFile, (source) =>
      source.replace("</p>", "</p"),
    );
    const error = await until(() => app.errors[0]);
    expect(error.message).toMatch(/^Expected token >/);
    expect(error.stack).toBe(`@${labelFile}:5:35`);
    expect(label()).toBe("Total: 2");
    await edit(labelFile, () => fixed.replace("Total:", "Sum:"));
    await until(() => (label() === "Sum: 2" ? true : null));
    await until(() => (app.recoveries() === 1 ? true : null));
    expect(app.errors).toHaveLength(1);
  }, 30_000);

  it("applies a class that the edit uses for the first time", async () => {
    expect(byTestId("label")?.attributes.has("padding")).toBe(false);
    await edit(labelFile, (source) =>
      source.replace('testid="label"', 'testid="label" class="p-4"'),
    );
    const padding = await until(() =>
      byTestId("label")?.attributes.get("padding"),
    );
    expect(padding).toMatchObject({ top: 16, leading: 16 });
    expect(label()).toBe("Sum: 2");
  }, 30_000);

  it("swaps a child again after its parent was swapped", async () => {
    const title = (id: string): unknown =>
      byTestId(id)?.attributes.get("title");
    await edit(path.join(app.root, "src", "App.svelte"), (source) =>
      source.replace('title="Home"', 'title="Start"'),
    );
    await until(() => (title("home") === "Start" ? true : null));
    expect(byTestId("details-screen")).toBeUndefined();
    dispatch(byTestId("details"), "click");
    await settle();
    expect(title("details-screen")).toBe("More");
    await edit(path.join(app.root, "src", "Details.svelte"), (source) =>
      source.replace('title="More"', 'title="Most"'),
    );
    await until(() => (title("details-screen") === "Most" ? true : null));
  }, 30_000);

  it("reloads the whole app when a module can't be swapped", async () => {
    await until(() => (existsSync(app.outFile) ? true : null));
    const before = statSync(app.outFile).mtimeMs;
    await edit(
      path.join(app.root, "src", "main.ts"),
      (source) => `${source}\n`,
    );
    await until(() => (statSync(app.outFile).mtimeMs > before ? true : null));
  }, 30_000);
});
