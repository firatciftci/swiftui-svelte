import { paraglideVitePlugin } from "@inlang/paraglide-js";
import { svelte } from "@sveltejs/vite-plugin-svelte";
import { mdsvex } from "mdsvex";
import path from "node:path";
import { defineConfig } from "vitest/config";
import { wuchale } from "wuchale/vite";
import { annotate } from "./src/locations.ts";
import {
  appAliases,
  loadLibrary,
  routesModule,
  routesModuleId,
} from "./src/routes.ts";
import { fixSvelte } from "./src/svelte-fixes.ts";
import { styles } from "./src/tailwind/styles.ts";
import { pluginCacheKey } from "./test/plugin-cache.ts";

const source = path.resolve("test/router/src");
const src = path.join(import.meta.dirname, "src");
const domImagesId = "virtual:sveltenative/dom-images";

export default defineConfig({
  plugins: [
    pluginCacheKey([
      path.join(import.meta.dirname, "svelte.config.js"),
      path.join(src, "superforms", "SuperDebug.svelte"),
      path.resolve("test/ecosystem/wuchale/wuchale.config.ts"),
    ]),
    paraglideVitePlugin({
      project: "./example/project.inlang",
      outdir: "./example/src/paraglide",
      strategy: ["preferredLanguage", "baseLocale"],
    }),
    {
      name: "sveltenative-declarations",
      enforce: "pre",
      transform: (code, id) =>
        id.endsWith(".svelte")
          ? annotate(code, id, import.meta.dirname, { stamps: false })
          : undefined,
    },
    wuchale({ configPath: "./test/ecosystem/wuchale/wuchale.config.ts" }),
    mdsvex({ extensions: [".md"] }),
    svelte({
      extensions: [".svelte", ".md"],
      dynamicCompileOptions: ({ filename, compileOptions }) =>
        filename.includes("/test/async/")
          ? { experimental: { ...compileOptions.experimental, async: true } }
          : undefined,
    }),
    { name: "svelte-fixes", transform: (code, id) => fixSvelte(code, id) },
    ...styles(),
    {
      name: "sveltenative-routes",
      resolveId: (id) =>
        id === routesModuleId ? `\0${routesModuleId}` : undefined,
      load: (id) =>
        id === `\0${routesModuleId}`
          ? routesModule(import.meta.dirname, source)
          : loadLibrary(id),
    },
    {
      name: "sveltenative-dom-images",
      resolveId: (id) => (id === domImagesId ? `\0${domImagesId}` : undefined),
      load: (id) =>
        id === `\0${domImagesId}` ? "export default new Map();\n" : undefined,
    },
  ],
  oxc: { exclude: [/\.js$/, /\/template\/.+\.ts$/] },
  define: {
    __SVELTENATIVE_DEV__: "true",
    __SVELTENATIVE_VERSION__: JSON.stringify("test"),
  },
  resolve: {
    alias: [...appAliases, { find: "@sveltenative/core", replacement: src }],
    conditions: ["svelte-custom-renderer", "browser"],
  },
  test: {
    include: ["test/**/*.test.ts"],
    typecheck: {
      enabled: true,
      include: ["test/**/*.test-d.ts"],
      tsconfig: "test/tsconfig.types.json",
    },
    environment: "./src/test-environment.ts",
    setupFiles: ["test/setup.ts"],
    unstubEnvs: true,
    execArgv: ["--expose-gc"],
    coverage: {
      include: ["src/**/*.{ts,svelte}"],
      exclude: ["src/dom/**"],
      reporter: ["text", "lcov"],
      thresholds: { lines: 89, statements: 87, branches: 79, functions: 87 },
    },
  },
});
