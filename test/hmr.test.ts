import { Buffer } from "node:buffer";
import { existsSync, readFileSync, statSync, writeFileSync } from "node:fs";
import path from "node:path";
import { pathToFileURL } from "node:url";
import { runInThisContext } from "node:vm";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import { bytecodeFile } from "@sveltenative/core/hermes";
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
    expect(bundle.replaceAll(repository, "").length).toBeLessThan(1_285_000);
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

async function eventually<T>(read: () => T | null | undefined): Promise<T> {
  const deadline = Date.now() + 30_000;
  let value = read();
  while (value == null && Date.now() < deadline) {
    await new Promise((resolve) => setTimeout(resolve, 100));
    value = read();
  }
  if (value == null) throw new Error("The condition never held.");
  return value;
}

describe("hot module replacement on Hermes", () => {
  const magic = "c61fbc03c103191f";
  const evaluated = new Map<
    string,
    { bytecode: string | undefined; bytecodeMap: string | undefined }
  >();
  let app: App;

  beforeAll(async () => {
    vi.stubGlobal(
      "__nativeEvaluate",
      (
        code: string,
        url: string,
        bytecode?: string,
        bytecodeMap?: string,
      ): unknown => {
        evaluated.set(url, { bytecode, bytecodeMap });
        const run: unknown = runInThisContext(code, { filename: url });
        return run;
      },
    );
    app = await startApp(
      (root) => {
        writeFileSync(
          path.join(root, "src", "lines.ts"),
          `export async function* lines(chunks: Array<string>) {
  for await (const chunk of chunks) yield chunk.trim();
}
`,
        );
        const main = path.join(root, "src", "main.ts");
        writeFileSync(
          main,
          `import "./lines.ts";\n${readFileSync(main, "utf8")}`,
        );
      },
      { hermes: true },
    );
    expect(app.errors).toEqual([]);
  }, 60_000);

  afterAll(async () => {
    await app.close();
    vi.unstubAllGlobals();
  });

  it("writes the dev bundle as bytecode and serves it with its source map", async () => {
    const file = bytecodeFile(app.outFile);
    const bytecode = await eventually(() =>
      existsSync(file) ? readFileSync(file) : null,
    );
    expect(bytecode.subarray(0, 8).toString("hex")).toBe(magic);
    const origin = new URL(app.endpoint).origin;
    const served = await fetch(`${origin}/app.hbc`);
    expect(served.status).toBe(200);
    expect(
      Buffer.from(await served.arrayBuffer())
        .subarray(0, 8)
        .toString("hex"),
    ).toBe(magic);
    const mapResponse = await fetch(`${origin}/app.hbc.map`);
    const map = (await mapResponse.json()) as { mappings: string };
    expect(map.mappings).not.toBe("");
  }, 40_000);

  it("sends each module's bytecode and its source map to the app", async () => {
    const url = pathToFileURL(path.join(app.root, "src", "App.svelte")).href;
    const module = await until(() => evaluated.get(url));
    expect(
      Buffer.from(module.bytecode ?? "", "base64")
        .subarray(0, 8)
        .toString("hex"),
    ).toBe(magic);
    const map = JSON.parse(module.bytecodeMap ?? "{}") as { mappings?: string };
    expect(map.mappings).toMatch(/\w/);
    const lines = pathToFileURL(path.join(app.root, "src", "lines.ts")).href;
    expect(evaluated.get(lines)?.bytecode).toMatch(/\w/);
    expect(app.errors).toEqual([]);
  });

  it("touches the bytecode when the whole app reloads", async () => {
    const file = bytecodeFile(app.outFile);
    await eventually(() => (existsSync(file) ? true : null));
    const before = statSync(file).mtimeMs;
    await edit(
      path.join(app.root, "src", "main.ts"),
      (source) => `${source}\n`,
    );
    await until(() => (statSync(file).mtimeMs > before ? true : null));
  }, 30_000);
});
