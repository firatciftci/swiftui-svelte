import { paraglideVitePlugin } from "@inlang/paraglide-js";
import { charts } from "@sveltenative/charts/web";
import { maps } from "@sveltenative/maps/web";
import { mdsvex } from "mdsvex";
import path from "node:path";
import process from "node:process";
import { defineConfig } from "vite";
import { svelteNativeWeb } from "../src/dom/vite.ts";
import { icons } from "./icons.ts";

const mapStyle =
  process.env.SN_MAP_STYLE ?? "https://tiles.openfreemap.org/styles/liberty";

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
      components: [
        ...charts,
        ...maps(mapStyle === "" ? {} : { style: mapStyle }),
      ],
    }),
  ],
  resolve: {
    alias: { "@sveltenative/core": path.join(import.meta.dirname, "../src") },
  },
});
