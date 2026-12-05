import { svelte } from "@sveltejs/vite-plugin-svelte";
import { existsSync, readFileSync } from "node:fs";
import path from "node:path";
import { build } from "vite";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import type { SnapshotNode } from "@sveltenative/core/snapshot";
import { prerender } from "@sveltenative/core/prerender";
import { protocol } from "@sveltenative/core/protocol";
import {
  formatSnapshot,
  parseSnapshot,
  parseSnapshotCommit,
} from "@sveltenative/core/snapshot";
import { svelteNative } from "@sveltenative/core/vite";
import { removeTempRoots, svelteConfig, tempRoot } from "./temp-root.ts";

const entry = "test/prerender/main.ts";
const alias = {
  "@sveltenative/core": path.resolve(import.meta.dirname, "../src"),
};

async function bundle(): Promise<string> {
  const result = await build({
    root: tempRoot("test/prerender"),
    configFile: false,
    logLevel: "silent",
    plugins: [
      svelte({ configFile: svelteConfig }),
      svelteNative({ entry, outFile: "prerender/app.js" }),
    ],
    build: { write: false },
    resolve: { alias },
  });
  const outputs = Array.isArray(result) ? result : [result];
  for (const output of outputs) {
    if (!("output" in output)) continue;
    for (const file of output.output)
      if (file.type === "chunk") return file.code;
  }
  throw new Error("the build wrote no bundle");
}

function texts(nodes: Array<SnapshotNode>): Array<string> {
  const found: Array<string> = [];
  for (const node of nodes)
    if (node.name == null) found.push(node.text);
    else found.push(...texts(node.children));
  return found;
}

let code = "";

beforeAll(async () => {
  code = await bundle();
}, 60_000);

afterAll(removeTempRoots);

describe("prerender", () => {
  it("records the first screen as one root batch that adopts its children", async () => {
    const { snapshot, warnings } = await prerender(code, {
      props: { title: "Hi" },
    });
    expect(warnings).toEqual([]);
    expect(snapshot?.header).toEqual({
      format: 1,
      protocol,
      component: "default",
      props: { title: "Hi" },
      bundle: { bytes: new TextEncoder().encode(code).byteLength },
      storage: {},
      keys: [],
      variants: [{}],
    });
    const tree = parseSnapshotCommit(snapshot?.commits[0] ?? "");
    expect(tree.root).toBe(1);
    expect(tree.mount).toBe(1);
    expect(tree.children.map((child) => child.name)).toEqual(["vstack"]);
    expect(texts(tree.children)).toEqual(["Hi", "Tapped 0"]);
  });

  it("writes a header line and one line per variant, and reads them back", async () => {
    const { snapshot } = await prerender(code, { component: "Dark" });
    if (snapshot == null) throw new Error("Dark got no snapshot");
    const text = formatSnapshot(snapshot);
    expect(text.split("\n")).toHaveLength(snapshot.commits.length + 2);
    expect(parseSnapshot(text)).toEqual(snapshot);
  });

  it("keeps a variant for each value of an environment field the screen reads", async () => {
    const { snapshot } = await prerender(code, { component: "Dark" });
    expect(snapshot?.header.keys).toEqual(["colorScheme"]);
    expect(snapshot?.header.variants).toEqual([
      { colorScheme: "light" },
      { colorScheme: "dark" },
    ]);
    expect(
      snapshot?.commits.map((commit) =>
        texts(parseSnapshotCommit(commit).children),
      ),
    ).toEqual([["Day"], ["Night"]]);
  });

  it("keeps a variant for each localization, with its locale and direction", async () => {
    const { snapshot } = await prerender(code, {
      component: "Direction",
      locales: ["en", "ar"],
    });
    expect(snapshot?.header.keys).toEqual(["localization"]);
    expect(
      snapshot?.commits.map((commit) =>
        texts(parseSnapshotCommit(commit).children).join(""),
      ),
    ).toEqual(["en leftToRight", "ar rightToLeft"]);
  });

  it("lists the storage values that the snapshot holds for", async () => {
    const { snapshot } = await prerender(code, { component: "Stored" });
    expect(snapshot?.header.storage).toEqual({ visits: [null, "1"] });
  });

  it("leaves out the content of tabs that aren't selected", async () => {
    const { snapshot } = await prerender(code, { component: "Tabs" });
    const tree = parseSnapshotCommit(snapshot?.commits[0] ?? "");
    expect(texts(tree.children)).toEqual(["Two"]);
  });

  it.each([
    ["Clock", "reads the clock"],
    ["Random", "uses random numbers"],
    ["Viewport", "depends on the viewport size"],
  ])("skips %s, which %s", async (component, reason) => {
    const { snapshot, warnings } = await prerender(code, { component });
    expect(snapshot).toBeNull();
    expect(warnings.join("\n")).toContain(reason);
  });

  it("explains a component that the bundle doesn't mount", async () => {
    await expect(prerender(code, { component: "Missing" })).rejects.toThrow(
      /No component named "Missing"/,
    );
  });
});

describe("the snapshot option", () => {
  it("writes app.snapshot beside the bundle and removes it when the option is off", async () => {
    const root = tempRoot("test/prerender");
    const outDir = tempRoot();
    const outFile = path.join(outDir, "app.js");
    const run = async (isSnapshotted: boolean): Promise<void> => {
      await build({
        root,
        configFile: false,
        logLevel: "silent",
        plugins: [
          svelte({ configFile: svelteConfig }),
          svelteNative({ entry, outFile, snapshot: isSnapshotted }),
        ],
        resolve: { alias },
      });
    };
    await run(true);
    const file = path.join(outDir, "app.snapshot");
    const { header } = parseSnapshot(readFileSync(file, "utf8"));
    expect(header.bundle.bytes).toBe(readFileSync(outFile).byteLength);
    await run(false);
    expect(existsSync(file)).toBe(false);
  }, 60_000);
});
