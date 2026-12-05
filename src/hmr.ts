import "./host.ts";
import type { HotPayload } from "vite";
import type {
  EvaluatedModuleNode,
  ModuleEvaluator,
  ModuleRunnerContext,
} from "vite/module-runner";
import {
  ModuleRunner,
  ssrImportMetaKey,
  ssrModuleExportsKey,
} from "vite/module-runner";
import type * as DevtoolsApp from "./devtools/app.ts";
import { devtoolsEvent } from "./devtools/protocol.ts";
import { moduleParameters, moduleSource } from "./module-source.ts";

type SharedModules = Readonly<Record<string, () => Promise<unknown>>>;
type ModuleFunction = (...values: Array<unknown>) => Promise<void>;

const AsyncFunction = async function () {}.constructor as new (
  ...parameters: Array<string>
) => ModuleFunction;

const viteClient = "swiftui://vite/client";
const svelteClient = "swiftui://svelte/internal/client";
const routesModule = "virtual:sveltenative/routes";

type Source = object;
type HotRecord = {
  fn: unknown;
  current: Source;
  update: (incoming: Component) => void;
};
type Component = Record<symbol, HotRecord | undefined>;
type SvelteClient = {
  HMR: symbol;
  hmr: (fn: unknown) => Component;
  set: (source: Source, value: unknown) => void;
};

function sharedHmr({ HMR, hmr, set }: SvelteClient): SvelteClient["hmr"] {
  const versions = new WeakMap<HotRecord, Array<Source>>();
  const share = (record: HotRecord): void => {
    versions.set(record, [record.current]);
    record.update = (incoming) => {
      const next = incoming[HMR];
      const sources = versions.get(record);
      if (next == null || sources == null) return;
      for (const source of sources) set(source, next.fn);
      sources.push(next.current);
      versions.set(next, sources);
      next.current = record.current;
    };
  };
  return (fn) => {
    const wrapper = hmr(fn);
    const record = wrapper[HMR];
    if (record != null) share(record);
    return wrapper;
  };
}

class SharedEvaluator implements ModuleEvaluator {
  readonly #modules: SharedModules;
  readonly startOffset = 3;

  constructor(modules: SharedModules) {
    this.#modules = modules;
  }

  async runInlinedModule(
    context: ModuleRunnerContext,
    code: string,
    module: Readonly<EvaluatedModuleNode>,
  ): Promise<void> {
    const meta = context[ssrImportMetaKey];
    context[ssrImportMetaKey] = Object.create(meta, {
      hot: { enumerable: true, get: () => meta.hot, set: () => {} },
    }) as typeof meta;
    const fetched: Record<string, unknown> = { ...module.meta };
    const run =
      typeof __nativeEvaluate === "function"
        ? (__nativeEvaluate(
            moduleSource(code),
            meta.url,
            typeof fetched.bytecode === "string" ? fetched.bytecode : undefined,
            typeof fetched.bytecodeMap === "string"
              ? fetched.bytecodeMap
              : undefined,
          ) as ModuleFunction)
        : new AsyncFunction(...moduleParameters, `"use strict";\n${code}`);
    const values: Record<string, unknown> = { ...context };
    await run(...moduleParameters.map((key) => values[key]));
    Object.seal(context[ssrModuleExportsKey]);
  }

  async runExternalModule(file: string): Promise<unknown> {
    if (file === viteClient) return { createHotContext: () => {} };
    const load = this.#modules[file];
    if (load == null)
      throw new Error(
        `${file} can't be imported while the app runs from the dev server. Install it as a package and import it by name.`,
      );
    const module = await load();
    if (file !== svelteClient) return module;
    const client = module as SvelteClient;
    return Object.create(client, {
      hmr: { value: sharedHmr(client), enumerable: true },
    }) as SvelteClient;
  }
}

function isOutdated(error: unknown): boolean {
  return (
    error instanceof Error &&
    "code" in error &&
    error.code === "ERR_OUTDATED_OPTIMIZED_DEP"
  );
}

function throwLater(error: Error): void {
  setTimeout(() => {
    throw error;
  }, 0);
}

function deferHostCalls(): () => void {
  const host = {
    mount: globalThis.__svelteMount,
    props: globalThis.__svelteProps,
    unmount: globalThis.__svelteUnmount,
  };
  const calls: Array<() => void> = [];
  globalThis.__svelteMount = (...args) => {
    calls.push(() => {
      host.mount(...args);
    });
  };
  globalThis.__svelteProps = (...args) => {
    calls.push(() => {
      host.props(...args);
    });
  };
  globalThis.__svelteUnmount = (...args) => {
    calls.push(() => {
      host.unmount(...args);
    });
  };
  return () => {
    globalThis.__svelteMount = host.mount;
    globalThis.__svelteProps = host.props;
    globalThis.__svelteUnmount = host.unmount;
    for (const call of calls) call();
  };
}

class CompileError extends Error {
  override name = "CompileError";

  constructor({
    message,
    id,
    loc,
  }: {
    message: string;
    id?: string;
    loc?: { file?: string; line: number; column: number };
  }) {
    super(message.replace(/^\S*:\d+:\d+ /, ""));
    const file = loc?.file ?? id;
    this.stack =
      file == null ? "" : `@${file}:${loc?.line ?? 1}:${loc?.column ?? 0}`;
  }
}

function recover(): void {
  if (typeof __nativeRecovered === "function") __nativeRecovered();
}

export async function startRunner({
  endpoint,
  entry,
  modules,
  devtools: devtoolsModule,
  onError = throwLater,
  onRecover = recover,
}: {
  endpoint: string;
  entry: string;
  modules: SharedModules;
  devtools?: string;
  onError?: (error: Error) => void;
  onRecover?: () => void;
}): Promise<ModuleRunner> {
  let failures = 0;
  let isFailing = false;
  let pending: Error | null = null;
  let isPendingError = false;
  const report = (value: string | Error): void => {
    if (isOutdated(value)) return;
    failures += 1;
    const isError = value instanceof Error;
    if (pending != null) {
      if (isError && !isPendingError) {
        pending = value;
        isPendingError = true;
      }
      return;
    }
    pending = isError ? value : new Error(value);
    isPendingError = isError;
    setTimeout(() => {
      const error = pending;
      pending = null;
      if (error == null) return;
      isFailing = true;
      onError(error);
    }, 0);
  };
  const settled = async (handled: unknown): Promise<void> => {
    const before = failures;
    await handled;
    await new Promise((resolve) => setTimeout(resolve, 0));
    if (!isFailing || failures !== before) return;
    isFailing = false;
    onRecover();
  };
  const post = async (path: string, payload: HotPayload): Promise<unknown> => {
    const response = await fetch(`${endpoint}/${path}`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify(payload),
    });
    return response.json();
  };
  const reload = async (): Promise<void> => {
    await fetch(`${endpoint}/reload`, { method: "POST" });
  };
  let isStarted = false;
  let devtools: typeof DevtoolsApp | null = null;
  let events: EventSource | null = null;
  const runner = new ModuleRunner(
    {
      transport: {
        invoke: async (payload) =>
          (await post("invoke", payload)) as { result: unknown },
        send: async (payload) => {
          await post("send", payload);
        },
        connect: ({ onMessage }) => {
          events = new EventSource(`${endpoint}/events`);
          events.addEventListener("message", (event) => {
            const payload = JSON.parse(String(event.data)) as HotPayload;
            if (payload.type === "custom" && payload.event === devtoolsEvent) {
              void devtools?.handleDevtoolsEvent(payload.data);
              return;
            }
            if (!isStarted && payload.type === "update") {
              void reload();
              return;
            }
            if (payload.type === "error") report(new CompileError(payload.err));
            const handled: unknown = onMessage(payload);
            if (payload.type === "update") void settled(handled);
          });
        },
        disconnect: () => {
          events?.close();
        },
      },
      hmr: { logger: { debug: () => {}, error: report } },
      sourcemapInterceptor: false,
    },
    new SharedEvaluator(modules),
  );
  const replay = deferHostCalls();
  try {
    if (typeof __nativeInspect === "function" && devtoolsModule != null) {
      devtools = await runner.import<typeof DevtoolsApp>(devtoolsModule);
      devtools.installDevtools(endpoint);
    }
    await runner.import(routesModule);
    await runner.import(entry);
    isStarted = true;
    replay();
  } catch (error) {
    if (isOutdated(error)) await reload();
    else report(error instanceof Error ? error : String(error));
  }
  return runner;
}
