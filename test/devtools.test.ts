import type { Buffer } from "node:buffer";
import type { Server } from "node:http";
import { mkdtempSync, readFileSync, statSync, writeFileSync } from "node:fs";
import { createServer } from "node:http";
import { tmpdir } from "node:os";
import path from "node:path";
import { PassThrough } from "node:stream";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import type {
  Op,
  Outcome,
  ReplyEnvelope,
} from "@sveltenative/core/devtools/protocol";
import { createBroker } from "@sveltenative/core/devtools/broker";
import { parseOp } from "@sveltenative/core/devtools/schema";
import {
  createDevtoolsServer,
  devtoolsRoutes,
  discoveryFile,
} from "@sveltenative/core/devtools/server";
import { createSession, discover } from "@sveltenative/core/devtools/session";
import { runSteps } from "@sveltenative/core/devtools/steps";
import { serve } from "@sveltenative/core/mcp";

type Answer = (op: Op) => Outcome | Promise<Outcome>;

type DevServer = {
  url: string;
  root: string;
  disconnect: () => void;
  close: () => void;
};

async function devServer(answer: Answer): Promise<DevServer> {
  const root = mkdtempSync(path.join(tmpdir(), "sveltenative-devtools-"));
  let isConnected = true;
  let base = "";
  const devtools = createDevtoolsServer({
    hasApp: () => isConnected,
    send: (call) => {
      void Promise.resolve(answer(call.op)).then(async (outcome) =>
        fetch(`${base}/devtools/reply`, {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({ id: call.id, token: call.token, ...outcome }),
        }),
      );
    },
    outFile: path.join(root, "app.js"),
    root,
  });
  const server: Server = createServer((request, response) => {
    const route = (request.url ?? "").replace("/@sveltenative", "");
    if (request.method === "POST" && devtoolsRoutes.has(route)) {
      void devtools.handle(route, request, response);
      return;
    }
    response.statusCode = 404;
    response.end();
  });
  await new Promise<void>((resolve) => {
    server.listen(0, "127.0.0.1", resolve);
  });
  const address = server.address();
  const port =
    typeof address === "object" && address != null ? address.port : 0;
  base = `http://127.0.0.1:${port}/@sveltenative`;
  await devtools.publish(base);
  return {
    url: base,
    root,
    disconnect: () => {
      isConnected = false;
    },
    close: () => {
      devtools.unpublish();
      server.close();
    },
  };
}

const tapped: Outcome = {
  ok: true,
  result: {
    path: "accessibility",
    node: { id: 7, name: "button", kind: "element" },
  },
};

describe("the devtools protocol", () => {
  it("accepts a well-formed operation and rejects the rest", () => {
    expect(parseOp({ op: "tap", target: { testid: "save" } })).toEqual({
      op: "tap",
      target: { testid: "save" },
    });
    expect(parseOp({ op: "tap" })).toBeNull();
    expect(parseOp({ op: "explode" })).toBeNull();
    expect(parseOp({ op: "clock", action: "warp" })).toBeNull();
    expect(parseOp({ op: "prefer", textSize: "accessibility5" })).toEqual({
      op: "prefer",
      textSize: "accessibility5",
    });
    expect(parseOp({ op: "prefer", appearance: "sepia" })).toBeNull();
  });
});

describe("the broker", () => {
  it("reports no_app when no app is connected", async () => {
    const broker = createBroker({ hasApp: () => false, send: () => {} });
    const reply = await broker.call({ op: "environment" }, 100);
    expect(reply).toMatchObject({ ok: false, error: { code: "no_app" } });
  });

  it("times out when the app doesn't answer", async () => {
    const broker = createBroker({ hasApp: () => true, send: () => {} });
    const reply = await broker.call({ op: "tree" }, 20);
    expect(reply).toMatchObject({ ok: false, error: { code: "timeout" } });
  });

  it("accepts a reply only with the token sent with its call", async () => {
    let sent = { id: 0, token: "" };
    const broker = createBroker({
      hasApp: () => true,
      send: (call) => {
        sent = call;
      },
    });
    const pending = broker.call({ op: "perf" }, 1000);
    const forged: ReplyEnvelope = { id: sent.id, ok: true, result: "forged" };
    expect(broker.reply(forged, "0".repeat(sent.token.length))).toBe(false);
    expect(broker.reply({ id: sent.id, ok: true, result: 1 }, sent.token)).toBe(
      true,
    );
    expect(await pending).toEqual({ id: sent.id, ok: true, result: 1 });
  });
});

describe("the devtools routes", () => {
  let server: DevServer;

  beforeAll(async () => {
    server = await devServer(() => ({ ok: true, result: { nodes: 1 } }));
  });

  afterAll(() => {
    server.close();
  });

  const post = async (
    route: string,
    headers: Record<string, string>,
    body: unknown,
  ): Promise<{ status: number; body: unknown }> => {
    const response = await fetch(`${server.url}${route}`, {
      method: "POST",
      headers,
      body: JSON.stringify(body),
    });
    return { status: response.status, body: await response.json() };
  };

  it("writes a discovery file that only its owner can read", async () => {
    const file = discoveryFile(server.root);
    expect(statSync(file).mode & 0o777).toBe(0o600);
    const { url, token } = await discover(server.root);
    expect(url).toBe(server.url);
    expect(token).toMatch(/^[\w-]{43}$/);
  });

  it("refuses calls without the session token", async () => {
    const reply = await post(
      "/devtools",
      { "content-type": "application/json" },
      { op: { op: "perf" } },
    );
    expect(reply).toMatchObject({
      status: 401,
      body: { ok: false, error: { code: "unauthorized" } },
    });
    const wrong = await post(
      "/devtools",
      { "content-type": "application/json", authorization: "Bearer nope" },
      { op: { op: "perf" } },
    );
    expect(wrong.status).toBe(401);
  });

  it("refuses requests that aren't JSON, as a cross-site form would send", async () => {
    const { token } = await discover(server.root);
    const call = await post(
      "/devtools",
      { "content-type": "text/plain", authorization: `Bearer ${token}` },
      { op: { op: "perf" } },
    );
    expect(call.status).toBe(415);
    const reply = await post(
      "/devtools/reply",
      { "content-type": "text/plain" },
      { id: 1, token: "x", ok: true, result: 1 },
    );
    expect(reply.status).toBe(415);
  });

  it("refuses a reply that doesn't match a pending call", async () => {
    const reply = await post(
      "/devtools/reply",
      { "content-type": "application/json" },
      { id: 1, token: "guess", ok: true, result: "forged" },
    );
    expect(reply).toMatchObject({
      status: 403,
      body: { error: { code: "unauthorized" } },
    });
  });

  it("answers a call that carries the token", async () => {
    const reply = await createSession(server.root).run({ op: "perf" });
    expect(reply).toMatchObject({ ok: true, result: { nodes: 1 } });
  });
});

describe("a session against a running app", () => {
  let server: DevServer;
  let findCalls = 0;

  beforeAll(async () => {
    server = await devServer((op) => {
      if (op.op === "find") {
        findCalls += 1;
        if (findCalls < 3) return { ok: true, result: { matches: [] } };
        return {
          ok: true,
          result: {
            matches: [
              { id: 7, name: "button", kind: "element", testid: "save" },
            ],
          },
        };
      }
      if (op.op === "tap") return tapped;
      if (op.op === "screenshot")
        return {
          ok: true,
          result: {
            format: "png",
            width: 2,
            height: 2,
            scale: 1,
            data: "AAAA",
          },
        };
      if (op.op === "environment")
        return { ok: true, result: { platform: "ios" } };
      return {
        ok: false,
        error: { code: "unsupported", message: `${op.op} isn't in this fake` },
      };
    });
  });

  afterAll(() => {
    server.close();
  });

  it("runs a tap and returns the host's result", async () => {
    const reply = await createSession(server.root).run({
      op: "tap",
      target: { testid: "save" },
    });
    expect(reply).toEqual({ id: reply.id, ...tapped });
  });

  it("polls find until the node appears", async () => {
    findCalls = 0;
    const reply = await createSession(server.root).run({
      op: "find",
      selector: { testid: "save" },
      timeoutMs: 2000,
    });
    expect(reply).toMatchObject({ ok: true, result: { matches: [{ id: 7 }] } });
    expect(findCalls).toBe(3);
  });

  it("records a run and replays it without differences", async () => {
    const file = path.join(server.root, "run.ndjson");
    const session = createSession(server.root);
    await session.startRecording(file);
    await session.run({ op: "tap", target: { testid: "save" } });
    await session.run({ op: "screenshot" });
    expect(session.stopRecording()).toEqual({ file, steps: 2 });
    const lines = readFileSync(file, "utf8").trim().split("\n");
    expect(JSON.parse(lines[0] ?? "")).toMatchObject({
      format: "sveltenative.devtools.recording",
      version: 1,
      environment: { platform: "ios" },
    });
    expect(await session.replay(file)).toEqual({ steps: 2, mismatches: [] });
  });

  it("reports a replay mismatch when the app's answer changed", async () => {
    const file = path.join(server.root, "changed.ndjson");
    writeFileSync(
      file,
      `${[
        JSON.stringify({
          format: "sveltenative.devtools.recording",
          version: 1,
          recordedAt: "",
          environment: null,
        }),
        JSON.stringify({
          seq: 1,
          op: { op: "tap", target: { testid: "save" } },
          ok: true,
          result: { path: "handler" },
        }),
      ].join("\n")}\n`,
    );
    const report = await createSession(server.root).replay(file);
    expect(report.mismatches).toHaveLength(1);
    expect(report.mismatches[0]).toMatchObject({ seq: 1, op: "tap" });
  });

  it("rejects a file that isn't a recording of this version", async () => {
    const file = path.join(server.root, "bad.ndjson");
    writeFileSync(file, `${JSON.stringify({ format: "other", version: 9 })}\n`);
    await expect(createSession(server.root).replay(file)).rejects.toThrow(
      "isn't a version 1 devtools recording",
    );
  });

  it("reports the app as absent when the dev server's app disconnects", async () => {
    server.disconnect();
    const reply = await createSession(server.root).run({
      op: "tap",
      target: { id: 7 },
    });
    expect(reply).toMatchObject({ ok: false, error: { code: "no_app" } });
  });

  it("fails clearly when no dev server is running", async () => {
    const empty = mkdtempSync(path.join(tmpdir(), "sveltenative-empty-"));
    await expect(discover(empty)).rejects.toThrow("No running dev server");
  });
});

describe("run_steps", () => {
  const session = {
    run: async (op: Op): Promise<ReplyEnvelope> => {
      if (op.op === "find")
        return {
          id: 1,
          ok: true,
          result: { matches: [{ id: 3, text: "Count: 1" }] },
        };
      if (op.op === "screenshot")
        return {
          id: 2,
          ok: true,
          result: {
            format: "png",
            width: 1,
            height: 1,
            scale: 1,
            data: "QQ==",
          },
        };
      return {
        id: 3,
        ok: false,
        error: { code: "covered", message: "covered by an alert" },
      };
    },
  };

  it("passes steps whose assertions hold", async () => {
    const report = await runSteps(session, [
      {
        name: "count shows one",
        op: { op: "find", selector: { testid: "count" } },
        expect: [
          { path: "matches.0.text", equals: "Count: 1" },
          { path: "matches.0.id", exists: true },
          { path: "matches.0.text", includes: "Count" },
        ],
      },
    ]);
    expect(report).toMatchObject({ pass: true, passed: 1, failed: 0 });
    expect(report.screenshots).toEqual([]);
  });

  it("fails a step with a screenshot and stops by default", async () => {
    const report = await runSteps(session, [
      {
        op: { op: "find", selector: { testid: "count" } },
        expect: [{ path: "matches.0.text", equals: "Count: 2" }],
      },
      { op: { op: "find", selector: { testid: "later" } } },
    ]);
    expect(report.pass).toBe(false);
    expect(report.steps).toHaveLength(1);
    expect(report.steps[0]?.failures[0]).toContain("Count: 1");
    expect(report.screenshots).toEqual([{ step: 0, data: "QQ==" }]);
  });

  it("keeps going past a failure when asked", async () => {
    const report = await runSteps(
      session,
      [
        { op: { op: "tap", target: { id: 9 } } },
        { op: { op: "find", selector: { testid: "count" } } },
      ],
      { stopOnFailure: false },
    );
    expect(report).toMatchObject({ pass: false, passed: 1, failed: 1 });
  });

  it("accepts an expected error code and fails on another", async () => {
    const covered = await runSteps(session, [
      { op: { op: "tap", target: { id: 9 } }, expectError: "covered" },
    ]);
    expect(covered.pass).toBe(true);
    const disabled = await runSteps(session, [
      { op: { op: "tap", target: { id: 9 } }, expectError: "disabled" },
    ]);
    expect(disabled.steps[0]?.failures[0]).toContain("not disabled");
  });
});

async function exchange(
  requests: Array<unknown>,
  cwd: string,
): Promise<Array<Record<string, unknown>>> {
  const input = new PassThrough();
  const output = new PassThrough();
  let buffer = "";
  output.on("data", (chunk: Buffer) => {
    buffer += chunk.toString();
  });
  const done = serve({ version: "0.0.0", input, output, cwd });
  for (const request of requests) input.write(`${JSON.stringify(request)}\n`);
  input.end();
  await done;
  const lines: Array<Record<string, unknown>> = [];
  for (const line of buffer.split("\n"))
    if (line.trim() !== "")
      lines.push(JSON.parse(line) as Record<string, unknown>);
  return lines;
}

describe("the devtools tools in sveltenative mcp", () => {
  it("lists the tools next to the autofixer with their input schemas", async () => {
    const [list] = await exchange(
      [{ jsonrpc: "2.0", id: 1, method: "tools/list" }],
      "/nonexistent",
    );
    const tools = (
      list?.result as {
        tools: Array<{
          name: string;
          inputSchema: { properties?: Record<string, unknown> };
        }>;
      }
    ).tools;
    expect(tools.map((tool) => tool.name)).toEqual([
      "sveltenative-autofixer",
      "tree",
      "find",
      "screenshot",
      "tap",
      "type_text",
      "press_key",
      "scroll",
      "swipe",
      "layout",
      "environment",
      "prefer",
      "logs",
      "clock",
      "perf",
      "record_start",
      "record_stop",
      "replay",
      "run_steps",
    ]);
    expect(
      Object.keys(
        tools.find((tool) => tool.name === "tap")?.inputSchema.properties ?? {},
      ),
    ).toEqual(["target"]);
    expect(
      Object.keys(
        tools.find((tool) => tool.name === "prefer")?.inputSchema.properties ??
          {},
      ),
    ).toEqual(["appearance", "textSize", "locale"]);
  });

  it("answers a tool call with an error when the arguments are wrong", async () => {
    const [reply] = await exchange(
      [
        {
          jsonrpc: "2.0",
          id: 3,
          method: "tools/call",
          params: { name: "clock", arguments: { action: "warp" } },
        },
      ],
      "/nonexistent",
    );
    expect(reply?.result).toMatchObject({ isError: true });
  });

  it("returns an error for an unknown tool", async () => {
    const [reply] = await exchange(
      [
        {
          jsonrpc: "2.0",
          id: 4,
          method: "tools/call",
          params: { name: "teleport", arguments: {} },
        },
      ],
      "/nonexistent",
    );
    expect(reply?.result).toMatchObject({ isError: true });
  });

  it("drives the running app through a tool call", async () => {
    const server = await devServer(() => tapped);
    try {
      const [reply] = await exchange(
        [
          {
            jsonrpc: "2.0",
            id: 5,
            method: "tools/call",
            params: { name: "tap", arguments: { target: { testid: "save" } } },
          },
        ],
        server.root,
      );
      expect(reply?.result).toMatchObject({ structuredContent: tapped.result });
    } finally {
      server.close();
    }
  });

  it("returns a screenshot as image content", async () => {
    const server = await devServer(() => ({
      ok: true,
      result: { format: "png", width: 1, height: 1, scale: 1, data: "QQ==" },
    }));
    try {
      const [reply] = await exchange(
        [
          {
            jsonrpc: "2.0",
            id: 6,
            method: "tools/call",
            params: { name: "screenshot", arguments: {} },
          },
        ],
        server.root,
      );
      expect(reply?.result).toMatchObject({
        content: [
          { type: "text" },
          { type: "image", data: "QQ==", mimeType: "image/png" },
        ],
        structuredContent: { format: "png", width: 1 },
      });
    } finally {
      server.close();
    }
  });
});
