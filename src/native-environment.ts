import type { IncomingMessage, ServerResponse } from "node:http";
import type {
  EnvironmentOptions,
  HotChannel,
  HotChannelClient,
  HotChannelListener,
  HotPayload,
  NormalizedHotChannelClient,
  Plugin,
  ResolvedConfig,
  Rollup,
  ViteDevServer,
} from "vite";
import { existsSync, readFileSync, utimesSync } from "node:fs";
import { createRequire } from "node:module";
import { networkInterfaces } from "node:os";
import path from "node:path";
import { build, DevEnvironment } from "vite";
import { devtoolsMessage } from "./devtools/broker.ts";
import {
  createDevtoolsServer,
  devtoolsRoutes,
  isLocalClient,
} from "./devtools/server.ts";
import { bytecodeFile } from "./hermes.ts";
import { moduleSource } from "./module-source.ts";
import { routesModuleId } from "./routes.ts";

export const nativeEnvironment = "native";
const sharedPrefix = "swiftui://";
const viteClient = "swiftui://vite/client";
const endpointPath = "/@sveltenative";
const bootstrapId = "virtual:sveltenative/bootstrap";
const devRuntimeId = "rolldown/experimental/runtime";
const nested = "sveltenative:shared";
const notNative = new Set([
  "./create",
  "./dom/addon",
  "./eslint",
  "./hmr",
  "./preprocess",
  "./tailwind",
  "./testing",
  "./vite",
]);

type NativeChannel = {
  channel: HotChannel & { reload: () => void };
  connect: (response: ServerResponse, isLocal: boolean) => void;
  emit: (event: string, data: unknown) => void;
  sendToLocalApp: (payload: HotPayload) => void;
  hasLocalApp: () => boolean;
};

function runtimeExports(
  file: string,
  isExcluded: (key: string) => boolean,
): Array<string> {
  const { name, exports } = JSON.parse(readFileSync(file, "utf8")) as {
    name: string;
    exports: Record<string, string | Record<string, string>>;
  };
  const found: Array<string> = [];
  for (const [key, target] of Object.entries(exports)) {
    const files =
      typeof target === "string"
        ? [target]
        : Object.entries(target)
            .filter(([condition]) => condition !== "types")
            .map(([, value]) => value);
    if (isExcluded(key) || files.every((value) => !value.endsWith(".js")))
      continue;
    found.push(key === "." ? name : `${name}/${key.slice(2)}`);
  }
  return found;
}

export function sharedSpecifiers(root: string): Array<string> {
  const require = createRequire(path.join(root, "package.json"));
  return [
    ...runtimeExports(require.resolve("svelte/package.json"), (key) =>
      /compiler|server|^\.\/internal$/.test(key),
    ),
    ...runtimeExports(
      path.resolve(import.meta.dirname, "../package.json"),
      (key) => notNative.has(key),
    ),
  ];
}

function eventMessage(payload: HotPayload): string {
  return `data: ${JSON.stringify(payload)}\n\n`;
}

export function createNativeChannel(outFile: () => string): NativeChannel {
  const clients = new Map<ServerResponse, boolean>();
  const listeners = new Map<string, Set<HotChannelListener>>();
  const broadcast = (payload: HotPayload): void => {
    const message = eventMessage(payload);
    for (const client of clients.keys()) client.write(message);
  };
  const localApp = (): ServerResponse | undefined => {
    let latest: ServerResponse | undefined;
    for (const [client, isLocal] of clients) if (isLocal) latest = client;
    return latest;
  };
  const client: HotChannelClient = { send: broadcast };
  const emit = (event: string, data: unknown): void => {
    const registered = listeners.get(event) ?? [];
    for (const listener of registered) listener(data, client);
  };
  const reload = (): void => {
    const now = new Date();
    for (const file of [outFile(), bytecodeFile(outFile())])
      if (existsSync(file)) utimesSync(file, now, now);
  };
  const channel: HotChannel & { reload: () => void } = {
    reload,
    send(payload) {
      if (payload.type === "full-reload") reload();
      else broadcast(payload);
    },
    on(event: string, listener: HotChannelListener) {
      const registered = listeners.get(event) ?? new Set();
      registered.add(listener);
      listeners.set(event, registered);
    },
    off(event: string, listener: HotChannelListener) {
      listeners.get(event)?.delete(listener);
    },
    close() {
      for (const response of clients.keys()) response.end();
      clients.clear();
    },
  };
  const connect = (response: ServerResponse, isLocal: boolean): void => {
    response.writeHead(200, {
      "Content-Type": "text/event-stream",
      "Cache-Control": "no-cache",
      Connection: "keep-alive",
    });
    response.write(`data: ${JSON.stringify({ type: "connected" })}\n\n`);
    clients.set(response, isLocal);
    response.on("close", () => clients.delete(response));
    emit("connection", undefined);
  };
  return {
    channel,
    connect,
    emit,
    sendToLocalApp: (payload) => {
      localApp()?.write(eventMessage(payload));
    },
    hasLocalApp: () => localApp() != null,
  };
}

export function nativeEnvironmentOptions({
  channel,
  root,
  entry,
  optimizeDeps,
}: {
  channel: HotChannel;
  root: string;
  entry: string;
  optimizeDeps:
    | { include?: Array<string>; exclude?: Array<string> }
    | undefined;
}): EnvironmentOptions {
  const shared = sharedSpecifiers(root);
  return {
    consumer: "client",
    optimizeDeps: {
      entries: [
        entry,
        `${path.posix.dirname(entry)}/**/*.{js,ts,svelte}`,
        `!${path.posix.dirname(entry)}/**/*.d.ts`,
      ],
      include: (optimizeDeps?.include ?? []).filter(
        (dependency) => !shared.includes(dependency),
      ),
      exclude: [...(optimizeDeps?.exclude ?? []), ...shared],
    },
    dev: {
      moduleRunnerTransform: true,
      createEnvironment: (name, config) =>
        new DevEnvironment(name, config, { hot: true, transport: channel }),
    },
  };
}

function withoutQuery(id: string): string {
  return id.split("?", 1)[0] ?? id;
}

export function sharedModulesPlugin(): Plugin {
  let shared: Promise<Map<string, string>> | null = null;
  return {
    name: "sveltenative:shared-modules",
    resolveId: {
      order: "pre",
      async handler(id, importer, options) {
        if (
          id.startsWith("\0") ||
          id.startsWith(sharedPrefix) ||
          options.custom?.[nested] === true ||
          this.environment.name !== nativeEnvironment
        )
          return null;
        const custom = { ...options.custom, [nested]: true };
        const { root } = this.environment.config;
        const resolveShared = async (): Promise<Map<string, string>> => {
          const pairs = await Promise.all(
            sharedSpecifiers(root).map(async (specifier) => {
              const resolve = async (
                from: string,
              ): Promise<Rollup.ResolvedId | null> =>
                this.resolve(specifier, from, { skipSelf: true, custom });
              const direct = await resolve(path.join(root, "index.js"));
              const resolved =
                direct?.id.startsWith("\0") === true
                  ? await resolve(direct.id)
                  : direct;
              return [withoutQuery(resolved?.id ?? ""), specifier] as const;
            }),
          );
          return new Map(pairs);
        };
        shared ??= resolveShared();
        const resolved = await this.resolve(id, importer, {
          ...options,
          skipSelf: true,
          custom,
        });
        if (resolved == null) return null;
        const map = await shared;
        const specifier = map.get(withoutQuery(resolved.id));
        return specifier == null
          ? resolved
          : { id: sharedPrefix + specifier, external: true };
      },
    },
  };
}

type DevtoolsListener = (
  data: unknown,
  client: NormalizedHotChannelClient,
) => void;

interface DevtoolsChannel {
  on: (event: string, listener: DevtoolsListener) => void;
  off: (event: string, listener: DevtoolsListener) => void;
  send: (event: string | HotPayload, data?: unknown) => void;
}

const isDevtools = (event: string): boolean =>
  event.startsWith("svelte-devtools:");

export function devtoolsBridgePlugin(): Plugin {
  return {
    name: "sveltenative:devtools-bridge",
    apply: "serve",
    configureServer: {
      order: "pre",
      handler(server) {
        const native: DevtoolsChannel | undefined =
          server.environments[nativeEnvironment]?.hot;
        const hot: DevtoolsChannel = server.environments.client.hot;
        if (
          native == null ||
          server.config.plugins.every(
            (plugin) => plugin.name !== "vite-devtools-svelte",
          )
        )
          return;
        const on = hot.on.bind(hot);
        const off = hot.off.bind(hot);
        const send = hot.send.bind(hot);
        Object.assign(hot, {
          on(event: string, listener: DevtoolsListener) {
            on(event, listener);
            if (isDevtools(event)) native.on(event, listener);
          },
          off(event: string, listener: DevtoolsListener) {
            off(event, listener);
            if (isDevtools(event)) native.off(event, listener);
          },
          send(event: string | HotPayload, data?: unknown) {
            if (typeof event !== "string") {
              send(event);
              return;
            }
            send(event, data);
            if (isDevtools(event)) native.send(event, data);
          },
        });
      },
    },
  };
}

async function body(request: IncomingMessage): Promise<HotPayload> {
  let text = "";
  for await (const chunk of request) text += String(chunk);
  return JSON.parse(text) as HotPayload;
}

function isClientRequest(payload: HotPayload, base: string): boolean {
  if (payload.type !== "custom" || payload.event !== "vite:invoke")
    return false;
  const { name, data } = payload.data as { name: string; data: Array<unknown> };
  return (
    name === "fetchModule" && data[0] === path.posix.join(base, "@vite/client")
  );
}

export function networkHost(
  host: string | boolean | undefined,
): string | undefined {
  if (host === true || ["0.0.0.0", "::"].includes(String(host))) {
    const candidates: Array<{ name: string; address: string }> = [];
    for (const [name, addresses] of Object.entries(networkInterfaces())) {
      const entries = addresses ?? [];
      for (const { family, internal, address } of entries) {
        if (family === "IPv4" && !internal) candidates.push({ name, address });
      }
    }
    return (
      candidates.find(({ name }) => name.startsWith("en")) ?? candidates[0]
    )?.address;
  }
  return typeof host !== "string" ||
    host === "localhost" ||
    /^(?:127\.|::1$|::ffff:127\.)/.test(host)
    ? undefined
    : host;
}

const devtoolsApp = `/@fs${path.join(
  import.meta.dirname,
  "devtools",
  `app${path.extname(import.meta.filename)}`,
)}`;

function origin({ config, httpServer }: ViteDevServer): string {
  const address = httpServer?.address();
  const port = typeof address === "object" ? address?.port : null;
  const { host, https } = config.server;
  const name = networkHost(host) ?? "localhost";
  const authority = name.includes(":") ? `[${name}]` : name;
  return `${https == null ? "http" : "https"}://${authority}:${port ?? ""}`;
}

function defines(config: ResolvedConfig): string {
  const entries: Array<string> = [];
  const defined = Object.entries(config.define ?? {});
  for (const [key, value] of defined) {
    if (key.startsWith("import.meta.")) continue;
    const code = typeof value === "string" ? value : JSON.stringify(value);
    entries.push(`[${JSON.stringify(key)}, ${code}]`);
  }
  return `for (const [key, value] of [${entries.join(", ")}]) {
  const segments = key.split(".");
  const last = segments.pop();
  let target = globalThis;
  for (const segment of segments) target = target[segment] ??= {};
  target[last] = value;
}`;
}

function bootstrapModule(server: ViteDevServer, entry: string): string {
  const { config } = server;
  const modules = sharedSpecifiers(config.root).map(
    (specifier) =>
      `    ${JSON.stringify(sharedPrefix + specifier)}: () => import(${JSON.stringify(specifier)}),`,
  );
  return `import "@sveltenative/core/renderer";
import { startRunner } from "@sveltenative/core/hmr";
${defines(config)}
startRunner({
  endpoint: ${JSON.stringify(`${origin(server)}${endpointPath}`)},
  entry: ${JSON.stringify(`/${path.relative(config.root, entry)}`)},
  devtools: ${JSON.stringify(devtoolsApp)},
  modules: {
${modules.join("\n")}
  },
});
`;
}

export const bootstrapName = "sveltenative:bootstrap";

const routeSlot = path.join(
  import.meta.dirname,
  "kit",
  `route-slot${path.extname(import.meta.filename)}`,
);

function bootstrapPlugin(code: string): Plugin {
  return {
    name: bootstrapName,
    config: () => ({
      build: {
        lib: { entry: bootstrapId },
        rolldownOptions: { output: { comments: { jsdoc: false } } },
      },
    }),
    resolveId: {
      order: "pre",
      handler: (id) => {
        if (id === routesModuleId) return routeSlot;
        if (id === devRuntimeId) return `\0${devRuntimeId}`;
        return id.endsWith(bootstrapId) ? `\0${bootstrapId}` : undefined;
      },
    },
    load: (id) => {
      if (id === `\0${devRuntimeId}`) return "export class DevRuntime {}";
      return id === `\0${bootstrapId}` ? code : undefined;
    },
    transform: {
      filter: { id: /\/vite\/dist\/node\/module-runner\.js$/ },
      handler: (source) =>
        source.replace(
          "return import(filepath);",
          'throw new Error("The app imports external modules through its own evaluator.");',
        ),
    },
  };
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return value != null && typeof value === "object";
}

async function bytecodeFields(
  compile: (source: string) => Promise<{ bytecode: string; map: string }>,
  code: string,
): Promise<Record<string, string>> {
  try {
    const { bytecode, map } = await compile(moduleSource(code));
    return { bytecode, bytecodeMap: map };
  } catch {
    return {};
  }
}

function withBytecode(
  compile: (source: string) => Promise<{ bytecode: string; map: string }>,
): (answer: unknown) => Promise<unknown> {
  const compiled = new Map<
    string,
    { code: string; fields: Promise<Record<string, string>> }
  >();
  return async (answer) => {
    const result = isRecord(answer) ? answer.result : undefined;
    if (
      !isRecord(answer) ||
      !isRecord(result) ||
      typeof result.code !== "string" ||
      typeof result.url !== "string"
    )
      return answer;
    const { code, url } = result;
    let entry = compiled.get(url);
    if (entry?.code !== code) {
      entry = { code, fields: bytecodeFields(compile, code) };
      compiled.set(url, entry);
    }
    return { ...answer, result: { ...result, ...(await entry.fields) } };
  };
}

export function serveNative({
  server,
  native,
  entry,
  outFile,
  compile,
}: {
  server: ViteDevServer;
  native: NativeChannel;
  entry: string;
  outFile: string;
  compile:
    | ((source: string) => Promise<{ bytecode: string; map: string }>)
    | undefined;
}): void {
  const environment = server.environments[nativeEnvironment];
  if (!(environment instanceof DevEnvironment)) return;
  const { config } = server;
  const attachBytecode =
    compile == null
      ? async (answer: unknown): Promise<unknown> => answer
      : withBytecode(compile);
  const devtools = createDevtoolsServer({
    send: (call) => {
      native.sendToLocalApp(devtoolsMessage(call));
    },
    hasApp: native.hasLocalApp,
    outFile,
    root: config.root,
  });
  const answer = async (
    route: string,
    request: IncomingMessage,
  ): Promise<unknown> => {
    if (route === "/reload") {
      native.channel.reload();
      return {};
    }
    const payload = await body(request);
    if (route === "/send") {
      if (payload.type === "custom") native.emit(payload.event, payload.data);
      return {};
    }
    return isClientRequest(payload, config.base)
      ? { result: { externalize: viteClient, type: "network" } }
      : attachBytecode(await environment.hot.handleInvoke(payload));
  };
  const reply = async (
    route: string,
    request: IncomingMessage,
    response: ServerResponse,
    next: (error?: unknown) => void,
  ): Promise<void> => {
    try {
      const result = await answer(route, request);
      response.setHeader("Content-Type", "application/json");
      response.end(JSON.stringify(result));
    } catch (error) {
      next(error);
    }
  };
  const bundle = async (): Promise<void> => {
    const { inlineConfig } = config;
    try {
      await build({
        ...inlineConfig,
        mode: "development",
        server: undefined,
        plugins: [
          ...(inlineConfig.plugins ?? []),
          bootstrapPlugin(bootstrapModule(server, entry)),
        ],
      });
    } catch (error) {
      config.logger.error(
        `svelteNative(): couldn't build the dev bundle. ${String(error)}`,
      );
    }
  };
  server.middlewares.use(endpointPath, (request, response, next) => {
    const route = request.url?.split("?", 1)[0] ?? "";
    if (route === "/events" && request.method === "GET") {
      native.connect(response, isLocalClient(request));
      return;
    }
    if (request.method === "POST" && devtoolsRoutes.has(route)) {
      void (async () => {
        try {
          await devtools.handle(route, request, response);
        } catch (error) {
          next(error);
        }
      })();
      return;
    }
    if (
      request.method !== "POST" ||
      !["/invoke", "/reload", "/send"].includes(route)
    ) {
      next();
      return;
    }
    void reply(route, request, response, next);
  });
  server.httpServer?.once("listening", () => {
    void bundle();
    void devtools.publish(`${origin(server)}${endpointPath}`);
  });
  server.httpServer?.once("close", devtools.unpublish);
}
