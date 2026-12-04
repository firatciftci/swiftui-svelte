import { svelte } from "@sveltejs/vite-plugin-svelte";
import path from "node:path";
import { defineConfig, loadEnv } from "vite";
import { svelteNative } from "../src/vite.ts";

export default defineConfig(({ mode }) => {
  const { BENCH_APP: app = "feed" } = loadEnv(
    mode,
    import.meta.dirname,
    "BENCH_",
  );
  return {
    resolve: {
      alias: { "@sveltenative/core": path.join(import.meta.dirname, "../src") },
    },
    plugins: [
      svelte(),
      svelteNative({
        entry: `bench/apps/${app}/main.ts`,
        outFile: "bench/ios/host/BenchHost/JavaScript/app.js",
      }),
    ],
  };
});
