import { svelte } from "@sveltejs/vite-plugin-svelte";
import path from "node:path";
import process from "node:process";
import { defineConfig } from "vite";
import { svelteNative } from "../src/vite.ts";

const app = process.env.BENCH_APP ?? "feed";
const folder = process.env.BENCH_APP_DIR ?? `bench/apps/${app}`;

export default defineConfig({
  plugins: [
    svelte(),
    svelteNative({
      entry: `${folder}/main.ts`,
      outFile:
        process.env.BENCH_OUT_FILE ??
        "bench/ios/host/BenchHost/JavaScript/app.js",
    }),
  ],
  resolve: {
    alias: {
      "@sveltenative/swiftui": path.join(import.meta.dirname, "../src"),
    },
  },
});
