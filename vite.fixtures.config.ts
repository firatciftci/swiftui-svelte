import { svelte } from "@sveltejs/vite-plugin-svelte";
import path from "node:path";
import { defineConfig } from "vite";
import { wuchale } from "wuchale/vite";
import { compileBytecode } from "./src/hermes.ts";
import { svelteNative } from "./src/vite.ts";

const fixtures = "Tests/SvelteNativeTests/Fixtures";
const bundles = new Map([
  ["app", "test/native.ts"],
  ["web", "test/web/native.ts"],
  ["ecosystem", "test/ecosystem/native.ts"],
]);

export default defineConfig(({ mode }) => {
  const isHermes = mode.endsWith("-hermes");
  const name = mode.replace(/-hermes$/, "");
  const entry = bundles.get(name) ?? "test/native.ts";
  const file = bundles.has(name) ? name : "app";
  return {
    logLevel: "warn",
    plugins: [
      ...(name === "ecosystem"
        ? [
            wuchale({
              configPath: "./test/ecosystem/wuchale/wuchale.config.ts",
            }),
          ]
        : []),
      svelte(),
      {
        name: "sourcemap-bytecode",
        apply: () => mode === "app-hermes",
        writeBundle() {
          compileBytecode(
            import.meta.dirname,
            `${fixtures}/sourcemap.js`,
            `${fixtures}/sourcemap.hbc`,
          );
        },
      },
      svelteNative(
        isHermes
          ? {
              entry,
              outFile: `.build/hermes-fixtures/${file}.js`,
              hermes: `${fixtures}/${file}.hbc`,
            }
          : { entry, outFile: `${fixtures}/${file}.js` },
      ),
    ],
    build: { minify: true, sourcemap: false },
    resolve: {
      alias: { "@sveltenative/swiftui": path.join(import.meta.dirname, "src") },
    },
  };
});
