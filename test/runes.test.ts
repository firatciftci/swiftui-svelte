import { svelte } from "@sveltejs/vite-plugin-svelte";
import { mkdirSync, rmSync, writeFileSync } from "node:fs";
import path from "node:path";
import { build } from "vite";
import { afterAll, describe, expect, it } from "vitest";
import { svelteNative } from "@sveltenative/core/vite";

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
          "@sveltenative/core": path.resolve(import.meta.dirname, "../src"),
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
    "main.ts": `import { mountApp } from "@sveltenative/core";\nimport View from ${JSON.stringify(component)};\n\nmountApp(View);\n`,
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

const counter =
  "<script>let count = 0;</script>\n<button onclick={() => count++}>{count}</button>\n";

const placements: Array<
  [string, (source: string) => Record<string, string>, string]
> = [
  [
    "an app",
    (source) => ({ ...app("./View.svelte"), "View.svelte": source }),
    "",
  ],
  ["a dependency", library, "node_modules/legacy-lib/"],
];

describe("runes mode", () => {
  it.for(placements)("compiles %s in runes mode", async ([name, files]) => {
    const built = await buildWith(name.replaceAll(" ", "-"), files(counter));
    expect(built.error).toBe("");
    expect(built.warnings).toContain("non_reactive_update");
  });

  describe.for<[string, string, string]>([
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
  ])("svelte 4 syntax %#", ([source, location, fix]) => {
    it.for(placements)(
      "names the file, the line, and the runes way in %s",
      async ([name, files, prefix]) => {
        const built = await buildWith(
          `legacy-${name.replaceAll(" ", "-")}`,
          files(source),
        );
        expect(built.error).toContain(`${prefix}${location}`);
        expect(built.error).toContain(fix);
      },
    );
  });
});
