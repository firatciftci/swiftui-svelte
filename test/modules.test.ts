import { afterEach, describe, expect, it, vi } from "vitest";
import type { NativeHandle } from "@sveltenative/swiftui/native";
import {
  files,
  haptics,
  isNativeError,
  links,
  NativeError,
  nativeModule,
  secureStorage,
  share,
} from "@sveltenative/swiftui/native";

type Call = {
  id: number;
  module: string;
  method: string;
  args: unknown;
  buffers: Array<Uint8Array>;
};

const calls: Array<Call> = [];
const host = { canceled: new Array<number>(), pulled: new Array<number>() };

function stubHost(modules: Record<string, Record<string, string>> = {}): void {
  vi.stubGlobal(
    "__nativeCall",
    (
      id: number,
      module: string,
      method: string,
      json: string,
      buffers: Array<Uint8Array>,
    ) => {
      calls.push({
        id,
        module,
        method,
        args: JSON.parse(json) as unknown,
        buffers,
      });
    },
  );
  vi.stubGlobal("__nativeCancel", (id: number) => {
    host.canceled.push(id);
  });
  vi.stubGlobal("__nativePull", (id: number) => {
    host.pulled.push(id);
  });
  vi.stubGlobal("__nativeModules", () => JSON.stringify(modules));
}

function last(): Call {
  const call = calls.at(-1);
  if (call == null) throw new Error("no native call");
  return call;
}

afterEach(() => {
  calls.length = 0;
  host.canceled.length = 0;
  host.pulled.length = 0;
  vi.unstubAllGlobals();
});

declare module "@sveltenative/swiftui/native" {
  interface NativeModules {
    weather: {
      forecast: (city: string, days: number) => Promise<Array<number>>;
    };
    photos: {
      upload: (
        photo: Uint8Array,
        extra: { data: Uint8Array; raw: ArrayBuffer },
      ) => Promise<{ photo: Uint8Array }>;
    };
    ticks: { count: (limit: number) => AsyncIterable<number> };
    handles: {
      open: () => Promise<NativeHandle<"Counter">>;
      use: (counter: NativeHandle<"Counter">) => Promise<number>;
    };
  }
  interface NativeEvents {
    weather: { alert: { level: number } };
    photos: { taken: { photo: Uint8Array } };
  }
  interface NativeErrors {
    weather: { notFound: { city: string }; offline: undefined };
  }
}

describe("@sveltenative/swiftui/native", () => {
  it("calls a native function and resolves with its result", async () => {
    stubHost();
    const weather = nativeModule("weather");
    const forecast = weather.forecast("Chicago", 3);
    expect(last()).toMatchObject({
      module: "weather",
      method: "forecast",
      args: ["Chicago", 3],
    });
    globalThis.__svelteNativeReply(last().id, null, "[21,19,24]", []);
    await expect(forecast).resolves.toEqual([21, 19, 24]);
  });

  it("rejects with the code and message that Swift throws", async () => {
    stubHost();
    const result = nativeModule("weather").forecast("Atlantis", 1);
    globalThis.__svelteNativeReply(
      last().id,
      JSON.stringify({ code: "notFound", message: "No such city" }),
      null,
      [],
    );
    await expect(result).rejects.toBeInstanceOf(NativeError);
    await expect(result).rejects.toMatchObject({
      code: "notFound",
      message: "No such city",
    });
  });

  it("narrows a native error to the module's codes and details", async () => {
    stubHost();
    const result = nativeModule("weather").forecast("Atlantis", 1);
    globalThis.__svelteNativeReply(
      last().id,
      JSON.stringify({
        code: "notFound",
        message: "No such city",
        details: { city: "Atlantis" },
      }),
      null,
      [],
    );
    let error: unknown = null;
    try {
      await result;
    } catch (error_) {
      error = error_;
    }
    expect(isNativeError(error, "weather", "offline")).toBe(false);
    expect(isNativeError(error, "files")).toBe(false);
    expect(isNativeError(error, "weather")).toBe(true);
    if (!isNativeError(error, "weather", "notFound")) throw new Error("no");
    expect(error.details.city).toBe("Atlantis");
    expect(error.module).toBe("weather");
  });

  it("cancels the Swift call when its signal aborts", async () => {
    stubHost();
    const controller = new AbortController();
    const result = nativeModule("weather").forecast(
      "Chicago",
      3,
      controller.signal,
    );
    expect(last().args).toEqual(["Chicago", 3]);
    controller.abort();
    await expect(result).rejects.toMatchObject({ name: "AbortError" });
    expect(host.canceled).toEqual([last().id]);
    globalThis.__svelteNativeReply(last().id, null, "[1]", []);
    const aborted = nativeModule("weather").forecast(
      "Chicago",
      3,
      AbortSignal.abort(new Error("Too late")),
    );
    await expect(aborted).rejects.toThrow("Too late");
    expect(calls).toHaveLength(1);
  });

  it("sends and receives bytes outside the JSON", async () => {
    stubHost();
    const buffer = new ArrayBuffer(6);
    const result = nativeModule("photos").upload(new Uint8Array([1, 2]), {
      data: new Uint8Array(buffer, 2, 3),
      raw: buffer,
    });
    expect(last().args).toEqual([
      { $bytes: 0 },
      { data: { $bytes: 1 }, raw: { $bytes: 2 } },
    ]);
    expect(last().buffers.map((bytes) => bytes.byteLength)).toEqual([2, 3, 6]);
    globalThis.__svelteNativeReply(last().id, null, '{"photo":{"$bytes":0}}', [
      new Uint8Array([7, 8]),
    ]);
    await expect(result).resolves.toEqual({ photo: new Uint8Array([7, 8]) });
    const photos: Array<Uint8Array> = [];
    nativeModule("photos").on("taken", ({ photo }) => {
      photos.push(photo);
    });
    globalThis.__svelteNativeEvent(
      "photos",
      "taken",
      '{"photo":{"$bytes":0}}',
      [new Uint8Array([3])],
    );
    expect(photos).toEqual([new Uint8Array([3])]);
  });

  it("streams one element per pull and cancels when the loop stops", async () => {
    stubHost({ ticks: { count: "stream" } });
    const ticks = nativeModule("ticks");
    const stream = ticks.count(5);
    expect(calls).toHaveLength(0);
    const iterator = stream[Symbol.asyncIterator]();
    const first = iterator.next();
    expect(last()).toMatchObject({ module: "ticks", method: "count" });
    expect(host.pulled).toEqual([last().id]);
    globalThis.__svelteNativeChunk(last().id, "1", []);
    await expect(first).resolves.toEqual({ value: 1, done: false });
    const seen: Array<number> = [];
    const rest = { [Symbol.asyncIterator]: () => iterator };
    const loop = (async () => {
      for await (const value of rest) {
        seen.push(value);
        if (value === 3) break;
      }
    })();
    await Promise.resolve();
    globalThis.__svelteNativeChunk(last().id, "2", []);
    await Promise.resolve();
    globalThis.__svelteNativeChunk(last().id, "3", []);
    await loop;
    expect(seen).toEqual([2, 3]);
    expect(host.canceled).toEqual([last().id]);
    const finished = ticks.count(1)[Symbol.asyncIterator]();
    const next = finished.next();
    globalThis.__svelteNativeReply(last().id, null, null, []);
    await expect(next).resolves.toEqual({ value: undefined, done: true });
  });

  it("revives native handles and sends them back by id", async () => {
    stubHost();
    const handles = nativeModule("handles");
    const opened = handles.open();
    globalThis.__svelteNativeReply(
      last().id,
      null,
      '{"$handle":4,"$type":"Counter"}',
      [],
    );
    const counter = await opened;
    expect(Object.isFrozen(counter)).toBe(true);
    void handles.use(counter);
    expect(last().args).toEqual([{ $handle: 4 }]);
  });

  it("releases a handle in Swift when JavaScript collects it", async () => {
    const registered: Array<{
      held: unknown;
      cleanup: (held: unknown) => void;
    }> = [];
    const released: Array<number> = [];
    vi.stubGlobal(
      "FinalizationRegistry",
      class {
        readonly #cleanup: (held: unknown) => void;

        constructor(cleanup: (held: unknown) => void) {
          this.#cleanup = cleanup;
        }

        register(_: object, held: unknown): void {
          registered.push({ held, cleanup: this.#cleanup });
        }
      },
    );
    vi.stubGlobal("__nativeRelease", (id: number) => {
      released.push(id);
    });
    const {
      __svelteNativeReply: reply,
      __svelteNativeEvent: emit,
      __svelteNativeChunk: chunk,
    } = globalThis;
    try {
      vi.resetModules();
      const fresh = await import("@sveltenative/swiftui/native");
      stubHost();
      const opened = fresh.nativeModule("handles").open();
      globalThis.__svelteNativeReply(last().id, null, '{"$handle":9}', []);
      await opened;
      expect(registered.map(({ held }) => held)).toEqual([9]);
      for (const { held, cleanup } of registered) cleanup(held);
      expect(released).toEqual([9]);
    } finally {
      Object.assign(globalThis, {
        __svelteNativeReply: reply,
        __svelteNativeEvent: emit,
        __svelteNativeChunk: chunk,
      });
    }
  });

  it("rejects when there's no native host", async () => {
    await expect(haptics.selection()).rejects.toMatchObject({
      code: "unavailable",
    });
  });

  it("delivers native events to listeners until they unsubscribe", () => {
    const levels: Array<number> = [];
    const stop = nativeModule("weather").on("alert", (alert) => {
      levels.push(alert.level);
    });
    globalThis.__svelteNativeEvent("weather", "alert", '{"level":2}', []);
    globalThis.__svelteNativeEvent("weather", "other", '{"level":9}', []);
    stop();
    globalThis.__svelteNativeEvent("weather", "alert", '{"level":3}', []);
    expect(levels).toEqual([2]);
  });

  it("ignores replies to calls it doesn't know", () => {
    expect(() =>
      globalThis.__svelteNativeReply(999, null, "1", []),
    ).not.toThrow();
  });

  it("sends the arguments that the built-in modules expect", () => {
    stubHost();
    void haptics.impact({ style: "light" });
    expect(last()).toMatchObject({
      module: "haptics",
      method: "impact",
      args: [{ style: "light" }],
    });
    void share({ text: "Hi", url: new URL("https://svelte.dev") });
    expect(last().args).toEqual([{ text: "Hi", url: "https://svelte.dev/" }]);
    void links.open(new URL("tel:123"));
    expect(last()).toMatchObject({ module: "links", args: ["tel:123"] });
    void secureStorage.set("token", "abc");
    expect(last()).toMatchObject({
      module: "secureStorage",
      method: "set",
      args: ["token", "abc", "standard"],
    });
    void secureStorage.set("token", "abc", { access: "biometry" });
    expect(last()).toMatchObject({ args: ["token", "abc", "biometry"] });
    void secureStorage.get("token");
    expect(last()).toMatchObject({ method: "get", args: ["token", null] });
    void secureStorage.get("token", { prompt: "Sign in to your account" });
    expect(last()).toMatchObject({
      args: ["token", "Sign in to your account"],
    });
    void files.list();
    expect(last()).toMatchObject({ module: "files", args: [""] });
    void files.write("photo.jpg", new Uint8Array([1, 2, 3]));
    expect(last()).toMatchObject({
      method: "write",
      args: ["photo.jpg", { $bytes: 0 }],
    });
    expect(last().buffers).toEqual([new Uint8Array([1, 2, 3])]);
  });
});
