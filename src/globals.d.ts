declare function __nativeCommit(
  json: string,
  animation?: string,
  completion?: number,
): void;
declare function __nativeNow(): number;
declare var __nativeTimeOrigin: number;
declare var __nativeProtocol: number | undefined;
declare function __nativeInvoke(id: number, method: string, json: string): void;
declare function __nativeGC(): void;
declare function __nativeRequestFrame(): void;
declare var __svelteFrame: (time: number) => void;
declare var __svelteSignal: (
  id: number,
  values: Record<string, unknown>,
  phase: "change" | "settle" | "end",
) => void;
declare var __svelteAnimationEnd: (completion: number) => void;
declare function __nativeWatchFrames(milliseconds: number): void;
declare var __nativeRecovered: (() => void) | undefined;
declare var __sveltenativeRoutes:
  | { table?: import("./kit/types.ts").Definitions; update?: () => void }
  | undefined;
declare var __sveltenativeIcons:
  | Record<string, { name: string } | { vector: string }>
  | undefined;
declare var __sveltenativeIconPlatform: "ios" | "android" | "web" | undefined;
declare function __nativeStats(): {
  nodes: number;
  maxFrameGapMs: number;
  applyMs: number;
  calls: number;
  commits: number;
};
declare var __nativeEvaluate:
  | ((
      source: string,
      url: string,
      bytecode?: string,
      bytecodeMap?: string,
    ) => unknown)
  | undefined;
declare function __nativeLog(
  level: "log" | "info" | "warn" | "error" | "debug",
  message: string,
): void;
declare var __nativeDiagnostic: ((json: string) => void) | undefined;
declare var __nativeReportError: ((error: unknown) => void) | undefined;
declare var __svelteBundle: { version: string; protocol: number };
declare var __svelteDragStart: (id: number) => string | null;
declare var __svelteDispatch: (
  id: number,
  type: string,
  payload: unknown,
  request?: number,
) => boolean;
declare var __svelteMount: (
  mountId: number,
  name: string,
  json: string,
) => void;
declare var __svelteProps: (
  mountId: number,
  json: string,
  actions?: string,
) => void;
declare var __svelteUnmount: (mountId: number) => void;
declare function __nativeAction(
  mountId: number,
  name: string,
  json: string,
): void;
declare function __nativeStorageLoad(): string;
declare function __nativeStorageSave(json: string): void;
declare var __nativeIndexedDB:
  | import("./web/indexeddb.ts").NativeIndexedDB
  | undefined;
declare function __nativeFileRead(
  token: number,
  start: number,
  end: number,
): Uint8Array<ArrayBuffer> | null;
declare function __nativeFileRetain(token: number): void;
declare function __nativeFileRelease(token: number): void;
declare function __nativeFileStore(
  bytes: Uint8Array<ArrayBuffer>,
  type: string,
): number;
declare function __nativeObjectURL(token: number): string;
declare function __nativeRevokeObjectURL(url: string): void;
declare var __svelteStorageCleared: () => void;
declare var __svelteNativeFile: (
  info: import("./web/blob.ts").NativeFileInfo,
) => import("./web/blob.ts").FileShim;
declare function __nativeRandomFill(bytes: Uint8Array<ArrayBuffer>): void;
declare var __nativeSubtle: import("./web/crypto.ts").NativeSubtle;
declare function __nativeEnvironment(): string;
declare var __svelteEnvironment: (json: string) => void;
declare var __svelteKey: (json: string) => void;
declare var __svelteAppEvent: (type: string, payload: unknown) => void;
declare function __nativeFetch(
  id: number,
  request: string,
  body:
    | Uint8Array<ArrayBuffer>
    | ((deliver: (chunk: Uint8Array | null) => void) => void)
    | null,
  onResponse: (meta: string) => void,
  onData: (chunk: Uint8Array) => void,
  onEnd: (
    failure: { message: string; code?: number; name?: string } | null,
  ) => void,
): void;
declare function __nativeFetchCancel(id: number): void;
declare function __nativeFetchPause(id: number, isPaused: boolean): void;
declare function __nativeTextDecoder(
  label: string,
  isFatal: boolean,
): {
  encoding: string;
  decode: (bytes: Uint8Array, isStream: boolean) => string | null;
} | null;
declare function __nativeUTF8Encode(text: string): Uint8Array<ArrayBuffer>;
declare function __nativeAtob(data: string): string | null;
declare function __nativeBtoa(data: string): string | null;
declare function __nativeWebSocketOpen(
  id: number,
  url: string,
  protocols: string,
  handlers: {
    open: (protocol: string) => void;
    message: (data: string | Uint8Array) => void;
    sent: (bytes: number) => void;
    close: (code: number, reason: string, wasClean: boolean) => void;
    error: (message: string) => void;
  },
): void;
declare function __nativeWebSocketSend(
  id: number,
  data: string | Uint8Array<ArrayBuffer>,
): void;
declare function __nativeWebSocketClose(
  id: number,
  code: number | null,
  reason: string,
): void;
declare function __nativeInspect(id: number, json: string): void;
declare function __nativeDevtoolsReply(id: number, json: string): void;
declare var __svelteInspectReply:
  | ((id: number, json: string) => void)
  | undefined;
declare function __nativeCall(
  id: number,
  module: string,
  method: string,
  json: string,
  buffers: Array<Uint8Array>,
): void;
declare function __nativeCancel(id: number): void;
declare function __nativePull(id: number): void;
declare function __nativeRelease(id: number): void;
declare function __nativeModules(): string;
declare var __nativeFrame: ((id: number) => Array<number>) | undefined;
declare function __svelteNativeReply(
  id: number,
  error: string | null,
  json: string | null,
  buffers: Array<Uint8Array>,
): void;
declare function __svelteNativeChunk(
  id: number,
  json: string,
  buffers: Array<Uint8Array>,
): void;
declare function __svelteNativeEvent(
  module: string,
  event: string,
  json: string | null,
  buffers: Array<Uint8Array>,
): void;
