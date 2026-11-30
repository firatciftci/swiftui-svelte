import { Buffer } from "node:buffer";
import { createHash, webcrypto } from "node:crypto";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import type { NativeFetchBridge } from "swiftui-svelte/web/fetch";
import type { NativeWebSocketBridge } from "swiftui-svelte/web/websocket";
import { AbortControllerShim, AbortSignalShim } from "swiftui-svelte/web/abort";
import {
  BlobShim,
  FileShim,
  installFileHost,
  nativeFile,
} from "swiftui-svelte/web/blob";
import { structuredCloneShim } from "swiftui-svelte/web/clone";
import { createCrypto } from "swiftui-svelte/web/crypto";
import {
  atobShim,
  btoaShim,
  TextDecoderShim,
  TextEncoderShim,
  useNativeDecoders,
} from "swiftui-svelte/web/encoding";
import {
  createNavigator,
  environment,
  matchMediaShim,
  updateEnvironment,
} from "swiftui-svelte/web/environment";
import {
  CustomEventShim,
  DOMExceptionShim,
  EventShim,
  EventTargetShim,
} from "swiftui-svelte/web/events";
import { createEventSource } from "swiftui-svelte/web/eventsource";
import {
  createFetch,
  FormDataShim,
  HeadersShim,
  RequestShim,
  ResponseShim,
} from "swiftui-svelte/web/fetch";
import { createPerformance } from "swiftui-svelte/web/performance";
import { createStorage } from "swiftui-svelte/web/storage";
import {
  ByteLengthQueuingStrategy as ByteLengthQueuingStrategyShim,
  CountQueuingStrategy as CountQueuingStrategyShim,
  ReadableStream as ReadableStreamShim,
  TextDecoderStreamShim,
  TextEncoderStreamShim,
  TransformStream as TransformStreamShim,
  WritableStream as WritableStreamShim,
} from "swiftui-svelte/web/streams";
import { URLSearchParamsShim, URLShim } from "swiftui-svelte/web/url";
import { createWebSocket } from "swiftui-svelte/web/websocket";
import type { Server, Web } from "./suite.ts";
import { startServer } from "./server.ts";
import { cases, hostCases } from "./suite.ts";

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
          const [pair = ""] = header.split(";", 1);
          const [name = "", ...value] = pair.split("=");
          cookieJar.set(name, value.join("="));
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
    const url = `blob:swiftui-svelte/${String(tokens.next++)}`;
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

useNativeDecoders((label, isFatal) => {
  let decoder: TextDecoder;
  try {
    decoder = new TextDecoder(label, { fatal: isFatal, ignoreBOM: true });
  } catch {
    return null;
  }
  return {
    encoding: decoder.encoding,
    decode: (bytes, isStream) => {
      try {
        return decoder.decode(bytes, { stream: isStream });
      } catch {
        return null;
      }
    },
  };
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
    digest: (algorithm, data) =>
      new Uint8Array(
        createHash(algorithm.replace("-", "").toLowerCase())
          .update(data)
          .digest(),
      ),
  }),
  performance: createPerformance(() => performance.now()),
  navigator: createNavigator(),
  host: {
    sessionStorage: createStorage([]),
    matchMedia: matchMediaShim,
    onLine: () => environment.onLine,
    addEventListener: (type: string, listener: (event: Event) => void) =>
      target.addEventListener(type, listener as never),
    removeEventListener: (type: string, listener: (event: Event) => void) =>
      target.removeEventListener(type, listener as never),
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
