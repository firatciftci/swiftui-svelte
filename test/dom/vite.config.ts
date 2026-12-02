import path from "node:path";
import { defineConfig } from "vite";
import { svelteNativeWeb } from "../../src/dom/vite.ts";

export default defineConfig({
  plugins: [svelteNativeWeb({ css: "src/app.css" })],
  resolve: {
    alias: {
      "@sveltenative/swiftui": path.join(import.meta.dirname, "../../src"),
    },
  },
});
