import {
  afterAll,
  beforeAll,
  beforeEach,
  describe,
  expect,
  it,
  vi,
} from "vitest";
import {
  handleDevtoolsEvent,
  installDevtools,
} from "@sveltenative/core/devtools/app";

const posts: Array<{ url: string; body: unknown }> = [];
const hostCalls: Array<unknown> = [];

beforeAll(() => {
  vi.stubGlobal(
    "fetch",
    async (url: string, init: RequestInit): Promise<Response> => {
      posts.push({ url, body: JSON.parse(String(init.body)) });
      return new Response("{}");
    },
  );
  installDevtools("http://127.0.0.1:9/@sveltenative");
});

afterAll(() => {
  vi.unstubAllGlobals();
});

function answerNatively(result: unknown): void {
  Object.assign(globalThis, {
    __nativeInspect: (id: number, json: string): void => {
      hostCalls.push(JSON.parse(json));
      queueMicrotask(() => {
        globalThis.__svelteInspectReply?.(
          id,
          JSON.stringify({ ok: true, result }),
        );
      });
    },
  });
}

describe("the devtools app", () => {
  beforeEach(() => {
    hostCalls.length = 0;
    Reflect.deleteProperty(globalThis, "__nativeInspect");
  });

  it("posts replies with the call's token to the reply route", async () => {
    await handleDevtoolsEvent({ id: 1, token: "abc", op: { op: "perf" } });
    expect(posts.at(-1)).toEqual({
      url: "http://127.0.0.1:9/@sveltenative/devtools/reply",
      body: {
        id: 1,
        token: "abc",
        ok: true,
        result: { nodes: 0, maxFrameGapMs: 0, applyMs: 0 },
      },
    });
  });

  it("drives the virtual clock and freezes native animations while paused", async () => {
    answerNatively(null);
    await handleDevtoolsEvent({
      id: 3,
      token: "t",
      op: { op: "clock", action: "pause" },
    });
    expect(hostCalls).toEqual([{ op: "animations", enabled: false }]);
    await handleDevtoolsEvent({
      id: 4,
      token: "t",
      op: { op: "clock", action: "step", ms: 250 },
    });
    expect(posts.at(-1)?.body).toMatchObject({
      id: 4,
      result: { mode: "virtual", fired: 0 },
    });
    await handleDevtoolsEvent({
      id: 5,
      token: "t",
      op: { op: "clock", action: "set", time: 1000 },
    });
    expect(posts.at(-1)?.body).toEqual({
      id: 5,
      token: "t",
      ok: true,
      result: { mode: "virtual", now: 1000 },
    });
    await handleDevtoolsEvent({
      id: 6,
      token: "t",
      op: { op: "clock", action: "resume" },
    });
    expect(hostCalls).toEqual([
      { op: "animations", enabled: false },
      { op: "animations", enabled: true },
    ]);
    expect(posts.at(-1)?.body).toMatchObject({ result: { mode: "real" } });
  });

  it("captures console output with the level and message", async () => {
    console.log("hello from the app", 42);
    await handleDevtoolsEvent({
      id: 9,
      token: "t",
      op: { op: "logs", since: 0 },
    });
    expect(posts.at(-1)?.body).toMatchObject({
      id: 9,
      ok: true,
      result: {
        entries: expect.arrayContaining([
          expect.objectContaining({
            level: "log",
            message: "hello from the app 42",
          }),
        ]) as unknown,
      },
    });
  });

  it("keeps the frames of an error logged to the console", async () => {
    console.error(new Error("boom"));
    await handleDevtoolsEvent({
      id: 10,
      token: "t",
      op: { op: "logs", level: "error" },
    });
    expect(posts.at(-1)?.body).toMatchObject({
      id: 10,
      result: {
        entries: expect.arrayContaining([
          expect.objectContaining({
            level: "error",
            message: expect.stringContaining("boom") as unknown,
            stack: expect.arrayContaining([
              expect.objectContaining({ line: expect.any(Number) as unknown }),
            ]) as unknown,
          }),
        ]) as unknown,
      },
    });
  });

  it("refuses native operations when no host can answer them", async () => {
    await handleDevtoolsEvent({ id: 11, token: "t", op: { op: "tree" } });
    expect(posts.at(-1)?.body).toMatchObject({
      id: 11,
      ok: false,
      error: { code: "unsupported" },
    });
  });

  it("waits for the host's asynchronous answer to a native operation", async () => {
    answerNatively({ roots: [] });
    await handleDevtoolsEvent({ id: 12, token: "t", op: { op: "tree" } });
    expect(hostCalls).toEqual([{ op: "tree" }]);
    expect(posts.at(-1)?.body).toEqual({
      id: 12,
      token: "t",
      ok: true,
      result: { roots: [] },
    });
  });

  it("ignores events without a request id or token", async () => {
    const before = posts.length;
    await handleDevtoolsEvent({ op: { op: "perf" } });
    await handleDevtoolsEvent({ id: 13, op: { op: "perf" } });
    expect(posts).toHaveLength(before);
  });

  it("answers the host's own asks for logs through the native reply", async () => {
    const replies: Array<{ id: number; outcome: unknown }> = [];
    vi.stubGlobal("__nativeDevtoolsReply", (id: number, json: string) => {
      replies.push({ id, outcome: JSON.parse(json) });
    });
    console.warn("asked from Swift");
    const ask = Reflect.get(globalThis, "__svelteDevtoolsAsk") as (
      id: number,
      json: string,
    ) => void;
    ask(7, JSON.stringify({ op: "logs", level: "warn" }));
    await vi.waitFor(() => {
      expect(replies).toHaveLength(1);
    });
    expect(replies[0]).toMatchObject({
      id: 7,
      outcome: {
        ok: true,
        result: {
          entries: [expect.objectContaining({ message: "asked from Swift" })],
        },
      },
    });
  });
});
