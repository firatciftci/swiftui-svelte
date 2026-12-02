import path from "node:path";
import { defineConfig } from "vite";
import { svelte } from "@sveltejs/vite-plugin-svelte";
import { tailwind } from "../../src/tailwind/vite.ts";
import { svelteNative } from "../../src/vite.ts";

export default defineConfig({
  plugins: [
    svelte({ extensions: [".svelte"] }),
    tailwind({
      css: "android/example/svelte/app.css",
      sources: ["android/example/svelte"],
    }),
    svelteNative({
      entry: "android/example/svelte/main.ts",
      outFile: "android/example/build/svelte/app.js",
      hermes: "android/example/build/svelte/app.hbc",
    }),
  ],
  resolve: {
    alias: {
      "@sveltenative/swiftui": path.join(import.meta.dirname, "../../src"),
    },
  },
});
