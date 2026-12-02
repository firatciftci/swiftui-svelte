import { svelte } from "@sveltejs/vite-plugin-svelte";
import { existsSync, mkdtempSync, readFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { build } from "vite";
import { beforeAll, describe, expect, it } from "vitest";
import type { SnapshotNode } from "@sveltenative/swiftui/snapshot";
import { prerender } from "@sveltenative/swiftui/prerender";
import { protocol } from "@sveltenative/swiftui/protocol";
import {
  formatSnapshot,
  parseSnapshot,
  parseSnapshotCommit,
} from "@sveltenative/swiftui/snapshot";
import { svelteNative } from "@sveltenative/swiftui/vite";

const entry = "test/prerender/main.ts";
const alias = {
  "@sveltenative/swiftui": path.resolve(import.meta.dirname, "../src"),
};

async function bundle(): Promise<string> {
  const result = await build({
    configFile: false,
    logLevel: "silent",
    plugins: [svelte(), svelteNative({ entry, outFile: "prerender/app.js" })],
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
  it("writes app.snapshot beside the bundle by default and removes it when the option is off", async () => {
    const outDir = mkdtempSync(path.join(tmpdir(), "sveltenative-snapshot-"));
    const outFile = path.join(outDir, "app.js");
    const run = async (isSnapshotted: boolean): Promise<void> => {
      await build({
        configFile: false,
        logLevel: "silent",
        plugins: [
          svelte(),
          svelteNative({
            entry,
            outFile,
            ...(!isSnapshotted && { snapshot: false }),
          }),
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

  it("keeps building when the first screen can't be prerendered", async () => {
    const outDir = mkdtempSync(path.join(tmpdir(), "sveltenative-snapshot-"));
    const outFile = path.join(outDir, "app.js");
    await build({
      configFile: false,
      logLevel: "silent",
      plugins: [
        svelte(),
        svelteNative({ entry, outFile, snapshot: { component: "Missing" } }),
      ],
      resolve: { alias },
    });
    expect(existsSync(outFile)).toBe(true);
    expect(existsSync(path.join(outDir, "app.snapshot"))).toBe(false);
  }, 60_000);
});
