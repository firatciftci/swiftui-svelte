import type { StatementSync } from "node:sqlite";
import { Buffer } from "node:buffer";
import { webcrypto } from "node:crypto";
import { DatabaseSync } from "node:sqlite";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import type { NativeSubtle } from "@sveltenative/swiftui/web/crypto";
import type { NativeFetchBridge } from "@sveltenative/swiftui/web/fetch";
import type { NativeIndexedDB } from "@sveltenative/swiftui/web/indexeddb";
import type { NativeWebSocketBridge } from "@sveltenative/swiftui/web/websocket";
import { NativeError } from "@sveltenative/swiftui/native";
import {
  AbortControllerShim,
  AbortSignalShim,
} from "@sveltenative/swiftui/web/abort";
import {
  BlobShim,
  FileShim,
  installFileHost,
  nativeFile,
} from "@sveltenative/swiftui/web/blob";
import { structuredCloneShim } from "@sveltenative/swiftui/web/clone";
import { createCrypto } from "@sveltenative/swiftui/web/crypto";
import {
  atobShim,
  btoaShim,
  TextDecoderShim,
  TextEncoderShim,
  utf8Length,
} from "@sveltenative/swiftui/web/encoding";
import {
  createNavigator,
  environment,
  matchMediaShim,
  updateEnvironment,
} from "@sveltenative/swiftui/web/environment";
import {
  CustomEventShim,
  DOMExceptionShim,
  EventShim,
  EventTargetShim,
} from "@sveltenative/swiftui/web/events";
import { createEventSource } from "@sveltenative/swiftui/web/eventsource";
import {
  createFetch,
  FormDataShim,
  HeadersShim,
  RequestShim,
  ResponseShim,
} from "@sveltenative/swiftui/web/fetch";
import { createSaveFilePicker } from "@sveltenative/swiftui/web/file-system";
import {
  FileReaderShim,
  ProgressEventShim,
} from "@sveltenative/swiftui/web/filereader";
import { createIndexedDB } from "@sveltenative/swiftui/web/indexeddb";
import { createPerformance } from "@sveltenative/swiftui/web/performance";
import { createStorage } from "@sveltenative/swiftui/web/storage";
import {
  ByteLengthQueuingStrategy as ByteLengthQueuingStrategyShim,
  CountQueuingStrategy as CountQueuingStrategyShim,
  ReadableStream as ReadableStreamShim,
  TextDecoderStreamShim,
  TextEncoderStreamShim,
  TransformStream as TransformStreamShim,
  WritableStream as WritableStreamShim,
} from "@sveltenative/swiftui/web/streams";
import { URLSearchParamsShim, URLShim } from "@sveltenative/swiftui/web/url";
import { createWebSocket } from "@sveltenative/swiftui/web/websocket";
import type { Server, Web } from "./suite.ts";
import { startServer } from "./server.ts";
import { cases, hostCases } from "./suite.ts";

const nodeKeys = new Array<CryptoKey>();

function toNode(
  value: unknown,
  buffers: Array<Uint8Array>,
  keys: Array<CryptoKey | undefined>,
): unknown {
  if (Array.isArray(value))
    return value.map((item) => toNode(item, buffers, keys));
  if (typeof value !== "object" || value == null) return value;
  if ("$buffer" in value) return buffers[Number(value.$buffer)];
  if ("$key" in value) return keys[Number(value.$key)];
  return Object.fromEntries(
    Object.entries(value).map(([name, item]) => [
      name,
      toNode(item, buffers, keys),
    ]),
  );
}

function fromNode(
  value: unknown,
  outputs: Array<Uint8Array<ArrayBuffer>>,
): unknown {
  if (value instanceof ArrayBuffer) {
    outputs.push(new Uint8Array(value));
    return { $buffer: outputs.length - 1 };
  }
  if (value instanceof CryptoKey) {
    nodeKeys.push(value);
    outputs.push(new TextEncoder().encode(String(nodeKeys.length - 1)));
    const algorithm: Record<string, unknown> = { ...value.algorithm };
    if (algorithm.publicExponent instanceof Uint8Array)
      algorithm.publicExponent = [...algorithm.publicExponent];
    return {
      $key: {
        type: value.type,
        extractable: value.extractable,
        algorithm,
        usages: value.usages,
      },
      $material: outputs.length - 1,
    };
  }
  if (typeof value === "object" && value != null && "privateKey" in value)
    return Object.fromEntries(
      Object.entries(value).map(([name, item]) => [
        name,
        fromNode(item, outputs),
      ]),
    );
  return value;
}

const fakeSubtle: NativeSubtle = (request, buffers, materials, done) => {
  const { method, args } = JSON.parse(request) as {
    method: keyof SubtleCrypto;
    args: Array<unknown>;
  };
  const keys = materials.map((material) =>
    nodeKeys.at(Number(new TextDecoder().decode(material))),
  );
  const operation: unknown = Reflect.get(webcrypto.subtle, method);
  void (async () => {
    let result: unknown;
    try {
      if (typeof operation !== "function") throw new TypeError(method);
      result = await Reflect.apply(
        operation,
        webcrypto.subtle,
        toNode(args, buffers, keys) as Array<unknown>,
      );
    } catch (error) {
      const { name, message } =
        error instanceof Error ? error : new Error(String(error));
      done(JSON.stringify({ name, message }), null, []);
      return;
    }
    const outputs = new Array<Uint8Array<ArrayBuffer>>();
    done(null, JSON.stringify(fromNode(result, outputs)), outputs);
  })();
};

const fetches = new Map<number, AbortController>();
const cookieJar = new Map<string, string>();
const pauses = new Map<number, PromiseWithResolvers<void>>();

const fetchBridge: NativeFetchBridge = {
  start(id, json, body, onResponse, onData, onEnd) {
    const request = JSON.parse(json) as {
      url: string;
      method: string;
      headers: Array<[string, string]>;
      redirect: RequestRedirect;
      credentials: RequestCredentials;
      timeout?: number;
    };
    const hasCredentials = request.credentials === "include";
    const controller = new AbortController();
    fetches.set(id, controller);
    let timer: ReturnType<typeof setTimeout> | undefined;
    const idle = (): void => {
      clearTimeout(timer);
      if (request.timeout == null || request.timeout <= 0) return;
      timer = setTimeout(() => {
        controller.abort();
        onEnd({ message: "The request timed out.", name: "timedOut" });
      }, request.timeout);
    };
    void (async () => {
      try {
        idle();
        const headers = [...request.headers];
        if (hasCredentials && cookieJar.size > 0)
          headers.push([
            "cookie",
            [...cookieJar]
              .map(([name, value]) => `${name}=${value}`)
              .join("; "),
          ]);
        const response = await fetch(request.url, {
          method: request.method,
          headers,
          body:
            typeof body === "function"
              ? new ReadableStream<Uint8Array>({
                  pull: async (stream) =>
                    new Promise<void>((resolve) => {
                      body((chunk) => {
                        if (chunk == null) stream.close();
                        else stream.enqueue(chunk);
                        resolve();
                      });
                    }),
                })
              : body == null
                ? undefined
                : Buffer.from(body),
          duplex: "half",
          redirect: request.redirect,
          signal: controller.signal,
        } as RequestInit);
        if (
          request.redirect === "manual" &&
          response.status >= 300 &&
          response.status < 400
        ) {
          onResponse(
            JSON.stringify({
              status: 0,
              type: "opaqueredirect",
              url: request.url,
              redirected: false,
              headers: [],
            }),
          );
          onEnd(null);
          return;
        }
        const setCookies = hasCredentials
          ? response.headers.getSetCookie()
          : [];
        for (const header of setCookies) {
          const [pair = "", ...attributes] = header.split(";");
          const [name = "", ...value] = pair.split("=");
          const isExpired = attributes.some((attribute) => {
            const [key = "", setting = ""] = attribute.trim().split("=", 2);
            if (key.toLowerCase() === "max-age") return Number(setting) <= 0;
            if (key.toLowerCase() === "expires")
              return Date.parse(setting) <= Date.now();
            return false;
          });
          if (isExpired) cookieJar.delete(name);
          else cookieJar.set(name, value.join("="));
        }
        onResponse(
          JSON.stringify({
            status: response.status,
            url: response.url,
            redirected: response.redirected,
            headers: [...response.headers],
          }),
        );
        if (response.body != null)
          for await (const chunk of response.body) {
            idle();
            onData(new Uint8Array(chunk));
            const gate = pauses.get(id);
            if (gate == null) continue;
            clearTimeout(timer);
            await gate.promise;
            idle();
          }
        onEnd(null);
      } catch (error) {
        if (!controller.signal.aborted) onEnd({ message: String(error) });
      } finally {
        clearTimeout(timer);
        fetches.delete(id);
      }
    })();
  },
  cancel(id) {
    fetches.get(id)?.abort();
    pauses.get(id)?.resolve();
    pauses.delete(id);
  },
  pause(id, isPaused) {
    if (isPaused) {
      pauses.set(id, Promise.withResolvers<void>());
    } else {
      pauses.get(id)?.resolve();
      pauses.delete(id);
    }
  },
};

const sockets = new Map<number, WebSocket>();
const socketBridge: NativeWebSocketBridge = {
  open(id, url, protocols, handlers) {
    const socket = new WebSocket(url, JSON.parse(protocols) as Array<string>);
    socket.binaryType = "arraybuffer";
    sockets.set(id, socket);
    socket.addEventListener("open", () => handlers.open(socket.protocol));
    socket.addEventListener(
      "message",
      (event: MessageEvent<string | ArrayBuffer>) => {
        const data =
          typeof event.data === "string"
            ? event.data
            : new Uint8Array(event.data);
        const size =
          typeof data === "string"
            ? new TextEncoder().encode(data).byteLength
            : data.byteLength;
        if (size <= 16 * 1024 * 1024) {
          handlers.message(data);
          return;
        }
        sockets.delete(id);
        socket.close();
        handlers.error("A message is larger than 16 MiB");
        handlers.close(1009, "", false);
      },
    );
    socket.addEventListener("error", () => {
      if (sockets.has(id)) handlers.error("The connection failed");
    });
    socket.addEventListener("close", (event) => {
      if (sockets.delete(id))
        handlers.close(event.code, event.reason, event.wasClean);
    });
  },
  send(id, data) {
    sockets.get(id)?.send(data);
  },
  close(id, code, reason) {
    sockets.get(id)?.close(code ?? undefined, reason);
  },
};

const target = new EventTargetShim();

const hostFiles = new Map<
  number,
  { bytes: Uint8Array<ArrayBuffer>; holds: number }
>();
const objectURLs = new Map<string, number>();
const tokens = { next: 1 };

function retainHostFile(token: number): void {
  const file = hostFiles.get(token);
  if (file != null) file.holds++;
}

function releaseHostFile(token: number): void {
  const file = hostFiles.get(token);
  if (file != null && --file.holds <= 0) hostFiles.delete(token);
}

installFileHost({
  read: (token, start, end) =>
    hostFiles.get(token)?.bytes.slice(start, end) ?? null,
  retain: retainHostFile,
  release: releaseHostFile,
  store: (bytes) => {
    const token = tokens.next++;
    hostFiles.set(token, { bytes: new Uint8Array(bytes), holds: 0 });
    return token;
  },
  objectURL: (token) => {
    const url = `blob:sveltenative/${String(tokens.next++)}`;
    objectURLs.set(url, token);
    retainHostFile(token);
    return url;
  },
  revoke: (url) => {
    const token = objectURLs.get(url);
    if (token == null) return;
    objectURLs.delete(url);
    releaseHostFile(token);
  },
});

const clipboardText: { value: string | null } = { value: null };
const shared = new Array<{ text?: string; url?: string; subject?: string }>();
const database = new DatabaseSync(":memory:");
const statements = new Map<string, StatementSync>();
const sqlite: NativeIndexedDB = (sql, parameters) => {
  let statement = statements.get(sql);
  if (statement == null) {
    statement = database.prepare(sql);
    statement.setReturnArrays(true);
    statements.set(sql, statement);
  }
  return statement
    .all(...parameters)
    .map((row) =>
      Object.values(row).map((value) =>
        typeof value === "bigint" ? Number(value) : value,
      ),
    );
};
const indexedDBGlobals = createIndexedDB(sqlite);
for (const [name, value] of Object.entries(indexedDBGlobals))
  Object.defineProperty(globalThis, name, {
    value,
    writable: true,
    configurable: true,
  });

const shimFetch = createFetch(fetchBridge);
const shimValues: unknown = {
  DOMException: DOMExceptionShim,
  Event: EventShim,
  EventTarget: EventTargetShim,
  CustomEvent: CustomEventShim,
  AbortController: AbortControllerShim,
  AbortSignal: AbortSignalShim,
  TextEncoder: TextEncoderShim,
  TextDecoder: TextDecoderShim,
  atob: atobShim,
  btoa: btoaShim,
  URL: URLShim,
  URLSearchParams: URLSearchParamsShim,
  structuredClone: structuredCloneShim,
  ReadableStream: ReadableStreamShim,
  WritableStream: WritableStreamShim,
  TransformStream: TransformStreamShim,
  TextEncoderStream: TextEncoderStreamShim,
  TextDecoderStream: TextDecoderStreamShim,
  CountQueuingStrategy: CountQueuingStrategyShim,
  ByteLengthQueuingStrategy: ByteLengthQueuingStrategyShim,
  Blob: BlobShim,
  File: FileShim,
  FormData: FormDataShim,
  Headers: HeadersShim,
  Request: RequestShim,
  Response: ResponseShim,
  fetch: shimFetch,
  WebSocket: createWebSocket(socketBridge),
  EventSource: createEventSource(shimFetch),
  crypto: createCrypto({
    fill: (bytes) => void webcrypto.getRandomValues(bytes),
    subtle: fakeSubtle,
  }),
  ...createPerformance(() => performance.now()),
  navigator: createNavigator({
    clipboard: {
      readText: async () => clipboardText.value,
      writeText: async (text) => {
        clipboardText.value = text;
      },
    },
    share: async (options) => {
      shared.push(options);
      if (options.text === "cancel") return { completed: false };
      if (options.text === "fail") throw new Error("No window to present on");
      return { completed: true };
    },
  }),
  FileReader: FileReaderShim,
  ProgressEvent: ProgressEventShim,
  indexedDB: indexedDBGlobals.indexedDB,
  IDBKeyRange: indexedDBGlobals.IDBKeyRange,
  host: {
    sessionStorage: createStorage([]),
    matchMedia: matchMediaShim,
    onLine: () => environment.onLine,
    addEventListener: (type: string, listener: (event: Event) => void) =>
      target.addEventListener(type, listener),
    removeEventListener: (type: string, listener: (event: Event) => void) =>
      target.removeEventListener(type, listener),
    setEnvironment: (changes: Record<string, unknown>) => {
      const isBefore = environment.onLine;
      updateEnvironment(changes);
      if (isBefore !== environment.onLine)
        target.dispatchEvent(
          new EventShim(environment.onLine ? "online" : "offline"),
        );
    },
    globals: {
      window: Reflect.get(globalThis, "window"),
      self: Reflect.get(globalThis, "self"),
      global: globalThis,
    },
    file: (text: string, name: string, type: string) => {
      const bytes = new TextEncoderShim().encode(text);
      const token = tokens.next++;
      hostFiles.set(token, { bytes, holds: 0 });
      return nativeFile({
        token,
        name,
        type,
        size: bytes.length,
        lastModified: 1,
      });
    },
  },
};
const shims = shimValues as Web;

const natives: Web = {
  DOMException,
  Event,
  EventTarget,
  CustomEvent,
  AbortController,
  AbortSignal,
  TextEncoder,
  TextDecoder,
  atob,
  btoa,
  URL,
  URLSearchParams,
  structuredClone,
  ReadableStream,
  WritableStream,
  TransformStream,
  TextEncoderStream,
  TextDecoderStream,
  CountQueuingStrategy,
  ByteLengthQueuingStrategy,
  Blob,
  File,
  FormData,
  Headers,
  Request,
  Response,
  fetch,
  WebSocket,
  crypto: webcrypto as Crypto,
  performance,
  PerformanceEntry,
  PerformanceMark,
  PerformanceMeasure,
  PerformanceObserver,
  navigator,
};

let server: Server & { close: () => Promise<void> };

beforeAll(async () => {
  server = await startServer();
});

afterAll(async () => {
  await server.close();
});

for (const [mode, web] of [
  ["Node's built-in APIs", natives],
  ["the shims", shims],
] as const) {
  describe(`web APIs with ${mode}`, () => {
    for (const { name, run } of cases) {
      const isSkip = web === natives && hostCases.has(name);
      it.skipIf(isSkip)(name, async () => {
        await run(web, server);
      });
    }
  });
}

async function drain(response: ResponseShim): Promise<void> {
  const reader = response.body?.getReader();
  if (reader == null) return;
  let result = await reader.read();
  while (!result.done) result = await reader.read();
}

describe("utf8Length", () => {
  it("counts the bytes that UTF-8 needs without encoding", () => {
    for (const text of [
      "",
      "plain",
      "ç ğ ş",
      "€ and ✓",
      "😀 and 👍🏽",
      "lone \uD83D surrogate",
      "trailing \uDE00",
      "\uD83D",
    ])
      expect(utf8Length(text), text).toBe(Buffer.byteLength(text, "utf8"));
  });
});

async function openFailingBegin(error: string): Promise<string> {
  let failures = 0;
  const native: NativeIndexedDB = (sql, parameters) => {
    if (sql === "BEGIN IMMEDIATE" && failures < 2) {
      failures += 1;
      throw new Error(error);
    }
    return sqlite(sql, parameters);
  };
  const { indexedDB } = createIndexedDB(native) as { indexedDB: IDBFactory };
  const request = indexedDB.open(`begin-${String(Math.random())}`, 1);
  return new Promise((resolve) => {
    request.addEventListener("success", () => {
      request.result.close();
      resolve(`opened after ${String(failures)} failures`);
    });
    request.addEventListener("error", () =>
      resolve(String(request.error?.name)),
    );
  });
}

describe("an IndexedDB upgrade that can't begin", () => {
  it("waits while another connection holds the database", async () => {
    expect(await openFailingBegin("database is locked")).toBe(
      "opened after 2 failures",
    );
  });

  it("fails the open on any other error", async () => {
    expect(await openFailingBegin("disk I/O error")).toBe("AbortError");
  });
});

describe("the DOMException shim", () => {
  it("takes options with a name and a cause", () => {
    const error = new DOMExceptionShim("Stopped", {
      name: "TimeoutError",
      cause: "slow",
    });
    expect([error.name, error.code, error.cause]).toEqual([
      "TimeoutError",
      23,
      "slow",
    ]);
    expect("cause" in new DOMExceptionShim("Stopped")).toBe(false);
  });
});

describe("navigator.share", () => {
  it("passes the data to the share sheet and reports how it ended", async () => {
    const { navigator } = shims;
    shared.length = 0;
    await navigator.share!({
      title: "Svelte",
      text: "Look",
      url: "https://svelte.dev/docs",
    });
    expect(shared).toEqual([
      { subject: "Svelte", text: "Look", url: "https://svelte.dev/docs" },
    ]);
    await expect(navigator.share!({ text: "cancel" })).rejects.toMatchObject({
      name: "AbortError",
    });
    await expect(navigator.share!({ text: "fail" })).rejects.toMatchObject({
      name: "NotAllowedError",
    });
  });
});

async function savedText(handle: {
  getFile: () => Promise<{ text: () => Promise<string> }>;
}): Promise<string> {
  const file = await handle.getFile();
  return file.text();
}

describe("showSaveFilePicker", () => {
  const saved = new Map<number, Uint8Array>();
  const asked = new Array<unknown>();
  const showSaveFilePicker = createSaveFilePicker({
    showSaveFilePicker: async (options) => {
      asked.push(options);
      if (options.suggestedName === "cancel")
        throw new NativeError("The user canceled the save dialog.", {
          module: "fileSystem",
          code: "aborted",
        });
      saved.set(1, new Uint8Array());
      return { token: 1, name: `${options.suggestedName ?? "Untitled"}.txt` };
    },
    write: async (token, bytes) => {
      saved.set(token, new Uint8Array(bytes));
    },
    read: async (token) => saved.get(token) ?? new Uint8Array(),
  });

  it("rejects with an AbortError when the user cancels", async () => {
    await expect(
      showSaveFilePicker({ suggestedName: "cancel" }),
    ).rejects.toMatchObject({ name: "AbortError" });
  });

  it("writes the file the user named when the stream closes", async () => {
    const handle = await showSaveFilePicker({
      suggestedName: "Notes",
      types: [{ accept: { "text/plain": [".txt", ".text"] } }],
    });
    expect(asked.at(-1)).toEqual({
      suggestedName: "Notes",
      extensions: [".txt", ".text"],
    });
    expect(handle.kind).toBe("file");
    expect(handle.name).toBe("Notes.txt");
    expect(await handle.isSameEntry(handle)).toBe(true);
    const writable = await handle.createWritable();
    await writable.write("Buy milk");
    await writable.write({
      type: "write",
      position: 0,
      data: new BlobShim(["T"]),
    });
    await writable.seek(8);
    await writable.write(Uint8Array.of(33));
    expect(saved.get(1)).toEqual(new Uint8Array());
    await writable.close();
    expect(await savedText(handle)).toBe("Tuy milk!");

    const kept = await handle.createWritable({ keepExistingData: true });
    await kept.truncate(3);
    await kept.seek(3);
    await kept.write("s");
    await kept.close();
    expect(await savedText(handle)).toBe("Tuys");

    const replaced = await handle.createWritable();
    await replaced.close();
    expect(await savedText(handle)).toBe("");
  });
});

describe("fetch in development", () => {
  it("warns once when it streams a body that URLSession holds back", async () => {
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    try {
      const read = await shimFetch(`${server.http}/stream?type=plain`);
      expect(await read.text()).toBe("one\ntwo\nthree\n");
      const allowed = await shimFetch(
        `${server.http}/stream?type=plain&nosniff`,
      );
      await drain(allowed);
      const events = await shimFetch(`${server.http}/stream`);
      await drain(events);
      expect(warn).not.toHaveBeenCalled();
      for (let index = 0; index < 2; index++) {
        const held = await shimFetch(`${server.http}/stream?type=plain`);
        await drain(held);
      }
      expect(warn).toHaveBeenCalledOnce();
      expect(String(warn.mock.calls[0]?.[0])).toContain("nosniff");
    } finally {
      warn.mockRestore();
    }
  });
});
