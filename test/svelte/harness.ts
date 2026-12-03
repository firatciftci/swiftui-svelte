import type { CompileOptions } from "svelte/compiler";
import {
  existsSync,
  mkdirSync,
  readdirSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from "node:fs";
import path from "node:path";
import process from "node:process";
import { setImmediate } from "node:timers/promises";
import { mount, unmount } from "svelte";
import { compile, compileModule, preprocess } from "svelte/compiler";
import { proxy } from "svelte/internal/client";
import { createClassComponent } from "svelte/legacy";
import {
  pop_renderer,
  push_renderer,
} from "svelte/src/internal/client/custom-renderer/state.js";
import { clear } from "svelte/src/internal/client/reactivity/batch.js";
import { assert } from "vitest";
import { annotate } from "../../src/locations.ts";
import { svelteNativePreprocess } from "../../src/preprocess.ts";
import renderer, { mountApp } from "../../src/renderer.ts";
import { cache, tests } from "./download.ts";
import { install, rootOf, window } from "./host.ts";
import { htmlEqual, htmlEqualWithOptions } from "./html.ts";
import { ok, raf } from "./sample.ts";
import { drain, flushSync } from "./svelte.ts";

type Mode = "server" | "async-server" | "client" | "hydrate";
type TestArguments = Record<string, unknown>;
export type Sample = {
  skip?: boolean;
  mode?: Array<Mode>;
  skip_mode?: Array<Mode>;
  skip_async?: boolean;
  html?: string;
  compileOptions?: Partial<CompileOptions>;
  props?: Record<string, unknown>;
  before_test?: () => void;
  after_test?: () => void;
  skip_initial_flushSync?: boolean;
  test?: (args: TestArguments) => unknown;
  accessors?: boolean;
  immutable?: boolean;
  intro?: boolean;
  error?: string;
  runtime_error?: string;
  warnings?: Array<string>;
  errors?: Array<string>;
  expect_unhandled_rejections?: boolean;
  withoutNormalizeHtml?: boolean | "only-strip-comments";
  recover?: boolean;
  transformError?: (error: unknown) => unknown;
};
type Instance = Record<string, unknown> & { $destroy?: () => void };

const preprocessor = svelteNativePreprocess();
const root = path.resolve(import.meta.dirname, "../..");
const mounts = { next: 1 };

install();

export function samples(suite: string): Array<string> {
  return readdirSync(path.join(tests, suite, "samples"))
    .filter((name) => !name.startsWith("."))
    .toSorted((a, b) => a.localeCompare(b));
}

export async function load(suite: string, name: string): Promise<Sample> {
  const file = path.join(tests, suite, "samples", name, "_config.js");
  if (!existsSync(file)) return {};
  return ((await import(file)) as { default: Sample }).default;
}

export function runsOnClient(sample: Sample): boolean {
  if (sample.mode != null && !sample.mode.includes("client")) return false;
  if (sample.skip_mode?.includes("client") === true) return false;
  return sample.skip_async !== true;
}

function files(directory: string, prefix = ""): Array<string> {
  const found: Array<string> = [];
  const entries = readdirSync(path.join(directory, prefix), {
    withFileTypes: true,
  });
  for (const entry of entries) {
    const relative = path.join(prefix, entry.name);
    if (entry.name.startsWith("_")) continue;
    if (entry.isDirectory()) found.push(...files(directory, relative));
    else found.push(relative);
  }
  return found;
}

function write(file: string, contents: string): void {
  mkdirSync(path.dirname(file), { recursive: true });
  writeFileSync(file, contents);
}

async function compileSample(
  source: string,
  output: string,
  options: CompileOptions,
): Promise<void> {
  rmSync(output, { recursive: true, force: true });
  for (const file of files(source)) {
    const filename = path.join(source, file);
    const text = readFileSync(filename, "utf8").replaceAll("\r\n", "\n");
    if (file.endsWith(".svelte.js")) {
      const compiled = compileModule(text, {
        filename,
        generate: "client",
        dev: options.dev,
        experimental: options.experimental,
      });
      write(path.join(output, file), compiled.js.code);
    } else if (file.endsWith(".svelte")) {
      if (file.endsWith(".server.svelte")) continue;
      const target = file.replace(/\.client\.svelte$/, ".svelte");
      const annotated =
        annotate(text, filename, root, { stamps: false })?.code ?? text;
      const preprocessed = await preprocess(annotated, preprocessor, {
        filename,
      });
      const compiled = compile(preprocessed.code, {
        ...options,
        filename,
        css: "external",
      });
      write(path.join(output, `${target}.js`), compiled.js.code);
    } else if (/\.[cm]?[jt]s$/.test(file)) {
      const relative = path.relative(
        path.dirname(path.join(output, file)),
        filename,
      );
      const specifier = relative.startsWith(".") ? relative : `./${relative}`;
      const exported = text.includes("export default")
        ? `\nexport { default } from ${JSON.stringify(specifier)};`
        : "";
      write(
        path.join(output, file),
        `export * from ${JSON.stringify(specifier)};${exported}`,
      );
    }
  }
}

function compileOptions(
  source: string,
  sample: Sample,
  runes: boolean,
): CompileOptions {
  const given = sample.compileOptions ?? {};
  return {
    generate: "client",
    rootDir: source,
    fragments: "html",
    ...given,
    experimental: {
      async: runes,
      ...given.experimental,
      customRenderer: "@sveltenative/swiftui/renderer",
    },
    immutable: sample.immutable,
    accessors: "accessors" in sample ? sample.accessors : true,
    runes: "runes" in given ? given.runes : runes,
  };
}

function parameters(test: Sample["test"]): string {
  const text = test?.toString() ?? "";
  let depth = 0;
  for (const [index, character] of [...text].entries()) {
    if (character === "(") depth++;
    if (character === ")" && --depth === 0) return text.slice(0, index);
  }
  return text;
}

function svelteWarning(args: Array<unknown>): Array<unknown> {
  const [first] = args;
  if (typeof first !== "string" || !first.startsWith("%c[svelte]")) return args;
  const lines = first.slice(first.indexOf("%c", 2) + 2).split("\n");
  if (lines.at(-1)?.startsWith("https://svelte.dev/e/") === true) lines.pop();
  return [lines.join("\n")];
}

function hostRoot(): { mountId: number; anchor: unknown; target: HTMLElement } {
  const mountId = mounts.next++;
  const name = `sample${mountId}`;
  const captured: { anchor: unknown } = { anchor: null };
  const capture = (anchor: unknown): void => {
    captured.anchor = anchor;
  };
  mountApp({ [name]: capture as never });
  globalThis.__svelteMount(
    mountId,
    name,
    JSON.stringify({ props: {}, actions: [] }),
  );
  drain();
  return { mountId, anchor: captured.anchor, target: rootOf(mountId) };
}

const processEvents = ["uncaughtException", "unhandledRejection"] as const;

function captureUncaught(onError: (error: unknown) => void): () => void {
  const saved = processEvents.map(
    (event) => [event, process.rawListeners(event)] as const,
  );
  for (const event of processEvents) {
    process.removeAllListeners(event);
    process.on(event, onError);
  }
  return () => {
    for (const [event, listeners] of saved) {
      process.removeAllListeners(event);
      for (const listener of listeners)
        process.on(
          event,
          listener as NodeJS.UncaughtExceptionListener &
            NodeJS.UnhandledRejectionListener,
        );
    }
  };
}

export async function run(
  suite: string,
  name: string,
  sample: Sample,
  runes: boolean,
): Promise<void> {
  const source = path.join(tests, suite, "samples", name);
  const output = path.join(cache, "_output", suite, name);
  const options = compileOptions(source, sample, runes);
  const { warn: consoleWarn, log: consoleLog, error: consoleError } = console;
  console.warn = () => {};
  try {
    await compileSample(source, output, options);
  } finally {
    console.warn = consoleWarn;
  }

  const logs: Array<unknown> = [];
  const warnings: Array<unknown> = [];
  const errors: Array<unknown> = [];
  const declared = parameters(sample.test);
  if (declared.includes("logs"))
    console.log = (...args: Array<unknown>) => void logs.push(...args);
  if (declared.includes("warnings") || sample.warnings != null)
    console.warn = (...args) => void warnings.push(...svelteWarning(args));
  if (declared.includes("errors") || sample.errors != null)
    console.error = (...args: Array<unknown>) => void errors.push(...args);
  const uncaught: { error: unknown } = { error: null };
  const restore = captureUncaught((error) => {
    uncaught.error ??= error;
  });
  const isIntercepted = declared.includes("errors") || sample.errors != null;
  const onError = (event: ErrorEvent): void => {
    const error: unknown = event.error;
    if (isIntercepted)
      errors.push(
        error instanceof Error
          ? `Error: Uncaught [${error.name}: ${error.message}]\n${error.stack ?? ""}`
          : `Error: Uncaught ${String(error)}`,
        error,
      );
    else uncaught.error ??= error;
    event.preventDefault();
  };
  addEventListener("error", onError, { capture: true });
  let isUnintended = false;
  let mountId = 0;
  try {
    raf.reset();
    const module = (await import(path.join(output, "main.svelte.js"))) as {
      default: (anchor: unknown, props: unknown) => void;
    };
    const host = hostRoot();
    ({ mountId } = host);
    const { anchor, target } = host;
    logs.length = 0;
    warnings.length = 0;
    sample.before_test?.();
    const props: Record<string, unknown> = runes
      ? proxy({ ...sample.props })
      : (sample.props ?? {});
    let instance: Instance;
    if (runes) {
      const state = (globalThis as { __svelte?: { uid?: number } }).__svelte;
      if (state != null) state.uid = 1;
      instance = mount(
        module.default as never,
        {
          target: new EventTarget() as never,
          anchor: anchor as never,
          renderer,
          props,
          intro: sample.intro,
          recover: sample.recover ?? false,
          transformError: sample.transformError,
        } as never,
      );
    } else {
      const previous = push_renderer(renderer);
      try {
        instance = createClassComponent({
          component: module.default as never,
          props: sample.props,
          target: new EventTarget() as never,
          anchor: anchor as never,
          intro: sample.intro,
          recover: sample.recover ?? false,
        }) as Instance;
      } finally {
        pop_renderer(previous);
      }
    }
    if (sample.error != null) {
      isUnintended = true;
      assert.fail("Expected a runtime error");
    }
    const preserveComments =
      sample.withoutNormalizeHtml === "only-strip-comments" ? false : undefined;
    if (sample.html != null && sample.html !== "") {
      flushSync();
      htmlEqualWithOptions(target.innerHTML, sample.html, {
        preserveComments,
        withoutNormalizeHtml: Boolean(sample.withoutNormalizeHtml),
      });
    }
    const failure: { error: unknown; isFailed: boolean } = {
      error: null,
      isFailed: false,
    };
    try {
      if (sample.test != null) {
        if (sample.skip_initial_flushSync !== true) flushSync();
        await sample.test({
          assert: { ...assert, htmlEqual, htmlEqualWithOptions },
          variant: "dom",
          component: runes ? props : instance,
          instance,
          mod: module,
          ok,
          target,
          snapshot: undefined,
          window,
          raf,
          compileOptions: options,
          logs,
          warnings,
          errors,
          hydrate: () => {
            throw new Error("Ensure dom mode is skipped");
          },
        });
        flushSync();
      }
      if (sample.runtime_error != null && uncaught.error == null) {
        isUnintended = true;
        assert.fail("Expected a runtime error");
      }
    } catch (error) {
      failure.error = error;
      failure.isFailed = true;
    }
    if (runes) await unmount(instance);
    else instance.$destroy?.();
    drain();
    if (sample.warnings != null) assert.deepEqual(warnings, sample.warnings);
    else if (warnings.length > 0 && console.warn === consoleWarn) {
      isUnintended = true;
      assert.fail(
        `Received unexpected warnings: ${warnings.map(String).join("\n")}`,
      );
    }
    if (sample.errors != null) assert.deepEqual(errors, sample.errors);
    htmlEqual(
      target.innerHTML,
      "",
      "Expected component to unmount and leave nothing behind after it was destroyed",
    );
    await new Promise((resolve) => setTimeout(resolve, 0));
    if (uncaught.error != null && sample.expect_unhandled_rejections !== true)
      throw uncaught.error;
    if (failure.isFailed) throw failure.error;
  } catch (error) {
    if (sample.runtime_error != null)
      assert.include(
        error instanceof Error ? error.message : String(error),
        sample.runtime_error,
      );
    else if (!isUnintended && sample.error != null)
      assert.include(
        error instanceof Error ? error.message : String(error),
        sample.error,
      );
    else throw error;
  } finally {
    sample.after_test?.();
    await setImmediate();
    restore();
    removeEventListener("error", onError, { capture: true });
    console.log = consoleLog;
    console.warn = consoleWarn;
    console.error = consoleError;
    clear();
    if (mountId !== 0) {
      globalThis.__svelteUnmount(mountId);
      drain();
    }
  }
}
