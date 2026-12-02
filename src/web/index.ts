import type { HostEnvironment } from "./environment.ts";
import { clipboard, share } from "../native.ts";
import { AbortControllerShim, AbortSignalShim } from "./abort.ts";
import { BlobShim, FileShim, installFileHost, nativeFile } from "./blob.ts";
import { structuredCloneShim } from "./clone.ts";
import { createCrypto, CryptoKeyShim } from "./crypto.ts";
import {
  atobShim,
  btoaShim,
  TextDecoderShim,
  TextEncoderShim,
  useNativeEncoding,
} from "./encoding.ts";
import {
  createNavigator,
  environment,
  matchMediaShim,
  MediaQueryListEventShim,
  MediaQueryListShim,
  observeEnvironment,
  updateEnvironment,
} from "./environment.ts";
import {
  ErrorEventShim,
  PromiseRejectionEventShim,
  reportException,
  useHostReport,
} from "./errors.ts";
import { isHermes } from "./es.ts";
import {
  CustomEventShim,
  DOMExceptionShim,
  EventShim,
  EventTargetShim,
  KeyboardEventShim,
} from "./events.ts";
import { createEventSource } from "./eventsource.ts";
import {
  createFetch,
  FormDataShim,
  HeadersShim,
  RequestShim,
  ResponseShim,
} from "./fetch.ts";
import { FileReaderShim, ProgressEventShim } from "./filereader.ts";
import { createIndexedDB } from "./indexeddb.ts";
import { createPerformance } from "./performance.ts";
import { platformObject } from "./platform.ts";
import { createStorage } from "./storage.ts";
import {
  ByteLengthQueuingStrategy,
  CountQueuingStrategy,
  ReadableByteStreamController,
  ReadableStream,
  ReadableStreamBYOBReader,
  ReadableStreamBYOBRequest,
  ReadableStreamDefaultController,
  ReadableStreamDefaultReader,
  TextDecoderStreamShim,
  TextEncoderStreamShim,
  TransformStream,
  TransformStreamDefaultController,
  WritableStream,
  WritableStreamDefaultController,
  WritableStreamDefaultWriter,
} from "./streams.ts";
import { URLSearchParamsShim, URLShim } from "./url.ts";
import {
  CloseEventShim,
  createWebSocket,
  MessageEventShim,
} from "./websocket.ts";

function hostJSON(json: string): unknown {
  try {
    return JSON.parse(json) as unknown;
  } catch (error) {
    reportError(error);
    return null;
  }
}

function define(name: string, create: () => unknown): void {
  if (Reflect.has(globalThis, name)) return;
  const value = create();
  if (typeof value === "function" && value.name !== name)
    Object.defineProperty(value, "name", { value: name, configurable: true });
  Object.defineProperty(globalThis, name, {
    value,
    writable: true,
    configurable: true,
    enumerable: false,
  });
}

function replacePartial(
  name: string,
  isComplete: (native: unknown) => boolean,
): void {
  if (
    Reflect.has(globalThis, name) &&
    !isComplete(Reflect.get(globalThis, name))
  )
    Reflect.deleteProperty(globalThis, name);
}

function canDecodeEveryLabel(native: unknown): boolean {
  try {
    const decoder = new (native as typeof TextDecoder)("x-user-defined");
    return decoder.encoding === "x-user-defined";
  } catch {
    return false;
  }
}

function rejects(input: string): (native: unknown) => boolean {
  return (native) => {
    try {
      (native as (text: string) => string)(input);
      return false;
    } catch (error) {
      return (
        error instanceof DOMException && error.name === "InvalidCharacterError"
      );
    }
  };
}

export function installWebAPIs(): void {
  if (typeof __nativeReportError === "function")
    useHostReport(__nativeReportError);
  define("reportError", () => reportException);
  define("window", () => globalThis);
  define("self", () => globalThis);
  define("DOMException", () => DOMExceptionShim);
  define("Event", () => EventShim);
  define("EventTarget", () => EventTargetShim);
  define("CustomEvent", () => CustomEventShim);
  define("KeyboardEvent", () => KeyboardEventShim);
  define("ErrorEvent", () => ErrorEventShim);
  define("PromiseRejectionEvent", () => PromiseRejectionEventShim);
  define("MessageEvent", () => MessageEventShim);
  define("CloseEvent", () => CloseEventShim);
  define("AbortController", () => AbortControllerShim);
  define("AbortSignal", () => AbortSignalShim);
  define("TextEncoder", () => TextEncoderShim);
  if (typeof __nativeTextDecoder === "function")
    useNativeEncoding({
      open: __nativeTextDecoder,
      encodeUTF8: __nativeUTF8Encode,
      atob: __nativeAtob,
      btoa: __nativeBtoa,
    });
  if (isHermes) {
    platformObject(TextEncoder.prototype);
    replacePartial("TextDecoder", canDecodeEveryLabel);
    replacePartial("atob", rejects("*"));
    replacePartial("btoa", rejects("\u0100"));
  }
  define("TextDecoder", () => TextDecoderShim);
  define("atob", () => atobShim);
  define("btoa", () => btoaShim);
  define("URL", () => URLShim);
  define("URLSearchParams", () => URLSearchParamsShim);
  define("Blob", () => BlobShim);
  define("File", () => FileShim);
  define("FileReader", () => FileReaderShim);
  define("ProgressEvent", () => ProgressEventShim);
  define("FormData", () => FormDataShim);
  define("Headers", () => HeadersShim);
  define("Request", () => RequestShim);
  define("Response", () => ResponseShim);
  define("structuredClone", () => structuredCloneShim);
  const streams = {
    ReadableStream,
    ReadableStreamDefaultReader,
    ReadableStreamBYOBReader,
    ReadableStreamDefaultController,
    ReadableByteStreamController,
    ReadableStreamBYOBRequest,
    WritableStream,
    WritableStreamDefaultWriter,
    WritableStreamDefaultController,
    TransformStream,
    TransformStreamDefaultController,
    ByteLengthQueuingStrategy,
    CountQueuingStrategy,
    TextEncoderStream: TextEncoderStreamShim,
    TextDecoderStream: TextDecoderStreamShim,
  };
  for (const [name, value] of Object.entries(streams))
    define(name, () => value);
  const timing =
    typeof __nativeNow === "function"
      ? createPerformance(__nativeNow, 0, __nativeTimeOrigin)
      : createPerformance(Date.now);
  for (const [name, value] of Object.entries(timing)) define(name, () => value);
  define("sessionStorage", () => createStorage([]));
  define("navigator", () => createNavigator({ clipboard, share }));
  define("matchMedia", () => matchMediaShim);
  define("MediaQueryList", () => MediaQueryListShim);
  define("MediaQueryListEvent", () => MediaQueryListEventShim);

  if (
    typeof __nativeRandomFill === "function" &&
    typeof __nativeSubtle === "function"
  ) {
    define("crypto", () =>
      createCrypto({ fill: __nativeRandomFill, subtle: __nativeSubtle }),
    );
    define("CryptoKey", () => CryptoKeyShim);
  }
  if (typeof __nativeFetch === "function") {
    const fetchShim = createFetch({
      start: __nativeFetch,
      cancel: __nativeFetchCancel,
      pause: __nativeFetchPause,
    });
    define("fetch", () => fetchShim);
    define("EventSource", () => createEventSource(fetchShim));
  }
  if (typeof __nativeWebSocketOpen === "function") {
    define("WebSocket", () =>
      createWebSocket({
        open: __nativeWebSocketOpen,
        send: __nativeWebSocketSend,
        close: __nativeWebSocketClose,
      }),
    );
  }
  if (typeof __nativeFileRead === "function") {
    installFileHost({
      read: __nativeFileRead,
      retain: __nativeFileRetain,
      release: __nativeFileRelease,
      store: __nativeFileStore,
      objectURL: __nativeObjectURL,
      revoke: __nativeRevokeObjectURL,
    });
    globalThis.__svelteNativeFile = nativeFile;
  }
  if (typeof __nativeIndexedDB === "function") {
    const globals = createIndexedDB(__nativeIndexedDB);
    for (const [name, value] of Object.entries(globals))
      define(name, () => value);
  }
  if (typeof __nativeStorageLoad === "function") {
    define("localStorage", () => {
      const loaded = hostJSON(__nativeStorageLoad());
      const entries: Array<[string, string]> = [];
      if (loaded != null && typeof loaded === "object") {
        for (const [key, value] of Object.entries(loaded))
          if (typeof value === "string") entries.push([key, value]);
      }
      let isSaving = false;
      return createStorage(entries, (items) => {
        if (isSaving) return;
        isSaving = true;
        queueMicrotask(() => {
          isSaving = false;
          try {
            __nativeStorageSave(JSON.stringify(Object.fromEntries(items)));
          } catch (error) {
            reportError(error);
          }
        });
      });
    });
  }

  if (!("addEventListener" in globalThis)) {
    const target = globalThis;
    const prototype = EventTargetShim.prototype;
    const methods = {
      addEventListener: (
        ...args: Parameters<EventTargetShim["addEventListener"]>
      ): void => prototype.addEventListener.apply(target, args),
      removeEventListener: (
        ...args: Parameters<EventTargetShim["removeEventListener"]>
      ): void => prototype.removeEventListener.apply(target, args),
      dispatchEvent: (event: Event): boolean =>
        prototype.dispatchEvent.call(target, event),
    };
    for (const [name, method] of Object.entries(methods))
      define(name, () => method);
    globalThis.__svelteKey = (json) => {
      const value = hostJSON(json);
      if (value == null || typeof value !== "object" || !("type" in value))
        return;
      const { type, ...init } = value as KeyboardEventInit & { type: unknown };
      if (typeof type === "string")
        prototype.dispatchEvent.call(target, new KeyboardEventShim(type, init));
    };
    observeEnvironment((previous) => {
      if (previous.onLine !== environment.onLine) {
        prototype.dispatchEvent.call(
          target,
          new EventShim(environment.onLine ? "online" : "offline"),
        );
      }
    });
  }

  if (typeof __nativeEnvironment === "function") {
    updateEnvironment(
      hostJSON(__nativeEnvironment()) as Partial<HostEnvironment>,
    );
  }
  globalThis.__svelteEnvironment = (json) =>
    updateEnvironment(hostJSON(json) as Partial<HostEnvironment>);
}
