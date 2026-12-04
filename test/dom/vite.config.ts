import path from "node:path";
import { defineConfig } from "vite";
import { svelteNativeWeb } from "../../src/dom/vite.ts";
import { icons } from "./icons.ts";

export default defineConfig({
  plugins: [svelteNativeWeb({ tailwind: { css: "src/app.css" }, icons })],
  resolve: {
    alias: {
      "@sveltenative/core": path.join(import.meta.dirname, "../../src"),
    },
  },
});
