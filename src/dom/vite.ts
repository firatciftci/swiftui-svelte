import type { Config } from "@sveltejs/kit/vite";
import type { PreprocessorGroup } from "svelte/compiler";
import type { Plugin } from "vite";
import { existsSync, realpathSync } from "node:fs";
import path from "node:path";
import process from "node:process";
import type { TailwindOptions } from "../tailwind/vite.ts";
import { platformPlugin } from "../platform.ts";
import {
  routesModule,
  routesModuleId,
  routesWatchPaths,
  syncRoutes,
} from "../routes.ts";
import { requireRunes } from "../runes-mode.ts";
import { tailwindCheck } from "../tailwind/vite.ts";
import { iconsModule } from "./icons.ts";
import { svelteNativeWebPreprocess } from "./preprocess.ts";

const extension = path.extname(import.meta.filename);
const library = path.dirname(import.meta.dirname);
const host = path.join(import.meta.dirname, "host");
const entryId = "virtual:sveltenative/entry";
const iconsId = "virtual:sveltenative/dom-icons";
const stylesId = "virtual:sveltenative/styles";
const tailwindId = "virtual:sveltenative/tailwind";
const appModules =
  /^\$app\/(?:environment|forms|navigation|paths|state|types)$/;
const swapped =
  /(?:^|\/)(?:renderer|app|start\.svelte|environment)(?:\.[jt]s)?$/;

function file(...parts: Array<string>): string {
  return `${path.join(library, ...parts)}${extension}`;
}

const swaps = new Map([
  [file("renderer"), file("dom", "renderer")],
  [file("app"), file("dom", "app")],
  [file("kit", "start.svelte"), file("dom", "kit.svelte")],
  [file("kit", "environment"), file("dom", "kit-environment")],
]);

function realpath(target: string): string {
  try {
    return realpathSync(target);
  } catch {
    return target;
  }
}

const realSwaps = new Map([...swaps].map(([from, to]) => [realpath(from), to]));

async function optional<T>(load: () => Promise<T>): Promise<T | null> {
  try {
    return await load();
  } catch {
    return null;
  }
}

function isInsideKit(importer: string | undefined): boolean {
  return importer?.includes("/@sveltejs/kit/") ?? false;
}

export async function svelteNativeWeb({
  entry = "src/main.ts",
  tailwind,
  adapter,
  svelte: svelteOptions = {},
  kit = {},
}: {
  entry?: string;
  tailwind?: TailwindOptions;
  adapter?: Config["adapter"];
  svelte?: {
    extensions?: Array<string>;
    preprocess?: PreprocessorGroup | Array<PreprocessorGroup>;
  };
  kit?: Omit<Config, "adapter" | "preprocess" | "extensions" | "files">;
} = {}): Promise<Array<Plugin>> {
  const cwd = process.cwd();
  const sveltekit = await optional(async () => import("@sveltejs/kit/vite"));
  if (sveltekit == null) {
    throw new Error(
      "svelteNativeWeb(): install @sveltejs/kit and @sveltejs/vite-plugin-svelte to build for the web.",
    );
  }
  const source = path.resolve(cwd, path.dirname(entry));
  const entryFile = path.resolve(cwd, entry);
  const preprocess = [svelteOptions.preprocess ?? []].flat();
  const missing = path.join(host, "none");
  const kitPlugins = await sveltekit.sveltekit({
    ...kit,
    adapter,
    extensions: svelteOptions.extensions,
    preprocess: [svelteNativeWebPreprocess(), ...preprocess],
    files: {
      src: source,
      routes: path.join(host, "routes"),
      appTemplate: path.join(host, "app.html"),
      params: missing,
      hooks: { client: missing, server: missing, universal: missing },
      assets: path.join(cwd, "static"),
    },
  });
  const tailwindcss =
    tailwind == null
      ? null
      : await optional(async () => import("@tailwindcss/vite"));
  let root = cwd;
  let iconCode = "";
  const plugin: Plugin = {
    name: "sveltenative:web",
    enforce: "pre",
    config: (_user, { command }) => ({
      define: {
        __SVELTENATIVE_DEV__: JSON.stringify(command === "serve"),
        __SVELTENATIVE_VERSION__: JSON.stringify(String(Date.now())),
      },
      optimizeDeps: { exclude: ["@sveltenative/core"] },
      ssr: { noExternal: [/^@sveltenative\//] },
    }),
    configResolved(config) {
      root = config.root;
      requireRunes(config.plugins);
      const names = config.plugins.map((candidate) => candidate.name);
      if (names.includes("sveltenative")) {
        throw new Error(
          "svelteNativeWeb(): remove svelteNative() from this config. Build the native app and the web app with separate Vite configs.",
        );
      }
      if (
        names.filter((name) => name === "vite-plugin-svelte:config").length > 1
      ) {
        throw new Error(
          "svelteNativeWeb(): remove svelte() from this config. svelteNativeWeb() adds vite-plugin-svelte with the web options itself.",
        );
      }
    },
    buildStart() {
      syncRoutes(root, source);
      if (!existsSync(entryFile)) {
        throw new Error(
          `svelteNativeWeb(): there's no entry file at ${entry}. Pass the file that calls mountApp, such as svelteNativeWeb({ entry: "src/main.ts" }).`,
        );
      }
      for (const folder of routesWatchPaths(source)) this.addWatchFile(folder);
    },
    async resolveId(id, importer) {
      if (id === routesModuleId) return `\0${routesModuleId}`;
      if (id === stylesId) return `\0${stylesId}.js`;
      if (id === iconsId) return `\0${iconsId}`;
      if (id === entryId) return entryFile;
      if (appModules.test(id) && !isInsideKit(importer)) {
        const target = file("kit", id.slice("$app/".length));
        return swaps.get(target) ?? target;
      }
      if (!swapped.test(id)) return;
      const resolved = await this.resolve(id, importer, { skipSelf: true });
      if (resolved == null) return;
      const target = realSwaps.get(
        realpath(resolved.id.split("?", 1)[0] ?? ""),
      );
      return target ?? undefined;
    },
    load(id) {
      if (id === `\0${routesModuleId}`) return routesModule(root, source);
      if (id === `\0${iconsId}`) {
        iconCode = iconsModule(root, source);
        return iconCode;
      }
      if (id !== `\0${stylesId}.js`) return;
      const imports = [
        path.join(import.meta.dirname, "base.css"),
        ...(tailwind == null
          ? []
          : [path.resolve(root, tailwind.css), tailwindId]),
      ];
      return imports
        .map((imported) => `import ${JSON.stringify(imported)};`)
        .join("\n");
    },
    configureServer(server) {
      const watched = routesWatchPaths(source);
      const refreshRoutes = (changed: string): void => {
        const isRoute = watched.some(
          (folder) =>
            changed === folder || changed.startsWith(`${folder}${path.sep}`),
        );
        if (!isRoute) return;
        syncRoutes(root, source);
        const routes = server.moduleGraph.getModuleById(`\0${routesModuleId}`);
        if (routes != null) server.moduleGraph.invalidateModule(routes);
      };
      const refreshIcons = (changed: string): void => {
        if (iconCode === "" || !changed.startsWith(source)) return;
        const next = iconsModule(root, source);
        if (next === iconCode) return;
        iconCode = next;
        const icons = server.moduleGraph.getModuleById(`\0${iconsId}`);
        if (icons == null) return;
        server.moduleGraph.invalidateModule(icons);
        server.ws.send({ type: "full-reload" });
      };
      server.watcher.on("all", (_event, changed) => {
        refreshRoutes(changed);
        refreshIcons(changed);
      });
    },
  };
  return [
    plugin,
    platformPlugin("web"),
    ...kitPlugins,
    ...(tailwind == null ? [] : [tailwindCheck(tailwind)]),
    ...(tailwindcss?.default() ?? []),
  ];
}
