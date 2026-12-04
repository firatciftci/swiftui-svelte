import { svelte } from "@sveltejs/vite-plugin-svelte";
import { mkdirSync, rmSync, writeFileSync } from "node:fs";
import path from "node:path";
import { build } from "vite";
import { afterAll, describe, expect, it } from "vitest";
import { svelteNative } from "@sveltenative/swiftui/vite";

const fixtures = path.resolve(import.meta.dirname, "../build/runes");

afterAll(() => {
  rmSync(fixtures, { recursive: true, force: true });
});

async function buildWith(
  name: string,
  files: Record<string, string>,
): Promise<{ error: string; warnings: Array<string> }> {
  const root = path.join(fixtures, name);
  rmSync(root, { recursive: true, force: true });
  for (const [file, text] of Object.entries(files)) {
    mkdirSync(path.dirname(path.join(root, file)), { recursive: true });
    writeFileSync(path.join(root, file), text);
  }
  const warnings: Array<string> = [];
  try {
    await build({
      root,
      configFile: false,
      logLevel: "silent",
      plugins: [
        svelte({
          configFile: path.resolve(import.meta.dirname, "../svelte.config.js"),
          onwarn: (warning) => void warnings.push(warning.code),
        }),
        svelteNative({ entry: "main.ts", outFile: "out/app.js" }),
      ],
      build: { write: false },
      resolve: {
        alias: {
          "@sveltenative/swiftui": path.resolve(import.meta.dirname, "../src"),
        },
      },
    });
  } catch (error) {
    return {
      error: error instanceof Error ? error.message : String(error),
      warnings,
    };
  }
  return { error: "", warnings };
}

function app(component: string): Record<string, string> {
  return {
    "main.ts": `import { mountApp } from "@sveltenative/swiftui";\nimport View from ${JSON.stringify(component)};\n\nmountApp(View);\n`,
  };
}

const library = (source: string): Record<string, string> => ({
  ...app("legacy-lib/View.svelte"),
  "node_modules/legacy-lib/package.json": JSON.stringify({
    name: "legacy-lib",
    version: "1.0.0",
    type: "module",
    svelte: "./View.svelte",
  }),
  "node_modules/legacy-lib/View.svelte": source,
});

describe("runes mode", () => {
  it("compiles every component in runes mode, dependencies included", async () => {
    const counter =
      "<script>let count = 0;</script>\n<button onclick={() => count++}>{count}</button>\n";
    const own = await buildWith("own", {
      ...app("./View.svelte"),
      "View.svelte": counter,
    });
    expect(own.error).toBe("");
    expect(own.warnings).toContain("non_reactive_update");
    const dependency = await buildWith("dependency", library(counter));
    expect(dependency.error).toBe("");
    expect(dependency.warnings).toContain("non_reactive_update");
  });

  it("names the file, the line, and the runes way for Svelte 4 syntax in an app or a dependency", async () => {
    const cases: Array<[string, string, string]> = [
      [
        "<script>\n  export let title;\n</script>\n<p>{title}</p>\n",
        "View.svelte:2:3: `export let` is Svelte 4 syntax",
        "Declare props with let { name } = $props().",
      ],
      [
        "<script>\n  let count = $state(0);\n  $: double = count * 2;\n</script>\n<p>{double}</p>\n",
        "View.svelte:3:3: `$:` is Svelte 4 syntax",
        "Use $derived",
      ],
      [
        "<vstack>\n  <slot />\n</vstack>\n",
        "View.svelte:2:3: <slot> is Svelte 4 syntax",
        "{@render children?.()}",
      ],
    ];
    for (const [source, location, fix] of cases) {
      const own = await buildWith("legacy-own", {
        ...app("./View.svelte"),
        "View.svelte": source,
      });
      expect(own.error).toContain(location);
      expect(own.error).toContain(fix);
      const dependency = await buildWith("legacy-dependency", library(source));
      expect(dependency.error).toContain(`node_modules/legacy-lib/${location}`);
      expect(dependency.error).toContain(fix);
    }
  });
});
