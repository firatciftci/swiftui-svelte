import "@sveltenative/swiftui/host";
import type { Web } from "./suite.ts";
import { runCases } from "./suite.ts";

declare global {
  function __nativeReport(json: string): void;
  var __runWebSuite: (json: string) => void;
}

const web: Web = {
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
  EventSource,
  crypto,
  performance,
  PerformanceEntry,
  PerformanceMark,
  PerformanceMeasure,
  PerformanceObserver,
  navigator,
  FileReader,
  ProgressEvent,
  indexedDB,
  IDBKeyRange,
  host: {
    sessionStorage,
    matchMedia,
    onLine: () => navigator.onLine,
    addEventListener: (type, listener) => addEventListener(type, listener),
    removeEventListener: (type, listener) =>
      removeEventListener(type, listener),
    setEnvironment: (changes) => __svelteEnvironment(JSON.stringify(changes)),
    globals: {
      window: Reflect.get(globalThis, "window"),
      self: Reflect.get(globalThis, "self"),
      global: globalThis,
    },
    file: (text, name, type) => {
      const bytes = new TextEncoder().encode(text);
      const file: unknown = __svelteNativeFile({
        token: __nativeFileStore(bytes, type),
        name,
        type,
        size: bytes.length,
        lastModified: 1,
      });
      return file as File;
    },
  },
};

globalThis.__runWebSuite = (json) => {
  const { skip = [], ...server } = JSON.parse(json) as {
    http: string;
    ws: string;
    skip?: Array<string>;
  };
  void runCases(web, server, (name) => !skip.includes(name)).then((results) =>
    __nativeReport(JSON.stringify(results)),
  );
};
