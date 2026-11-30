import { svelte } from "@sveltejs/vite-plugin-svelte";
import { defineConfig } from "vite";
import { swiftui } from "./src/vite.ts";

export default defineConfig(({ mode }) => ({
  logLevel: "warn",
  plugins: [
    svelte(),
    swiftui(
      mode === "web"
        ? {
            entry: "test/web/native.ts",
            outFile: "Tests/SvelteNativeTests/Fixtures/web.js",
          }
        : {
            entry: "test/native.ts",
            outFile: "Tests/SvelteNativeTests/Fixtures/app.js",
          },
    ),
  ],
  build: { minify: true, sourcemap: false },
  resolve: {
    alias: {
      "@sveltenative/swiftui": new URL("src", import.meta.url).pathname,
    },
  },
}));
