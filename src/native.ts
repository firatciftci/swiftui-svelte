import { report } from "./web/events.ts";

type Unsubscribe = () => void;
type Method = (...args: Array<never>) => unknown;
type Pending = {
  module: string;
  resolve: (value: unknown) => void;
  reject: (error: unknown) => void;
};
type Stream = {
  chunk: (value: unknown) => void;
  end: (error: unknown) => void;
};

export interface NativeModules {}

export interface NativeEvents {}

export interface NativeErrors {}

declare const nativeHandle: unique symbol;

export type NativeHandle<Type extends string = string> = {
  readonly [nativeHandle]: Type;
};

type EventsOf<Name extends string> = Name extends keyof NativeEvents
  ? NativeEvents[Name]
  : Record<string, unknown>;

type CommonErrors = {
  native: undefined;
  invalidArguments: undefined;
  invalidHandle: undefined;
  aborted: undefined;
  unavailable: undefined;
};

type ErrorsOf<Name extends string> = CommonErrors &
  (Name extends keyof NativeErrors
    ? NativeErrors[Name]
    : Record<string, unknown>);

type Signaled<Function> = Function extends (...args: infer Args) => infer Result
  ? Function & ((...args: [...Args, AbortSignal]) => Result)
  : Function;

type ModuleOf<Name extends string> = Name extends keyof NativeModules
  ? { [Key in keyof NativeModules[Name]]: Signaled<NativeModules[Name][Key]> }
  : Record<string, Method>;

export type NativeModule<Name extends string> = ModuleOf<Name> & {
  on: <Event extends keyof EventsOf<Name> & string>(
    event: Event,
    listener: (payload: EventsOf<Name>[Event]) => void,
  ) => Unsubscribe;
};

export class NativeError<
  Module extends string = string,
  Code extends string = string,
> extends Error {
  override name = "NativeError";
  readonly module: Module;
  readonly code: Code;
  readonly details: unknown;

  constructor(
    message: string,
    {
      module,
      code,
      details,
    }: { module: Module; code: Code; details?: unknown },
  ) {
    super(message);
    this.module = module;
    this.code = code;
    this.details = details;
  }
}

type ModuleError<Module extends string, Code> = Code extends string
  ? NativeError<Module, Code> & {
      readonly details: ErrorsOf<Module>[Code & keyof ErrorsOf<Module>];
    }
  : never;

export function isNativeError<
  Module extends string,
  Code extends keyof ErrorsOf<Module> & string = keyof ErrorsOf<Module> &
    string,
>(
  error: unknown,
  module: Module,
  code?: Code,
): error is ModuleError<Module, Code> {
  return (
    error instanceof NativeError &&
    error.module === module &&
    (code == null || error.code === code)
  );
}

const pending = new Map<number, Pending>();
const streams = new Map<number, Stream>();
const listeners = new Map<string, Set<(payload: unknown) => void>>();
const handleIds = new WeakMap<object, number>();
const calls = { next: 1 };
const manifest = { text: "", modules: {} as Record<string, unknown> };
const collected =
  typeof FinalizationRegistry === "function"
    ? new FinalizationRegistry<number>((id) => {
        if (typeof globalThis.__nativeRelease === "function")
          globalThis.__nativeRelease(id);
      })
    : null;

function isStream(module: string, method: string): boolean {
  if (typeof globalThis.__nativeModules !== "function") return false;
  const text = globalThis.__nativeModules();
  if (text !== manifest.text) {
    manifest.text = text;
    manifest.modules = JSON.parse(text) as Record<string, unknown>;
  }
  const functions = manifest.modules[module];
  return (
    typeof functions === "object" &&
    functions != null &&
    (functions as Record<string, unknown>)[method] === "stream"
  );
}

function revive(handle: number, type: unknown): object {
  const object: object = Object.freeze(
    Object.create(null, {
      [Symbol.toStringTag]: {
        value: `NativeHandle<${typeof type === "string" ? type : "unknown"}>`,
      },
    }) as object,
  );
  handleIds.set(object, handle);
  collected?.register(object, handle);
  return object;
}

function decode(
  json: string | null | undefined,
  buffers: Array<Uint8Array> = [],
): unknown {
  if (json == null || json === "") return undefined;
  return JSON.parse(json, (_, value: unknown) => {
    if (typeof value !== "object" || value == null || Array.isArray(value))
      return value;
    const keys = Object.keys(value);
    if ("$bytes" in value && keys.length === 1) {
      const index = value.$bytes;
      return typeof index === "number" ? buffers[index] : value;
    }
    if ("$handle" in value && keys.every((key) => key.startsWith("$"))) {
      const handle = value.$handle;
      const type = "$type" in value ? value.$type : null;
      return typeof handle === "number" ? revive(handle, type) : value;
    }
    return value;
  });
}

function encode(args: Array<unknown>): {
  json: string;
  buffers: Array<Uint8Array>;
} {
  const buffers: Array<Uint8Array> = [];
  const json = JSON.stringify(args, (_, value: unknown) => {
    if (value instanceof ArrayBuffer) {
      buffers.push(new Uint8Array(value));
      return { $bytes: buffers.length - 1 };
    }
    if (ArrayBuffer.isView(value)) {
      buffers.push(
        new Uint8Array(value.buffer, value.byteOffset, value.byteLength),
      );
      return { $bytes: buffers.length - 1 };
    }
    if (typeof value === "object" && value != null) {
      const handle = handleIds.get(value);
      if (handle != null) return { $handle: handle };
    }
    return value;
  });
  return { json, buffers };
}

function readError(module: string, value: unknown): NativeError {
  if (typeof value !== "object" || value == null)
    return new NativeError(String(value), { module, code: "native" });
  const message =
    "message" in value && typeof value.message === "string"
      ? value.message
      : "The native call failed.";
  const code =
    "code" in value && typeof value.code === "string" ? value.code : "native";
  const details = "details" in value ? (value.details ?? undefined) : undefined;
  return new NativeError(message, { module, code, details });
}

function split(args: Array<unknown>): {
  values: Array<unknown>;
  signal: AbortSignal | null;
} {
  const last = args.at(-1);
  return last instanceof AbortSignal
    ? { values: args.slice(0, -1), signal: last }
    : { values: args, signal: null };
}

function start(
  module: string,
  method: string,
  values: Array<unknown>,
  call: Pending,
): number {
  if (typeof globalThis.__nativeCall !== "function") {
    throw new NativeError(
      `There's no native host to run ${module}.${method}.`,
      { module, code: "unavailable" },
    );
  }
  const id = calls.next;
  calls.next += 1;
  const { json, buffers } = encode(values);
  pending.set(id, call);
  try {
    globalThis.__nativeCall(id, module, method, json, buffers);
  } catch (error) {
    pending.delete(id);
    throw error;
  }
  return id;
}

function cancel(id: number): void {
  pending.delete(id);
  streams.delete(id);
  if (typeof globalThis.__nativeCancel === "function")
    globalThis.__nativeCancel(id);
}

async function callValue(
  module: string,
  method: string,
  args: Array<unknown>,
): Promise<unknown> {
  const { values, signal } = split(args);
  signal?.throwIfAborted();
  return new Promise((resolve, reject) => {
    const state = { id: 0 };
    const abort = (): void => {
      cancel(state.id);
      reject(signal?.reason);
    };
    state.id = start(module, method, values, {
      module,
      resolve(value) {
        signal?.removeEventListener("abort", abort);
        resolve(value);
      },
      reject(error) {
        signal?.removeEventListener("abort", abort);
        reject(error);
      },
    });
    signal?.addEventListener("abort", abort, { once: true });
  });
}

type Waiter = {
  resolve: (result: IteratorResult<unknown>) => void;
  reject: (error: unknown) => void;
};

function iterate(
  module: string,
  method: string,
  values: Array<unknown>,
  signal: AbortSignal | null,
): AsyncIterator<unknown> {
  const buffered: Array<unknown> = [];
  const waiters: Array<Waiter> = [];
  const state: { requested: number; done: boolean; error: unknown } = {
    requested: 0,
    done: false,
    error: null,
  };
  const finish = (error: unknown): void => {
    state.done = true;
    state.error = error;
    signal?.removeEventListener("abort", abort);
    for (const waiter of waiters.splice(0)) {
      if (error == null) waiter.resolve({ value: undefined, done: true });
      else waiter.reject(error);
    }
  };
  const id = start(module, method, values, {
    module,
    resolve: () => {
      finish(null);
    },
    reject: finish,
  });
  function abort(): void {
    cancel(id);
    finish(signal?.reason);
  }
  signal?.addEventListener("abort", abort, { once: true });
  streams.set(id, {
    chunk(value) {
      state.requested = Math.max(0, state.requested - 1);
      const waiter = waiters.shift();
      if (waiter == null) buffered.push(value);
      else waiter.resolve({ value, done: false });
    },
    end: finish,
  });
  return {
    async next() {
      if (buffered.length > 0) return { value: buffered.shift(), done: false };
      if (state.done) {
        if (state.error != null) throw state.error;
        return { value: undefined, done: true };
      }
      return new Promise((resolve, reject) => {
        waiters.push({ resolve, reject });
        if (state.requested >= waiters.length) return;
        state.requested += 1;
        globalThis.__nativePull(id);
      });
    },
    async return() {
      if (state.done) return { value: undefined, done: true };
      cancel(id);
      finish(null);
      return { value: undefined, done: true };
    },
  };
}

function callStream(
  module: string,
  method: string,
  args: Array<unknown>,
): AsyncIterable<unknown> {
  const { values, signal } = split(args);
  return {
    [Symbol.asyncIterator]() {
      signal?.throwIfAborted();
      return iterate(module, method, values, signal);
    },
  };
}

async function call(
  module: string,
  method: string,
  ...args: Array<unknown>
): Promise<unknown> {
  return callValue(module, method, args);
}

function subscribe(
  module: string,
  event: string,
  listener: (payload: unknown) => void,
): Unsubscribe {
  const key = `${module}.${event}`;
  let set = listeners.get(key);
  if (set == null) {
    set = new Set();
    listeners.set(key, set);
  }
  set.add(listener);
  return () => void set.delete(listener);
}

export function nativeModule<Name extends string>(
  name: Name,
): NativeModule<Name> {
  const on = (
    event: string,
    listener: (payload: unknown) => void,
  ): Unsubscribe => subscribe(name, event, listener);
  return new Proxy(
    {},
    {
      get(_, method) {
        if (method === "on") return on;
        if (typeof method !== "string" || method === "then") return null;
        return isStream(name, method)
          ? (...args: Array<unknown>) => callStream(name, method, args)
          : async (...args: Array<unknown>) => callValue(name, method, args);
      },
    },
  ) as NativeModule<Name>;
}

async function typed<T>(
  module: string,
  method: string,
  ...args: Array<unknown>
): Promise<T> {
  return (await call(module, method, ...args)) as T;
}

type ImpactStyle = "light" | "medium" | "heavy" | "soft" | "rigid";

/** Haptic feedback, using the names of UIKit's feedback generators. @platform ios */
export const haptics = {
  async impact(
    options: { style?: ImpactStyle; intensity?: number } = {},
  ): Promise<void> {
    await typed<void>("haptics", "impact", options);
  },
  async notification(type: "success" | "warning" | "error"): Promise<void> {
    await typed<void>("haptics", "notification", type);
  },
  async selection(): Promise<void> {
    await typed<void>("haptics", "selection");
  },
};

export const clipboard = {
  async readText(): Promise<string | null> {
    return typed<string | null>("clipboard", "readText");
  },
  async writeText(text: string): Promise<void> {
    await typed<void>("clipboard", "writeText", text);
  },
  async hasText(): Promise<boolean> {
    return typed<boolean>("clipboard", "hasText");
  },
};

export async function share(options: {
  text?: string;
  url?: string | URL;
  subject?: string;
}): Promise<{ completed: boolean }> {
  const isCompleted = await typed<boolean>("share", "share", {
    ...options,
    url: options.url?.toString(),
  });
  return { completed: isCompleted };
}

export const links = {
  async open(url: string | URL): Promise<boolean> {
    return typed<boolean>("links", "open", url.toString());
  },
  async canOpen(url: string | URL): Promise<boolean> {
    return typed<boolean>("links", "canOpen", url.toString());
  },
};

export const secureStorage = {
  async get(
    key: string,
    options: { prompt?: string } = {},
  ): Promise<string | null> {
    return typed<string | null>(
      "secureStorage",
      "get",
      key,
      options.prompt ?? null,
    );
  },
  async set(
    key: string,
    value: string,
    options: { access?: "standard" | "biometry" } = {},
  ): Promise<void> {
    await typed<void>(
      "secureStorage",
      "set",
      key,
      value,
      options.access ?? "standard",
    );
  },
  async delete(key: string): Promise<void> {
    await typed<void>("secureStorage", "delete", key);
  },
};

export const files = {
  async readText(path: string): Promise<string | null> {
    return typed<string | null>("files", "readText", path);
  },
  async writeText(path: string, text: string): Promise<void> {
    await typed<void>("files", "writeText", path, text);
  },
  async read(path: string): Promise<Uint8Array | null> {
    return typed<Uint8Array | null>("files", "read", path);
  },
  async write(path: string, bytes: Uint8Array | ArrayBuffer): Promise<void> {
    await typed<void>("files", "write", path, bytes);
  },
  async delete(path: string): Promise<void> {
    await typed<void>("files", "delete", path);
  },
  async exists(path: string): Promise<boolean> {
    return typed<boolean>("files", "exists", path);
  },
  async list(path = ""): Promise<Array<string>> {
    return typed<Array<string>>("files", "list", path);
  },
};

const reply: typeof globalThis.__svelteNativeReply = (
  id,
  error,
  json,
  buffers,
) => {
  const call = pending.get(id);
  if (call == null) return;
  pending.delete(id);
  const stream = streams.get(id);
  streams.delete(id);
  const failure = error == null ? null : readError(call.module, decode(error));
  if (stream != null) stream.end(failure);
  else if (failure == null) call.resolve(decode(json, buffers));
  else call.reject(failure);
};

const chunk: typeof globalThis.__svelteNativeChunk = (id, json, buffers) => {
  streams.get(id)?.chunk(decode(json, buffers));
};

const emit: typeof globalThis.__svelteNativeEvent = (
  module,
  event,
  json,
  buffers,
) => {
  const set = listeners.get(`${module}.${event}`);
  if (set == null) return;
  const payload = decode(json, buffers);
  const snapshot = new Set(set);
  for (const listener of snapshot) {
    try {
      listener(payload);
    } catch (error) {
      report(error);
    }
  }
};

Object.assign(globalThis, {
  __svelteNativeReply: reply,
  __svelteNativeChunk: chunk,
  __svelteNativeEvent: emit,
});
