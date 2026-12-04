import { charts } from "@sveltenative/charts/web";
import { maps } from "@sveltenative/maps/web";
import path from "node:path";
import { defineConfig } from "vite";
import { svelteNativeWeb } from "../../src/dom/vite.ts";
import { icons } from "./icons.ts";
import { images } from "./images.ts";

export default defineConfig({
  plugins: [
    svelteNativeWeb({
      tailwind: { css: "src/app.css" },
      icons,
      images,
      components: [...charts, ...maps({ style: "/map-style.json" })],
    }),
  ],
  resolve: {
    alias: {
      "@sveltenative/core": path.join(import.meta.dirname, "../../src"),
    },
  },
});
