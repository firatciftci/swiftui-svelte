import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import {
  handleDevtoolsEvent,
  installDevtools,
} from "@sveltenative/swiftui/devtools/app";

const posts: Array<{ url: string; body: unknown }> = [];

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

describe("the devtools app", () => {
  it("posts replies to the reply route under the dev server", () => {
    handleDevtoolsEvent({ id: 1, op: { op: "perf" } });
    expect(posts.at(-1)?.url).toBe(
      "http://127.0.0.1:9/@sveltenative/devtools/reply",
    );
  });

  it("answers perf with zeroed counters when the host has no stats", () => {
    handleDevtoolsEvent({ id: 2, op: { op: "perf" } });
    expect(posts.at(-1)?.body).toEqual({
      id: 2,
      ok: true,
      result: { nodes: 0, maxFrameGapMs: 0, applyMs: 0 },
    });
  });

  it("drives the virtual clock from clock requests", () => {
    handleDevtoolsEvent({ id: 3, op: { op: "clock", action: "pause" } });
    handleDevtoolsEvent({
      id: 4,
      op: { op: "clock", action: "step", ms: 250 },
    });
    handleDevtoolsEvent({
      id: 5,
      op: { op: "clock", action: "set", time: 1000 },
    });
    handleDevtoolsEvent({ id: 6, op: { op: "clock", action: "status" } });
    expect(posts.at(-1)?.body).toEqual({
      id: 6,
      ok: true,
      result: { mode: "virtual", now: 1000 },
    });
    handleDevtoolsEvent({ id: 7, op: { op: "clock", action: "resume" } });
    handleDevtoolsEvent({ id: 8, op: { op: "clock", action: "status" } });
    expect(posts.at(-1)?.body).toMatchObject({
      id: 8,
      result: { mode: "real" },
    });
  });

  it("captures console output with the level and message", () => {
    console.log("hello from the app", 42);
    handleDevtoolsEvent({ id: 9, op: { op: "logs", since: 0 } });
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

  it("keeps the frames of an error logged to the console", () => {
    console.error(new Error("boom"));
    handleDevtoolsEvent({ id: 10, op: { op: "logs", level: "error" } });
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

  it("refuses native operations when no host can answer them", () => {
    handleDevtoolsEvent({ id: 11, op: { op: "tree" } });
    expect(posts.at(-1)?.body).toEqual({
      id: 11,
      ok: false,
      error: {
        code: "unsupported",
        message: "This host doesn't answer tree. Run a debug build.",
      },
    });
  });

  it("hands native operations to the host and posts its answer with the request id", () => {
    const calls: Array<{ id: number; json: string }> = [];
    Object.assign(globalThis, {
      __nativeInspect: (id: number, json: string): void => {
        calls.push({ id, json });
        globalThis.__svelteInspectReply?.(
          id,
          JSON.stringify({ ok: true, result: { roots: [] } }),
        );
      },
    });
    handleDevtoolsEvent({ id: 12, op: { op: "tree" } });
    expect(calls).toEqual([{ id: 12, json: '{"op":"tree"}' }]);
    expect(posts.at(-1)?.body).toEqual({
      id: 12,
      ok: true,
      result: { roots: [] },
    });
  });

  it("ignores events that carry no request id", () => {
    const before = posts.length;
    handleDevtoolsEvent({ op: { op: "perf" } });
    expect(posts).toHaveLength(before);
  });
});
