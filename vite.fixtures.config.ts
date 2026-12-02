import { svelte } from "@sveltejs/vite-plugin-svelte";
import path from "node:path";
import { defineConfig } from "vite";
import { wuchale } from "wuchale/vite";
import { svelteNative } from "./src/vite.ts";

const fixtures = "Tests/SvelteNativeTests/Fixtures";
const bundles = new Map([
  ["web", { entry: "test/web/native.ts", outFile: `${fixtures}/web.js` }],
  [
    "ecosystem",
    { entry: "test/ecosystem/native.ts", outFile: `${fixtures}/ecosystem.js` },
  ],
]);

export default defineConfig(({ mode }) => ({
  logLevel: "warn",
  plugins: [
    ...(mode === "ecosystem"
      ? [wuchale({ configPath: "./test/ecosystem/wuchale/wuchale.config.ts" })]
      : []),
    svelte(),
    svelteNative({
      ...(bundles.get(mode) ?? {
        entry: "test/native.ts",
        outFile: `${fixtures}/app.js`,
      }),
      snapshot: false,
    }),
  ],
  build: { minify: true, sourcemap: false },
  resolve: {
    alias: { "@sveltenative/swiftui": path.join(import.meta.dirname, "src") },
  },
}));
