import type { FSWatcher, Plugin } from "vite";
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import type { BuildResult } from "./build.ts";
import type { LoweredMarkup, Subjects } from "./lower.ts";
import { watchOutside } from "./watch.ts";

export type TailwindOptions = {
  css: string;
  sources?: Array<string>;
  fonts?: Record<string, string>;
  ignore?: Array<string>;
  strict?: boolean;
  tokens?: { ts?: string; swift?: string };
};

const ID = "virtual:sveltenative/tailwind";
const RESOLVED_ID = `\0${ID}`;

function writeChanged(file: string, text: string): void {
  if (existsSync(file) && readFileSync(file, "utf8") === text) return;
  mkdirSync(path.dirname(file), { recursive: true });
  writeFileSync(file, text);
}

export function tailwind({
  css,
  sources = ["src"],
  fonts = {},
  ignore = [],
  strict = false,
  tokens,
}: TailwindOptions): Plugin {
  let root = "";
  let watched: Array<string> = [];
  let watcher: FSWatcher | null = null;
  let lowering: Promise<{ result: BuildResult; globals: Subjects }> | null =
    null;
  const build = async (): Promise<BuildResult> => {
    const { buildClassTable } = await import("./build.ts");
    const result = await buildClassTable({
      root,
      css,
      sources,
      fonts,
      ignore,
      tokens: tokens != null,
    });
    if (tokens?.ts != null || tokens?.swift != null) {
      const { swiftOf, typescriptOf } = await import("./tokens.ts");
      if (tokens.ts != null)
        writeChanged(
          path.resolve(root, tokens.ts),
          typescriptOf(result.tokens),
        );
      if (tokens.swift != null)
        writeChanged(
          path.resolve(root, tokens.swift),
          swiftOf(result.tokens, path.basename(tokens.swift, ".swift")),
        );
    }
    return result;
  };
  const scan = async (): Promise<{
    result: BuildResult;
    globals: Subjects;
  }> => {
    const { globalSubjects } = await import("./lower.ts");
    const result = await build();
    const globals: Subjects = [];
    for (const file of result.files)
      if (file.endsWith(".svelte"))
        globals.push(...globalSubjects(readFileSync(file, "utf8")));
    return { result, globals };
  };
  const lower = async (
    code: string,
    id: string,
  ): Promise<LoweredMarkup | null> => {
    const { lowerMarkup } = await import("./lower.ts");
    lowering ??= scan();
    const { result, globals } = await lowering;
    return lowerMarkup(code, result.table, id, globals);
  };
  return {
    name: "sveltenative:tailwind",
    enforce: "pre",
    api: {
      sync: async () => {
        await build();
      },
    },
    configResolved(config) {
      ({ root } = config);
    },
    configureServer(server) {
      ({ watcher } = server);
    },
    resolveId(source) {
      return source === ID ? RESOLVED_ID : null;
    },
    async load(id) {
      if (id !== RESOLVED_ID) return null;
      const { table, warnings, files } = await build();
      if (this.environment.mode !== "dev")
        for (const file of files) this.addWatchFile(file);
      else if (watcher != null) watchOutside(watcher, root, files);
      if (strict && warnings.length > 0)
        this.error(
          `Strict mode doesn't allow these classes:\n${warnings.join("\n")}`,
        );
      for (const warning of warnings) this.warn(warning);
      watched = files;
      return `import { registerClasses } from "@sveltenative/swiftui/renderer";\nregisterClasses(${JSON.stringify(table)});\nimport.meta.hot?.accept();\n`;
    },
    hotUpdate({ file, modules }) {
      lowering = null;
      const { moduleGraph } = this.environment;
      const module = moduleGraph.getModuleById(RESOLVED_ID);
      if (
        module == null ||
        watched.every(
          (watch) => file !== watch && !file.startsWith(`${watch}${path.sep}`),
        )
      )
        return;
      moduleGraph.invalidateModule(module);
      if (file === path.resolve(root, css)) {
        this.environment.hot.send({ type: "full-reload" });
        return [];
      }
      return [module, ...modules.filter((other) => other !== module)];
    },
    async transform(code, id) {
      if (id.includes("\0")) return null;
      if (id.endsWith(".svelte"))
        return code.includes("<div") ? lower(code, id) : null;
      if (!/\bimport\s*\{[^}]*\bmountApp\b[^}]*\}\s*from\b/.test(code))
        return null;
      return { code: `import "${ID}";\n${code}`, map: null };
    },
  };
}
