import { svelte as sveltePlugin } from "@sveltejs/vite-plugin-svelte";
import { realpathSync } from "node:fs";
import path from "node:path";
import { defineConfig } from "vitest/config";
import { fixSvelte } from "./src/svelte-fixes.ts";
import { pluginCacheKey } from "./test/plugin-cache.ts";
import { cache } from "./test/svelte/download.ts";

const src = path.join(import.meta.dirname, "src");
const svelte = realpathSync(
  path.join(import.meta.dirname, "node_modules/svelte"),
);
const shims = path.join(import.meta.dirname, "test/svelte");
const tests = path.join(cache, "tests");

function sampleImport(id: string, importer: string): string | undefined {
  if (id === "svelte") return path.join(shims, "svelte.ts");
  if (id === "#client/constants")
    return path.join(svelte, "src/internal/client/constants.js");
  const resolved = path.resolve(path.dirname(importer), id);
  const inSvelte = path.relative(path.join(cache, "src"), resolved);
  if (/^index-client(?:\.js)?$/.test(inSvelte))
    return path.join(shims, "svelte.ts");
  if (!inSvelte.startsWith(".."))
    return path.join(
      svelte,
      "src",
      inSvelte.endsWith(".js") ? inSvelte : `${inSvelte}.js`,
    );
  const relative = path.relative(tests, resolved);
  if (
    /^runtime-[a-z]+\/test(?:\.ts)?$/.test(relative) ||
    /^(?:helpers|animation-helpers|suite)(?:\.[jt]s)?$/.test(relative)
  )
    return path.join(shims, "sample.ts");
  return undefined;
}

export default defineConfig({
  plugins: [
    pluginCacheKey([import.meta.filename, path.join(src, "svelte-fixes.ts")]),
    sveltePlugin({
      exclude: [`${cache}/**`],
      experimental: { compileModule: { exclude: [`${cache}/**`] } },
    }),
    {
      name: "svelte-tests",
      enforce: "pre",
      resolveId(id, importer) {
        if (id.startsWith("svelte/src/"))
          return path.join(svelte, id.slice("svelte/".length));
        if (!importer?.startsWith(cache)) return;
        return sampleImport(id, importer);
      },
      transform: (code, id) => fixSvelte(code, id),
    },
  ],
  define: {
    __SVELTENATIVE_DEV__: "false",
    __SVELTENATIVE_VERSION__: JSON.stringify("test"),
  },
  resolve: {
    alias: [{ find: "@sveltenative/swiftui", replacement: src }],
    conditions: ["svelte-custom-renderer", "browser", "development"],
  },
  server: { fs: { allow: [import.meta.dirname] } },
  test: {
    include: ["test/svelte/*.spec.ts"],
    globalSetup: ["test/svelte/download.ts"],
    environment: "./src/test-environment.ts",
    testTimeout: 30_000,
    chaiConfig: { truncateThreshold: 0 },
  },
});
