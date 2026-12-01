import { defineConfig } from "vite";

export default defineConfig({
  oxc: { exclude: [/\.js$/, /\/template\/.+\.ts$/] },
  build: {
    lib: { entry: "src/index.ts", formats: ["es"], fileName: "index" },
    rolldownOptions: { external: [/^node:/, "sv"] },
    target: "node22",
    minify: false,
  },
});
