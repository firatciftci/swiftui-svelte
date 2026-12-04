import { paraglideVitePlugin } from "@inlang/paraglide-js";
import { charts } from "@sveltenative/charts/web";
import { maps } from "@sveltenative/maps/web";
import { mdsvex } from "mdsvex";
import path from "node:path";
import { defineConfig } from "vite";
import { svelteNativeWeb } from "../src/dom/vite.ts";
import { icons } from "./icons.ts";

export default defineConfig({
  root: import.meta.dirname,
  plugins: [
    paraglideVitePlugin({
      project: path.join(import.meta.dirname, "project.inlang"),
      outdir: path.join(import.meta.dirname, "src/paraglide"),
      strategy: ["preferredLanguage", "baseLocale"],
    }),
    mdsvex({ extensions: [".md"] }),
    svelteNativeWeb({
      tailwind: { css: "src/app.css" },
      icons,
      images: { resources: ["ios/SvelteHost/Resources"] },
      svelte: { extensions: [".svelte", ".md"] },
      platformMarkup: "placeholder",
      components: [...charts, ...maps()],
    }),
  ],
  resolve: {
    alias: { "@sveltenative/core": path.join(import.meta.dirname, "../src") },
  },
});
