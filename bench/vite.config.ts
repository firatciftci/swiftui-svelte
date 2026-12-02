import { svelte } from "@sveltejs/vite-plugin-svelte";
import path from "node:path";
import process from "node:process";
import { defineConfig } from "vite";
import { svelteNative } from "../src/vite.ts";

const app = process.env.BENCH_APP ?? "feed";

export default defineConfig({
  plugins: [
    svelte(),
    svelteNative({
      entry: `bench/apps/${app}/main.ts`,
      outFile: "bench/ios/host/BenchHost/JavaScript/app.js",
    }),
  ],
  resolve: {
    alias: {
      "@sveltenative/swiftui": path.join(import.meta.dirname, "../src"),
    },
  },
});
