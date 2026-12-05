import type { Plugin } from "vite";
import { svelte } from "@sveltejs/vite-plugin-svelte";
import { Buffer } from "node:buffer";
import { readFileSync, renameSync, writeFileSync } from "node:fs";
import path from "node:path";
import { defineConfig } from "vite";
import { wuchale } from "wuchale/vite";
import { bytecodeFile, compileBytecode, compileModule } from "./src/hermes.ts";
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
    async closeBundle() {
      const bytecode = bytecodeFile(`${hermesOutput}/${file}.js`);
      renameSync(bytecode, `${fixtures}/${file}.hbc`);
      renameSync(`${bytecode}.map`, `${fixtures}/${file}.hbc.map`);
      if (file !== "app") return;
      compileBytecode(import.meta.dirname, `${fixtures}/sourcemap.js`);
      const module = await compileModule(
        import.meta.dirname,
        readFileSync(`${fixtures}/module.js`, "utf8"),
      );
      writeFileSync(
        `${fixtures}/module.hbc`,
        Buffer.from(module.bytecode, "base64"),
      );
      writeFileSync(`${fixtures}/module.hbc.map`, module.map);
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
