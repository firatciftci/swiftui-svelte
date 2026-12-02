import { paraglideVitePlugin } from "@inlang/paraglide-js";
import { svelteDevtools } from "@sveltejs/vite-devtools-svelte";
import { svelte } from "@sveltejs/vite-plugin-svelte";
import { mdsvex } from "mdsvex";
import path from "node:path";
import { defineConfig } from "vite";
import {
  folder,
  hugeicons,
  lucide,
  materialSymbols,
  sf,
} from "./src/icons/index.ts";
import { tailwind } from "./src/tailwind/vite.ts";
import { svelteNative } from "./src/vite.ts";

export default defineConfig({
  plugins: [
    svelteDevtools(),
    paraglideVitePlugin({
      project: "./example/project.inlang",
      outdir: "./example/src/paraglide",
      strategy: ["preferredLanguage", "baseLocale"],
    }),
    mdsvex({ extensions: [".md"] }),
    svelte({ extensions: [".svelte", ".md"] }),
    tailwind({
      css: "example/src/app.css",
      sources: ["example/src"],
      tokens: {
        ts: "example/src/theme.ts",
        swift: "example/ios/SvelteHost/Theme.swift",
      },
    }),
    svelteNative({
      entry: "example/src/main.ts",
      outFile: "example/ios/SvelteHost/Resources/app.js",
      snapshot: { locales: ["en", "ar"] },
      icons: {
        sets: [
          sf(),
          lucide(),
          hugeicons(),
          materialSymbols(),
          folder(path.join(import.meta.dirname, "example/src/icons")),
        ],
        default: { ios: "sf" },
      },
    }),
  ],
  resolve: {
    alias: { "@sveltenative/swiftui": path.join(import.meta.dirname, "src") },
  },
});
