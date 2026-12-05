import type { Plugin } from "vite";
import { svelte } from "@sveltejs/vite-plugin-svelte";
import { renameSync } from "node:fs";
import path from "node:path";
import { defineConfig } from "vite";
import { wuchale } from "wuchale/vite";
import { bytecodeFile, compileBytecode } from "./src/hermes.ts";
import { svelteNative } from "./src/vite.ts";

const fixtures = "Tests/SvelteNativeTests/Fixtures";
const hermesOutput = ".build/hermes-fixtures";
const bundles = new Map([
  ["app", "test/native.ts"],
  ["web", "test/web/native.ts"],
  ["ecosystem", "test/ecosystem/native.ts"],
]);

function hermesFixtures(file: string): Plugin {
  return {
    name: "hermes-fixtures",
    closeBundle() {
      const bytecode = bytecodeFile(`${hermesOutput}/${file}.js`);
      renameSync(bytecode, `${fixtures}/${file}.hbc`);
      renameSync(`${bytecode}.map`, `${fixtures}/${file}.hbc.map`);
      if (file === "app")
        compileBytecode(import.meta.dirname, `${fixtures}/sourcemap.js`);
    },
  };
}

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
      svelteNative({
        entry,
        outFile: `${isHermes ? hermesOutput : fixtures}/${file}.js`,
        hermes: isHermes,
      }),
      ...(isHermes ? [hermesFixtures(file)] : []),
    ],
    build: { minify: true, sourcemap: false },
    resolve: {
      alias: { "@sveltenative/core": path.join(import.meta.dirname, "src") },
    },
  };
});
