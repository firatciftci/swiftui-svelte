import type { Server } from "node:http";
import { Buffer } from "node:buffer";
import { mkdirSync, mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import { createServer } from "node:http";
import { tmpdir } from "node:os";
import path from "node:path";
import { PassThrough } from "node:stream";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import type {
  DevtoolsError,
  Op,
  ReplyEnvelope,
} from "@sveltenative/swiftui/devtools/protocol";
import { createBroker } from "@sveltenative/swiftui/devtools/broker";
import { serveDevtools } from "@sveltenative/swiftui/devtools/mcp";
import {
  devtoolsCallPath,
  devtoolsReplyPath,
} from "@sveltenative/swiftui/devtools/protocol";
import { parseOp } from "@sveltenative/swiftui/devtools/schema";
import {
  createSession,
  discover,
} from "@sveltenative/swiftui/devtools/session";
import { verify } from "@sveltenative/swiftui/devtools/verify";

type Outcome =
  | { ok: true; result: unknown }
  | { ok: false; error: DevtoolsError };

type Answer = (op: Op) => Outcome | Promise<Outcome>;

function fakeApp(answer: Answer) {
  let isConnected = true;
  const broker = createBroker({
    hasApp: () => isConnected,
    send: (call) => {
      void Promise.resolve(answer(call.op)).then((outcome) => {
        broker.reply({ id: call.id, ...outcome });
      });
    },
  });
  return {
    broker,
    disconnect: () => {
      isConnected = false;
    },
  };
}

async function devServer(
  app: ReturnType<typeof fakeApp>,
): Promise<{ url: string; close: () => void }> {
  return new Promise((resolve) => {
    const server: Server = createServer((request, response) => {
      const chunks: Array<Buffer> = [];
      request.on("data", (chunk: Buffer) => {
        chunks.push(chunk);
      });
      request.on("end", () => {
        const body: unknown = JSON.parse(
          Buffer.concat(chunks).toString() || "{}",
        );
        const route = (request.url ?? "").replace("/@sveltenative", "");
        const reply = (value: unknown) => {
          response.setHeader("content-type", "application/json");
          response.end(JSON.stringify(value));
        };
        if (route === devtoolsCallPath) {
          const op = parseOp((body as { op: unknown }).op);
          if (op == null)
            return reply({
              id: 0,
              ok: false,
              error: { code: "invalid", message: "bad op" },
            });
          void app.broker.call(op, 2000).then(reply);
          return;
        }
        if (route === devtoolsReplyPath) {
          app.broker.reply(body as ReplyEnvelope);
          return reply({});
        }
        response.statusCode = 404;
        response.end();
      });
    });
    server.listen(0, "127.0.0.1", () => {
      const address = server.address();
      const port =
        typeof address === "object" && address != null ? address.port : 0;
      resolve({
        url: `http://127.0.0.1:${port}/@sveltenative`,
        close: () => server.close(),
      });
    });
  });
}

async function workspace(url: string): Promise<string> {
  const root = mkdtempSync(path.join(tmpdir(), "sveltenative-devtools-"));
  mkdirSync(path.join(root, "node_modules", ".sveltenative"), {
    recursive: true,
  });
  writeFileSync(
    path.join(root, "node_modules", ".sveltenative", "devtools.json"),
    JSON.stringify({ url }),
  );
  return root;
}

const tapped: Outcome = {
  ok: true,
  result: { path: "handler", node: { id: 7, name: "btn", kind: "element" } },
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
});

describe("a session against a running app", () => {
  let server: { url: string; close: () => void };
  let cwd: string;
  let app: ReturnType<typeof fakeApp>;
  let findCalls = 0;

  beforeAll(async () => {
    app = fakeApp(async (op) => {
      if (op.op === "find") {
        findCalls += 1;
        if (findCalls < 3) return { ok: true, result: { matches: [] } };
        return {
          ok: true,
          result: {
            matches: [{ id: 7, name: "btn", kind: "element", testid: "save" }],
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
    server = await devServer(app);
    cwd = await workspace(server.url);
  });

  afterAll(() => {
    server.close();
  });

  it("finds the app's URL from the discovery file", async () => {
    expect(await discover(cwd)).toBe(server.url);
  });

  it("runs a tap and returns the host's result", async () => {
    const session = createSession(cwd);
    const reply = await session.run({ op: "tap", target: { testid: "save" } });
    expect(reply.id).toBeTypeOf("number");
    expect(reply).toEqual({ id: reply.id, ...tapped });
  });

  it("polls find until the node appears", async () => {
    findCalls = 0;
    const session = createSession(cwd);
    const reply = await session.run({
      op: "find",
      selector: { testid: "save" },
      timeoutMs: 2000,
    });
    expect(reply).toMatchObject({ ok: true, result: { matches: [{ id: 7 }] } });
    expect(findCalls).toBe(3);
  });

  it("records a run and replays it without differences", async () => {
    const file = path.join(cwd, "run.ndjson");
    const session = createSession(cwd);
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
    const report = await session.replay(file);
    expect(report).toEqual({ steps: 2, mismatches: [] });
  });

  it("reports a replay mismatch when the app's answer changed", async () => {
    const file = path.join(cwd, "changed.ndjson");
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
          result: { path: "binding" },
        }),
      ].join("\n")}\n`,
    );
    const report = await createSession(cwd).replay(file);
    expect(report.mismatches).toHaveLength(1);
    expect(report.mismatches[0]).toMatchObject({ seq: 1, op: "tap" });
  });

  it("rejects a file that isn't a recording of this version", async () => {
    const file = path.join(cwd, "bad.ndjson");
    writeFileSync(file, `${JSON.stringify({ format: "other", version: 9 })}\n`);
    await expect(createSession(cwd).replay(file)).rejects.toThrow(
      "isn't a version 1 devtools recording",
    );
  });

  it("reports the app as absent when the dev server's app disconnects", async () => {
    app.disconnect();
    const reply = await createSession(cwd).run({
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

describe("verify", () => {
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
        error: { code: "not_found", message: "missing" },
      };
    },
    startRecording: async () => ({ file: "" }),
    stopRecording: () => null,
    replay: async () => ({ steps: 0, mismatches: [] }),
  };

  it("passes steps whose assertions hold", async () => {
    const report = await verify(session, [
      {
        name: "count shows one",
        op: { op: "find", selector: { testid: "count" } },
        expect: [
          { path: "matches.0.text", equals: "Count: 1" },
          { path: "matches.0.id", exists: true },
        ],
      },
    ]);
    expect(report).toMatchObject({ pass: true, passed: 1, failed: 0 });
    expect(report.screenshots).toEqual([]);
  });

  it("fails a step with a screenshot and stops by default", async () => {
    const report = await verify(session, [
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

  it("accepts an expected error code", async () => {
    const report = await verify(session, [
      { op: { op: "tap", target: { id: 9 } }, expectError: "not_found" },
    ]);
    expect(report.pass).toBe(true);
  });
});

async function exchange(
  requests: Array<unknown>,
  cwd: string,
): Promise<Array<Record<string, unknown>>> {
  const input = new PassThrough();
  const output = new PassThrough();
  const lines: Array<Record<string, unknown>> = [];
  let buffer = "";
  output.on("data", (chunk: Buffer) => {
    buffer += chunk.toString();
  });
  const done = serveDevtools({ version: "0.0.0", input, output, cwd });
  for (const request of requests) input.write(`${JSON.stringify(request)}\n`);
  input.end();
  await done;
  for (const line of buffer.split("\n"))
    if (line.trim() !== "")
      lines.push(JSON.parse(line) as Record<string, unknown>);
  return lines;
}

describe("the MCP server", () => {
  it("lists the typed tools and their input schemas", async () => {
    const [, list] = await exchange(
      [
        {
          jsonrpc: "2.0",
          id: 1,
          method: "initialize",
          params: { protocolVersion: "2025-06-18" },
        },
        { jsonrpc: "2.0", id: 2, method: "tools/list" },
      ],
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
    const names = tools.map((tool) => tool.name);
    expect(names).toEqual(
      expect.arrayContaining([
        "tree",
        "find",
        "tap",
        "type_text",
        "press_key",
        "clock",
        "record_start",
        "replay",
        "verify",
      ]),
    );
    expect(
      Object.keys(
        tools.find((tool) => tool.name === "tap")?.inputSchema.properties ?? {},
      ),
    ).toEqual(["target"]);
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
    const app = fakeApp(async () => tapped);
    const server = await devServer(app);
    const cwd = await workspace(server.url);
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
        cwd,
      );
      expect(reply?.result).toMatchObject({ structuredContent: tapped.result });
    } finally {
      server.close();
    }
  });
});
