import { svelte } from "@sveltejs/vite-plugin-svelte";
import { globSync, writeFileSync } from "node:fs";
import path from "node:path";
import { build } from "vite";
import { afterEach, describe, expect, it } from "vitest";
import type { Platform } from "@sveltenative/core/platform";
import { svelteNative } from "@sveltenative/core/vite";
import { removeTempRoots, svelteConfig, tempRoot } from "./temp-root.ts";

afterEach(removeTempRoots);

const imported =
  '<script>\n  import { platform } from "@sveltenative/core/platform";\n</script>\n';

function app(files: Record<string, string>): string {
  const folder = tempRoot();
  writeFileSync(
    path.join(folder, "main.ts"),
    'import App from "./App.svelte";\nexport { App };\n',
  );
  for (const [name, content] of Object.entries(files))
    writeFileSync(path.join(folder, name), content);
  return path.join(folder, "main.ts");
}

async function bundle(entry: string, platform: Platform): Promise<string> {
  const result = await build({
    root: path.dirname(entry),
    configFile: false,
    logLevel: "silent",
    mode: "production",
    plugins: [
      svelte({ configFile: svelteConfig, compilerOptions: { dev: false } }),
      svelteNative({ entry, outFile: "out/app.js", platform }),
    ],
    build: { write: false, sourcemap: false },
    resolve: {
      alias: {
        "@sveltenative/core": path.resolve(import.meta.dirname, "../src"),
      },
    },
  });
  const outputs = Array.isArray(result) ? result : [result];
  for (const output of outputs) {
    if (!("output" in output)) continue;
    for (const file of output.output)
      if (file.type === "chunk") return file.code;
  }
  return "";
}

async function failure(entry: string, platform: Platform): Promise<string> {
  try {
    await bundle(entry, platform);
  } catch (error) {
    return error instanceof Error ? error.message : String(error);
  }
  throw new Error(`The ${platform} build of ${entry} didn't fail.`);
}

describe("platform elements", () => {
  it("fail an Android or web build when nothing narrows platform, with one diagnostic naming the line", async () => {
    const entry = app({ "App.svelte": "<vstack>\n  <ios:tip />\n</vstack>\n" });
    for (const platform of ["android", "web"] as const) {
      const message = await failure(entry, platform);
      expect(message.match(/App\.svelte:\d+:\d+:/g)).toEqual([
        "App.svelte:2:4:",
      ]);
      expect(message).toContain(
        `<ios:tip> is for iOS only, so ${platform === "web" ? "a web" : "an Android"} build can't include it.`,
      );
    }
    await expect(bundle(entry, "ios")).resolves.not.toBe("");
  }, 60_000);

  it("fail on a platform attribute the same way", async () => {
    const entry = app({
      "App.svelte":
        '<p>\n  Hi\n</p>\n<vstack\n  android:ripple="bounded"\n/>\n',
    });
    for (const platform of ["ios", "web"] as const) {
      const message = await failure(entry, platform);
      expect(message.match(/App\.svelte:\d+:\d+:/g)).toEqual([
        "App.svelte:5:3:",
      ]);
      expect(message).toContain(
        "The android:ripple attribute is for Android only",
      );
    }
  }, 60_000);

  it("fail on an ios: modifier on a div when nothing narrows platform", async () => {
    const entry = app({
      "App.svelte": '<div>\n  <div ios:glass-effect="clear">Hi</div>\n</div>\n',
    });
    for (const platform of ["android", "web"] as const) {
      const message = await failure(entry, platform);
      expect(message.match(/App\.svelte:\d+:\d+:/g)).toEqual([
        "App.svelte:2:8:",
      ]);
      expect(message).toContain(
        "The ios:glass-effect attribute is for iOS only",
      );
    }
    await expect(bundle(entry, "ios")).resolves.not.toBe("");
  }, 60_000);

  it("compile an ios: modifier on a div inside a branch that narrows platform", async () => {
    const entry = app({
      "App.svelte": `${imported}<div ios:glass-effect={platform === "ios"}>Hi</div>\n{#if platform === "ios"}\n  <div ios:glass-effect>Glass</div>\n{/if}\n`,
    });
    await expect(bundle(entry, "android")).rejects.toThrow("App.svelte:4:6:");
    const guarded = app({
      "App.svelte": `${imported}{#if platform === "ios"}\n  <div ios:glass-effect>Glass</div>\n{:else}\n  <div>Plain</div>\n{/if}\n`,
    });
    for (const platform of ["ios", "android", "web"] as const)
      await expect(bundle(guarded, platform)).resolves.not.toBe("");
  }, 60_000);

  it("compile inside a branch that narrows platform, or in a file with the platform's name", async () => {
    const entry = app({
      "App.svelte": `<script>\n  import { platform as target } from "@sveltenative/core/platform";\n  import Tip from "./Tip.ios.svelte";\n  const ready = true;\n</script>\n{#if target === "ios"}\n  <ios:tip />\n{:else if "web" !== target && ready}\n  <vstack android:ripple="bounded" />\n{:else}\n  {#if !(target === "android" || target === "web")}<ios:glass-effect />{/if}\n{/if}\n<Tip />\n`,
      "Tip.ios.svelte": "<ios:tip />\n",
    });
    for (const platform of ["ios", "android", "web"] as const)
      await expect(bundle(entry, platform)).resolves.not.toBe("");
  }, 60_000);

  it("fail inside a branch that the build still reaches", async () => {
    const entry = app({
      "App.svelte": `${imported}{#if platform !== "web"}\n  <ios:tip />\n{/if}\n`,
    });
    await expect(bundle(entry, "web")).resolves.not.toBe("");
    expect(await failure(entry, "android")).toContain("App.svelte:5:4:");
  }, 60_000);
});

describe("shipped components", () => {
  it("compile for every platform without a platform check failing", async () => {
    const src = path.resolve(import.meta.dirname, "../src");
    const components = globSync("**/*.svelte", {
      cwd: src,
      exclude: ["dom/**"],
    });
    expect(components).toEqual(
      expect.arrayContaining([
        "sonner/ToastItem.svelte",
        "present/Presenter.svelte",
      ]),
    );
    const entry = app({});
    writeFileSync(
      entry,
      components
        .map(
          (file, index) =>
            `export { default as C${index} } from ${JSON.stringify(path.join(src, file))};\n`,
        )
        .join(""),
    );
    for (const platform of ["ios", "android", "web"] as const)
      await expect(bundle(entry, platform)).resolves.not.toBe("");
  }, 120_000);
});

describe("the platform constant", () => {
  it("drops the branches of other platforms from the bundle", async () => {
    const entry = app({
      "App.svelte": `${imported}{#if platform === "ios"}\n  <ios:tip><p>Only on iPhone</p></ios:tip>\n{:else}\n  <p>Everywhere else</p>\n{/if}\n`,
      "label.ts":
        'import { platform } from "@sveltenative/core/platform";\n\nexport const label = platform === "android" ? "Android label" : "Other label";\n',
    });
    writeFileSync(
      entry,
      'import App from "./App.svelte";\nimport { label } from "./label.ts";\nexport { App, label };\n',
    );
    const ios = await bundle(entry, "ios");
    expect(ios).toContain("Only on iPhone");
    expect(ios).toContain("Other label");
    expect(ios).not.toContain("Everywhere else");
    expect(ios).not.toContain("Android label");
    const android = await bundle(entry, "android");
    expect(android).not.toContain("Only on iPhone");
    expect(android).toContain("Everywhere else");
    expect(android).toContain("Android label");
    expect(android).not.toContain("Other label");
  }, 60_000);
});
