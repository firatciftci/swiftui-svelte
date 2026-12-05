import type { ViteDevServer } from "vite";
import {
  cpSync,
  mkdirSync,
  mkdtempSync,
  readdirSync,
  readFileSync,
  realpathSync,
  rmSync,
  symlinkSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { setTimeout as sleep } from "node:timers/promises";
import { createServer } from "vite";
import { startRunner } from "@sveltenative/core/hmr";
import { sharedSpecifiers } from "../src/native-environment.ts";
import { byTestId } from "./bridge.ts";

export const repository = path.resolve(import.meta.dirname, "..");

export async function until<T>(read: () => T | null | undefined): Promise<T> {
  for (let attempt = 0; attempt < 100; attempt++) {
    const value = read();
    if (value != null) return value;
    await new Promise((resolve) => setTimeout(resolve, 50));
  }
  throw new Error("The condition never held.");
}

class NodeEventSource {
  readonly #controller = new AbortController();
  readonly #listeners: Array<(event: { data: string }) => void> = [];

  constructor(url: string) {
    void this.#read(url).catch(() => {});
  }

  async #read(url: string): Promise<void> {
    const response = await fetch(url, { signal: this.#controller.signal });
    if (response.body == null) return;
    const decoder = new TextDecoder();
    let buffer = "";
    for await (const chunk of response.body) {
      buffer += decoder.decode(chunk, { stream: true });
      const messages = buffer.split("\n\n");
      buffer = messages.pop() ?? "";
      for (const message of messages) {
        const data = message.replace(/^data: /, "");
        for (const listener of this.#listeners) listener({ data });
      }
    }
  }

  addEventListener(
    _type: "message",
    listener: (event: { data: string }) => void,
  ): void {
    this.#listeners.push(listener);
  }

  close(): void {
    this.#controller.abort();
  }
}

export function label(): string | undefined {
  return byTestId("label")?.children[0]?.text;
}

const changeThrottle = 50;
const watchedRoots = new Set<string>();
const lastChanges = new Map<string, number>();
const changeWaiters = new Map<string, Array<() => void>>();

function watch(server: ViteDevServer, root: string): void {
  watchedRoots.add(root);
  server.watcher.on("change", (file) => {
    lastChanges.set(file, performance.now());
    const waiters = changeWaiters.get(file) ?? [];
    changeWaiters.delete(file);
    for (const resolve of waiters) resolve();
  });
}

export async function edit(
  file: string,
  change: (source: string) => string,
): Promise<string> {
  const lastChange = lastChanges.get(file);
  if (lastChange != null) {
    await sleep(lastChange + changeThrottle * 2 - performance.now());
  }
  const source = readFileSync(file, "utf8");
  const isWatched = [...watchedRoots].some((root) =>
    file.startsWith(root + path.sep),
  );
  const changed = isWatched
    ? new Promise<void>((resolve) => {
        changeWaiters.set(file, [...(changeWaiters.get(file) ?? []), resolve]);
      })
    : null;
  writeFileSync(file, change(source));
  await changed;
  return source;
}

export type App = {
  root: string;
  outFile: string;
  endpoint: string;
  server: ViteDevServer;
  errors: Array<Error>;
  recoveries: () => number;
  close: () => Promise<void>;
};

export async function startApp(
  prepare: (root: string) => void | Promise<void> = () => {},
  { hermes = false } = {},
): Promise<App> {
  const root = realpathSync(
    mkdtempSync(path.join(tmpdir(), "sveltenative-hmr-")),
  );
  cpSync(path.join(import.meta.dirname, "hmr"), root, { recursive: true });
  const modules = path.join(root, "node_modules");
  const installed = path.join(repository, "node_modules");
  mkdirSync(modules);
  for (const name of readdirSync(installed)) {
    if (!name.startsWith(".")) {
      symlinkSync(path.join(installed, name), path.join(modules, name));
    }
  }
  cpSync(
    path.join(root, "packages", "greeting"),
    path.join(modules, "greeting"),
    { recursive: true },
  );
  writeFileSync(
    path.join(root, "vite.config.mjs"),
    `import { svelte } from "@sveltejs/vite-plugin-svelte";
import { tailwind } from ${JSON.stringify(path.join(repository, "src/tailwind/vite.ts"))};
import { svelteNative } from ${JSON.stringify(path.join(repository, "src/vite.ts"))};

export default {
  plugins: [
    svelte({
      configFile: false,
      compilerOptions: { experimental: { customRenderer: "@sveltenative/core/renderer" } },
    }),
    tailwind({ css: "src/app.css", sources: ["src"] }),
    svelteNative({ entry: "src/main.ts", outFile: "out/app.js", hermes: ${String(hermes)} }),
  ],
  resolve: { alias: { "@sveltenative/core": ${JSON.stringify(path.join(repository, "src"))} } },
  server: { fs: { allow: [${JSON.stringify(root)}, ${JSON.stringify(repository)}] } },
};
`,
  );
  await prepare(root);
  const server: ViteDevServer = await createServer({
    root,
    configFile: path.join(root, "vite.config.mjs"),
    logLevel: "silent",
    server: { port: 0 },
  });
  await server.listen();
  watch(server, root);
  const address = server.httpServer?.address();
  const port = typeof address === "object" ? address?.port : null;
  const endpoint = `http://localhost:${port}/@sveltenative`;
  Object.assign(globalThis, { EventSource: NodeEventSource });
  const errors: Array<Error> = [];
  let recoveries = 0;
  const running = startRunner({
    endpoint,
    entry: "/src/main.ts",
    modules: Object.fromEntries(
      sharedSpecifiers(repository).map((specifier) => [
        `swiftui://${specifier}`,
        async () => {
          const module: unknown = await import(/* @vite-ignore */ specifier);
          return module;
        },
      ]),
    ),
    onError: (error) => {
      errors.push(error);
    },
    onRecover: () => {
      recoveries += 1;
    },
  });
  globalThis.__svelteMount(901, "default", '{"props":{},"actions":[]}');
  await running;
  await new Promise((resolve) => setTimeout(resolve, 0));
  return {
    root,
    outFile: path.join(root, "out", "app.js"),
    endpoint,
    server,
    errors,
    recoveries: () => recoveries,
    close: async () => {
      await server.close();
      watchedRoots.delete(root);
      rmSync(root, { recursive: true, force: true });
    },
  };
}
