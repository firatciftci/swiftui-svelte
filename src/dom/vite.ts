import type { Config } from "@sveltejs/kit/vite";
import type { Dirent } from "node:fs";
import type { PreprocessorGroup } from "svelte/compiler";
import type { Plugin, ResolvedConfig, UserConfig } from "vite";
import {
  existsSync,
  mkdirSync,
  readdirSync,
  readFileSync,
  realpathSync,
  rmdirSync,
  rmSync,
  statSync,
  symlinkSync,
  writeFileSync,
} from "node:fs";
import path from "node:path";
import process from "node:process";
import type { IconsOptions, VectorIcon } from "../icons/types.ts";
import type { TailwindOptions } from "../tailwind/vite.ts";
import type { ImagesOptions, ImageTable } from "./image-table.ts";
import type { WebComponent } from "./preprocess.ts";
import {
  iconContext,
  iconNames,
  iconProblems,
  iconScanner,
  includedUses,
  resolveIcon,
} from "../icons/resolve.ts";
import { lucide, sf } from "../icons/sets.ts";
import { platformPlugin } from "../platform.ts";
import {
  routesModule,
  routesModuleId,
  routesWatchPaths,
  syncRoutes,
} from "../routes.ts";
import { requireRunes } from "../runes-mode.ts";
import { tailwindCheck } from "../tailwind/vite.ts";
import { nativeFunction, webCSS } from "./css-functions.ts";
import { imageFolders, imagesModule, readImages } from "./image-table.ts";
import { svelteNativeWebPreprocess } from "./preprocess.ts";

const extension = path.extname(import.meta.filename);
const library = path.dirname(import.meta.dirname);
const host = path.join(import.meta.dirname, "host");
const entryId = "virtual:sveltenative/entry";
const iconsId = "virtual:sveltenative/dom-icons";
const configId = "virtual:sveltenative/dom-config";
const imagesId = "virtual:sveltenative/dom-images";
const stylesId = "virtual:sveltenative/styles";
const tailwindId = "virtual:sveltenative/tailwind";
const appModules =
  /^(?:\$app|.*\/@sveltejs\/kit\/src\/runtime\/app)\/(environment|forms|navigation|paths|state|types)$/;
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

const routeFile = /^\+[^.]+\.(?:svelte|[jt]s)$/;
const stylesheet = /\.css(?:$|\?)|[?&]lang\.css$/;
const appHostFile = /^(?:error\.html$|service-worker(?:$|[./\\]))/;

function isInside(file: string, folder: string): boolean {
  return file === folder || file.startsWith(`${folder}${path.sep}`);
}

function isHostInput(changed: string, source: string): boolean {
  return (
    isInside(changed, host) || appHostFile.test(path.relative(source, changed))
  );
}

function hostFile(file: string): string {
  const imported = JSON.stringify(file.split(path.sep).join("/"));
  if (!file.endsWith(".svelte")) return `export * from ${imported};\n`;
  return [
    "<script>",
    `  import Host from ${imported};`,
    "",
    "  const { children, ...props } = $props();",
    "</script>",
    "",
    "<Host {...props} {children} />",
    "",
  ].join("\n");
}

function filesIn(folder: string): Array<Dirent> {
  return readdirSync(folder, { recursive: true, withFileTypes: true });
}

function serviceWorkerIn(
  source: string,
  extensions: Array<string>,
): string | undefined {
  const name = path.join(source, "service-worker");
  return [name, path.join(name, "index")]
    .flatMap((base) => extensions.map((extension) => `${base}${extension}`))
    .find((file) => statSync(file, { throwIfNoEntry: false })?.isFile());
}

function hostFiles(
  source: string,
  generated: string,
  extensions: Array<string>,
): Map<string, string> {
  const files = new Map([
    [
      path.join(generated, "app.html"),
      readFileSync(path.join(host, "app.html"), "utf8"),
    ],
  ]);
  const routes = path.join(host, "routes");
  for (const entry of filesIn(routes)) {
    if (!entry.isFile() || !routeFile.test(entry.name)) continue;
    const file = path.join(entry.parentPath, entry.name);
    files.set(
      path.join(generated, "routes", path.relative(routes, file)),
      hostFile(file),
    );
  }
  const serviceWorker = serviceWorkerIn(source, extensions);
  if (serviceWorker != null) {
    const imported = JSON.stringify(serviceWorker.split(path.sep).join("/"));
    files.set(
      path.join(generated, `service-worker${path.extname(serviceWorker)}`),
      `import ${imported};\n`,
    );
  }
  const errorPage = path.join(source, "error.html");
  if (existsSync(errorPage))
    files.set(
      path.join(generated, "error.html"),
      readFileSync(errorPage, "utf8"),
    );
  return files;
}

function writeHost({
  app,
  source,
  web,
  extensions,
}: {
  app: string;
  source: string;
  web: string;
  extensions: Array<string>;
}): void {
  const generated = path.join(web, "src");
  const files = hostFiles(source, generated, extensions);
  for (const [file, text] of files) {
    if (existsSync(file) && readFileSync(file, "utf8") === text) continue;
    mkdirSync(path.dirname(file), { recursive: true });
    writeFileSync(file, text);
  }
  const folders = new Array<string>();
  for (const entry of filesIn(generated)) {
    const file = path.join(entry.parentPath, entry.name);
    if (entry.isDirectory()) folders.push(file);
    else if (!files.has(file)) rmSync(file, { force: true });
  }
  const deepestFirst = folders.toSorted((a, b) => b.length - a.length);
  for (const folder of deepestFirst) {
    try {
      rmdirSync(folder);
    } catch {}
  }
  const assets = path.join(app, "static");
  const linked = path.join(web, "static");
  rmSync(linked, { force: true });
  if (existsSync(assets)) symlinkSync(assets, linked, "junction");
}

function webIcons(
  icons: IconsOptions | undefined,
  components: ReadonlyArray<WebComponent>,
): {
  module: (source: string, root: string) => string;
  refresh: (file: string) => void;
} {
  const configured = icons?.sets ?? [];
  const include = icons?.include ?? [];
  const missing = [lucide(), sf()].filter((added) =>
    configured.every((set) => set.prefix !== added.prefix),
  );
  const context = iconContext({
    ...icons,
    sets: [...configured, ...missing],
    default: { web: "lucide", ...icons?.default },
  });
  let scanner: ReturnType<typeof iconScanner> | undefined;
  return {
    module(source, root) {
      scanner ??= iconScanner(
        source,
        root,
        new Map(
          components.flatMap((entry): Array<[string, ReadonlyArray<string>]> =>
            entry.icons == null ? [] : [[entry.name, entry.icons]],
          ),
        ),
      );
      const uses = [...scanner.uses(), ...includedUses(include)];
      const problems = iconProblems(context, uses);
      if (problems.length > 0) throw new Error(problems.join("\n"));
      const vectors: Record<string, VectorIcon> = {};
      for (const name of iconNames(uses, include, "web")) {
        const resolved = resolveIcon(context, name, "web");
        if (resolved?.kind === "vector") vectors[name] = resolved.icon;
      }
      return `const icons = ${JSON.stringify(vectors)};\nexport default (name) => (Object.hasOwn(icons, name) ? icons[name] : undefined);\n`;
    },
    refresh(file) {
      scanner?.refresh(file);
    },
  };
}

function configModule(components: ReadonlyArray<WebComponent>): string {
  const configs = Object.fromEntries(
    components.flatMap((entry): Array<[string, unknown]> =>
      entry.config === undefined ? [] : [[entry.name, entry.config]],
    ),
  );
  return `const configs = ${JSON.stringify(configs)};\nexport default (element) => (Object.hasOwn(configs, element) ? configs[element] : undefined);\n`;
}

function appRootOf(user: UserConfig): string {
  if (user.root != null) return path.resolve(user.root);
  if ("configFile" in user && typeof user.configFile === "string")
    return path.dirname(path.resolve(user.configFile));
  return process.cwd();
}

function rooted(plugins: Array<Plugin>, root: () => string): Array<Plugin> {
  return plugins.map((plugin) => {
    const { configResolved } = plugin;
    if (typeof configResolved !== "function") return plugin;
    return {
      ...plugin,
      async configResolved(config) {
        const appRooted = Object.create(config, {
          root: { value: root() },
        }) as ResolvedConfig;
        await configResolved.call(this, appRooted);
      },
    };
  });
}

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
  icons: iconOptions,
  images: imageOptions,
  platformMarkup,
  components = [],
}: {
  entry?: string;
  tailwind?: TailwindOptions;
  icons?: IconsOptions;
  images?: ImagesOptions;
  platformMarkup?: "error" | "placeholder";
  components?: ReadonlyArray<WebComponent>;
  adapter?: Config["adapter"];
  svelte?: {
    extensions?: Array<string>;
    preprocess?: PreprocessorGroup | Array<PreprocessorGroup>;
  };
  kit?: Omit<Config, "adapter" | "preprocess" | "extensions" | "files">;
} = {}): Promise<Array<Plugin>> {
  const sveltekit = await optional(async () => import("@sveltejs/kit/vite"));
  if (sveltekit == null) {
    throw new Error(
      "svelteNativeWeb(): install @sveltejs/kit and @sveltejs/vite-plugin-svelte to build for the web.",
    );
  }
  let app = "";
  let web = "";
  let source = "";
  let entryFile = "";
  const extensions = kit.moduleExtensions ?? [".js", ".ts"];
  const envDir = kit.env?.dir ?? "";
  const preprocess = [svelteOptions.preprocess ?? []].flat();
  let images: ImageTable | undefined;
  const imageTable = (): ImageTable => {
    images ??= readImages(app, imageOptions);
    return images;
  };
  const kitPlugins = await sveltekit.sveltekit({
    ...kit,
    adapter,
    extensions: svelteOptions.extensions,
    preprocess: [
      svelteNativeWebPreprocess({
        platformMarkup,
        images: imageTable,
        components,
      }),
      ...preprocess,
    ],
    env: {
      ...kit.env,
      dir: path.isAbsolute(envDir) ? envDir : path.join("..", "..", envDir),
    },
  });
  const tailwindcss =
    tailwind == null
      ? null
      : await optional(async () => import("@tailwindcss/vite"));
  const icons = webIcons(iconOptions, components);
  let iconCode = "";
  const plugin: Plugin = {
    name: "sveltenative:web",
    enforce: "pre",
    config: {
      order: "pre",
      handler: (user, { command }) => {
        app = appRootOf(user);
        web = path.join(app, ".sveltenative", "web");
        source = path.resolve(app, path.dirname(entry));
        entryFile = path.resolve(app, entry);
        writeHost({ app, source, web, extensions });
        return {
          root: web,
          envDir:
            typeof user.envDir === "string"
              ? path.resolve(app, user.envDir)
              : (user.envDir ?? app),
          server: {
            fs: {
              allow: [
                app,
                library,
                ...Object.values(imageFolders(app, imageOptions)).flat(),
                ...components.map((entry) => path.dirname(entry.component)),
              ],
            },
          },
          define: {
            __SVELTENATIVE_DEV__: JSON.stringify(command === "serve"),
            __SVELTENATIVE_VERSION__: JSON.stringify(String(Date.now())),
          },
          optimizeDeps: { exclude: ["@sveltenative/core"] },
          ssr: { noExternal: [/^@sveltenative\//] },
        };
      },
    },
    configResolved(config) {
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
      syncRoutes(app, source);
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
      if (id === configId) return `\0${configId}`;
      if (id === imagesId) return `\0${imagesId}`;
      if (id === entryId) return entryFile;
      const appModule = appModules.exec(id.replaceAll("\\", "/"))?.[1];
      if (appModule != null && !isInsideKit(importer)) {
        const target = file("kit", appModule);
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
      if (id === `\0${routesModuleId}`) return routesModule(web, source);
      if (id === `\0${imagesId}`) return imagesModule(imageTable());
      if (id === `\0${configId}`) return configModule(components);
      if (id === `\0${iconsId}`) {
        iconCode = icons.module(source, app);
        return iconCode;
      }
      if (id !== `\0${stylesId}.js`) return;
      const imports = [
        path.join(import.meta.dirname, "base.css"),
        ...(tailwind == null
          ? []
          : [path.resolve(app, tailwind.css), tailwindId]),
      ];
      return imports
        .map((imported) => `import ${JSON.stringify(imported)};`)
        .join("\n");
    },
    configureServer(server) {
      const watched = routesWatchPaths(source);
      const refreshRoutes = (changed: string): void => {
        if (watched.every((folder) => !isInside(changed, folder))) return;
        syncRoutes(app, source);
        const routes = server.moduleGraph.getModuleById(`\0${routesModuleId}`);
        if (routes != null) server.moduleGraph.invalidateModule(routes);
      };
      const refreshIcons = (changed: string): void => {
        if (!changed.endsWith(".svelte") || !isInside(changed, source)) return;
        icons.refresh(changed);
        let next: string;
        try {
          next = icons.module(source, app);
        } catch (error) {
          server.config.logger.error(String(error));
          return;
        }
        if (next === iconCode) return;
        iconCode = next;
        const loaded = server.moduleGraph.getModuleById(`\0${iconsId}`);
        if (loaded == null) return;
        server.moduleGraph.invalidateModule(loaded);
        server.ws.send({ type: "full-reload" });
      };
      const imageInputs = Object.values(imageFolders(app, imageOptions)).flat();
      const refreshImages = (changed: string): void => {
        if (imageInputs.every((folder) => !isInside(changed, folder))) return;
        images = undefined;
        const loaded = server.moduleGraph.getModuleById(`\0${imagesId}`);
        if (loaded == null) return;
        server.moduleGraph.invalidateModule(loaded);
        server.ws.send({ type: "full-reload" });
      };
      server.watcher.add([source, host, ...imageInputs]);
      server.watcher.on("all", (_event, changed) => {
        if (isHostInput(changed, source))
          writeHost({ app, source, web, extensions });
        refreshRoutes(changed);
        refreshIcons(changed);
        refreshImages(changed);
      });
    },
  };
  return [
    plugin,
    platformPlugin("web"),
    ...kitPlugins,
    ...(tailwind == null ? [] : [tailwindCheck(tailwind, () => app)]),
    ...rooted(tailwindcss?.default() ?? [], () => app),
    {
      name: "sveltenative:web-css",
      enforce: "pre",
      transform(code, id) {
        if (!stylesheet.test(id) || !nativeFunction.test(code)) return;
        return { code: webCSS(code), map: null };
      },
    },
  ];
}

export { type WebComponent } from "./preprocess.ts";
