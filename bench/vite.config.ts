import { svelte } from "@sveltejs/vite-plugin-svelte";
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
});
