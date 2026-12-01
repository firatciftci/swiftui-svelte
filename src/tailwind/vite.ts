import type { FSWatcher, Plugin } from "vite";
import path from "node:path";
import { watchOutside } from "./watch.ts";

export type TailwindOptions = {
  css: string;
  sources?: Array<string>;
  fonts?: Record<string, string>;
  ignore?: Array<string>;
  strict?: boolean;
};

const ID = "virtual:sveltenative/tailwind";
const RESOLVED_ID = `\0${ID}`;

export function tailwind({
  css,
  sources = ["src"],
  fonts = {},
  ignore = [],
  strict = false,
}: TailwindOptions): Plugin {
  let root = "";
  let watched: Array<string> = [];
  let watcher: FSWatcher | null = null;
  return {
    name: "sveltenative:tailwind",
    enforce: "pre",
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
      const { buildClassTable } = await import("./build.ts");
      const { table, warnings, files } = await buildClassTable({
        root,
        css,
        sources,
        fonts,
        ignore,
      });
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
    transform(code, id) {
      if (
        id.includes("\0") ||
        id.endsWith(".svelte") ||
        !/\bimport\s*\{[^}]*\bmountApp\b[^}]*\}\s*from\b/.test(code)
      )
        return null;
      return { code: `import "${ID}";\n${code}`, map: null };
    },
  };
}
