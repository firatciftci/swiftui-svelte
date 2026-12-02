import { svelte } from "@sveltejs/vite-plugin-svelte";
import path from "node:path";
import { defineConfig } from "vite";
import { svelteNativeWeb } from "../../src/dom/vite.ts";

export default defineConfig({
  root: import.meta.dirname,
  plugins: [
    svelte(),
    svelteNativeWeb({ css: "app/app.css", sources: ["app"] }),
  ],
  build: {
    outDir: path.join(import.meta.dirname, "../../build/dom"),
    emptyOutDir: true,
  },
});
