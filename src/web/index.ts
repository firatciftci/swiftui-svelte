import type { HostEnvironment } from "./environment.ts";
import type { FileSystemHost } from "./file-system.ts";
import { clipboard, nativeModule, share } from "../native.ts";
import { AbortControllerShim, AbortSignalShim } from "./abort.ts";
import {
  BlobShim,
  FileListShim,
  FileShim,
  installFileHost,
  nativeFile,
} from "./blob.ts";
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
import {
  CustomEventShim,
  DataTransferShim,
  DOMExceptionShim,
  DragEventShim,
  EventShim,
  EventTargetShim,
  FocusEventShim,
  GestureEventShim,
  InputEventShim,
  KeyboardEventShim,
  MouseEventShim,
  PointerEventShim,
  SubmitEventShim,
  ToggleEventShim,
  trust,
  UIEventShim,
} from "./events.ts";
import { createEventSource } from "./eventsource.ts";
import {
  createFetch,
  FormDataShim,
  HeadersShim,
  RequestShim,
  ResponseShim,
} from "./fetch.ts";
import {
  createSaveFilePicker,
  FileSystemFileHandleShim,
  FileSystemWritableFileStreamShim,
} from "./file-system.ts";
import { FileReaderShim, ProgressEventShim } from "./filereader.ts";
import { closeDatabases, createIndexedDB } from "./indexeddb.ts";
import { createPerformance } from "./performance.ts";
import { createStorage, forgetItems } from "./storage.ts";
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

function define(
  name: string,
  create: () => unknown,
  shouldReplace = false,
): void {
  if (!shouldReplace && Reflect.has(globalThis, name)) return;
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
  define("UIEvent", () => UIEventShim);
  define("KeyboardEvent", () => KeyboardEventShim);
  define("MouseEvent", () => MouseEventShim);
  define("PointerEvent", () => PointerEventShim);
  define("DragEvent", () => DragEventShim);
  define("DataTransfer", () => DataTransferShim);
  define("FocusEvent", () => FocusEventShim);
  define("GestureEvent", () => GestureEventShim);
  define("InputEvent", () => InputEventShim);
  define("SubmitEvent", () => SubmitEventShim);
  define("ToggleEvent", () => ToggleEventShim);
  define("ErrorEvent", () => ErrorEventShim);
  define("PromiseRejectionEvent", () => PromiseRejectionEventShim);
  define("MessageEvent", () => MessageEventShim);
  define("CloseEvent", () => CloseEventShim);
  define("AbortController", () => AbortControllerShim);
  define("AbortSignal", () => AbortSignalShim);
  const hasCodecs = typeof __nativeTextDecoder === "function";
  if (hasCodecs)
    useNativeEncoding({
      open: __nativeTextDecoder,
      encodeUTF8: __nativeUTF8Encode,
      atob: __nativeAtob,
      btoa: __nativeBtoa,
    });
  define("TextEncoder", () => TextEncoderShim, hasCodecs);
  define("TextDecoder", () => TextDecoderShim, hasCodecs);
  define("atob", () => atobShim, hasCodecs);
  define("btoa", () => btoaShim, hasCodecs);
  define("URL", () => URLShim);
  define("URLSearchParams", () => URLSearchParamsShim);
  define("Blob", () => BlobShim);
  define("File", () => FileShim);
  define("FileList", () => FileListShim);
  define("FileSystemFileHandle", () => FileSystemFileHandleShim);
  define(
    "FileSystemWritableFileStream",
    () => FileSystemWritableFileStreamShim,
  );
  define("showSaveFilePicker", () => {
    const host: unknown = nativeModule("fileSystem");
    return createSaveFilePicker(host as FileSystemHost);
  });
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
  const stored: { local?: Storage; databases?: unknown } = {};
  if (typeof __nativeIndexedDB === "function") {
    const globals = createIndexedDB(__nativeIndexedDB);
    stored.databases = globals.indexedDB;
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
      stored.local = createStorage(entries, (items) => {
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
      return stored.local;
    });
  }
  globalThis.__svelteStorageCleared = () => {
    if (stored.local != null) forgetItems(stored.local);
    if (stored.databases != null) closeDatabases(stored.databases);
  };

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
        prototype.dispatchEvent.call(
          target,
          trust(new KeyboardEventShim(type, init)),
        );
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
