import type { Readable, Writable } from "node:stream";
import process from "node:process";
import { createInterface } from "node:readline";
import { z } from "zod";
import type { ReplyEnvelope } from "./protocol.ts";
import type { Step } from "./verify.ts";
import { errorCodes } from "./protocol.ts";
import { opSchemas, opUnion, parseOp } from "./schema.ts";
import { createSession } from "./session.ts";
import { verify } from "./verify.ts";

type Message = {
  jsonrpc?: unknown;
  id?: string | number | null;
  method?: unknown;
  params?: unknown;
};

type Content =
  | { type: "text"; text: string }
  | { type: "image"; data: string; mimeType: "image/png" };

type ToolResult = {
  content: Array<Content>;
  structuredContent?: unknown;
  isError?: boolean;
};

type Tool = {
  name: string;
  description: string;
  inputSchema: z.ZodType;
  run: (args: unknown) => Promise<ToolResult>;
};

const assertionSchema = z.object({
  path: z
    .string()
    .describe("A dotted path into the result, such as matches.0.text."),
  exists: z.boolean().optional(),
  equals: z.unknown().optional(),
  includes: z.string().optional(),
});

const stepSchema = z.object({
  name: z.string().optional(),
  op: opUnion,
  expect: z.array(assertionSchema).optional(),
  expectError: z.enum(errorCodes).optional(),
});

const operations: Array<{
  name: string;
  op: keyof typeof opSchemas;
  description: string;
}> = [
  {
    name: "tree",
    op: "tree",
    description:
      "Returns the native node tree of the running app as JSON. Each node has an id, element name, text, accessibility label, test id, frame, source file and line of the component that made it, attributes, and children. Use it to find node ids and to see what is on screen.",
  },
  {
    name: "find",
    op: "find",
    description:
      "Finds nodes by id, test id, accessibility label, text, or element name. Set timeoutMs to wait until the node appears, which is how to wait for an async update. Returns matches, which is empty when nothing matches.",
  },
  {
    name: "screenshot",
    op: "screenshot",
    description:
      "Captures the app's window, or one node when target is given, from the host. Returns a PNG image.",
  },
  {
    name: "tap",
    op: "tap",
    description:
      "Taps a node, found by its test id, accessibility label, text, or id. Returns the path used, which is handler: the node's tap handler runs with the same payload a touch sends.",
  },
  {
    name: "type_text",
    op: "type",
    description:
      "Types text into a text field, found the same way as tap. Set submit to send the field's submit event after the text.",
  },
  {
    name: "press_key",
    op: "key",
    description:
      "Presses a key, such as return, escape, tab, or delete, on a node or the focused node.",
  },
  {
    name: "scroll",
    op: "scroll",
    description:
      "Scrolls a scroll view by dx and dy points, or to its top or bottom with to.",
  },
  {
    name: "swipe",
    op: "swipe",
    description:
      "Swipes across a node in a direction, the same event a user's drag produces.",
  },
  {
    name: "layout",
    op: "layout",
    description:
      "Explains a node's frame: its frame, the frames of its ancestors, and the layout attributes it was given. Notes say what SwiftUI doesn't expose, such as the size proposals its parents sent.",
  },
  {
    name: "environment",
    op: "environment",
    description:
      "Returns the host's environment: platform, OS version, device, app and bundle versions, color scheme, and screen.",
  },
  {
    name: "logs",
    op: "logs",
    description:
      "Returns console output, warnings, and errors from the app since the cursor in since, with stacks mapped to source files. Pass the returned next value as since to read only new entries.",
  },
  {
    name: "clock",
    op: "clock",
    description:
      "Controls the app's clock. Pausing it freezes timers, requestAnimationFrame, Date, and performance.now. Step advances the paused clock by ms and fires what is due. Use it to make a run deterministic before a screenshot.",
  },
  {
    name: "perf",
    op: "perf",
    description:
      "Returns the app's performance counters: node count, the largest frame gap, and the time spent applying the last commit.",
  },
];

const inputs = {
  tree: opSchemas.tree.omit({ op: true }),
  find: opSchemas.find.omit({ op: true }),
  screenshot: opSchemas.screenshot.omit({ op: true }),
  tap: opSchemas.tap.omit({ op: true }),
  type: opSchemas.type.omit({ op: true }),
  key: opSchemas.key.omit({ op: true }),
  scroll: opSchemas.scroll.omit({ op: true }),
  swipe: opSchemas.swipe.omit({ op: true }),
  layout: opSchemas.layout.omit({ op: true }),
  environment: opSchemas.environment.omit({ op: true }),
  logs: opSchemas.logs.omit({ op: true }),
  clock: opSchemas.clock.omit({ op: true }),
  perf: opSchemas.perf.omit({ op: true }),
};

function textResult(value: unknown): ToolResult {
  return {
    content: [{ type: "text", text: JSON.stringify(value) }],
    structuredContent: value,
  };
}

function errorResult(message: string): ToolResult {
  return { content: [{ type: "text", text: message }], isError: true };
}

function isImage(
  value: unknown,
): value is { data: string } & Record<string, unknown> {
  return (
    typeof value === "object" &&
    value != null &&
    "format" in value &&
    value.format === "png" &&
    "data" in value &&
    typeof value.data === "string"
  );
}

function replyResult(reply: ReplyEnvelope): ToolResult {
  if (!reply.ok)
    return {
      ...errorResult(`${reply.error.code}: ${reply.error.message}`),
      structuredContent: reply.error,
    };
  if (!isImage(reply.result)) return textResult(reply.result);
  const { data, ...rest } = reply.result;
  return {
    content: [
      { type: "text", text: JSON.stringify(rest) },
      { type: "image", data, mimeType: "image/png" },
    ],
    structuredContent: rest,
  };
}

export function tools(cwd: string): Array<Tool> {
  const session = createSession(cwd);
  const operationTools: Array<Tool> = operations.map(
    ({ name, op, description }) => ({
      name,
      description,
      inputSchema: inputs[op],
      run: async (args) => {
        const parsed = parseOp({
          op,
          ...(typeof args === "object" && args != null && args),
        });
        if (parsed == null)
          return errorResult(`The arguments don't match ${name}.`);
        return replyResult(await session.run(parsed));
      },
    }),
  );
  return [
    ...operationTools,
    {
      name: "record_start",
      description:
        "Starts recording every operation and its result to an NDJSON file, with the environment in its first line. Replay the file with replay to reproduce a run.",
      inputSchema: z.object({
        file: z.string().describe("The path of the recording to write."),
      }),
      run: async (args) => {
        const { file } = z.object({ file: z.string() }).parse(args);
        return textResult(await session.startRecording(file));
      },
    },
    {
      name: "record_stop",
      description: "Stops the recording started with record_start.",
      inputSchema: z.object({}),
      run: async () => {
        const stopped = session.stopRecording();
        return textResult(stopped ?? { file: null, steps: 0 });
      },
    },
    {
      name: "replay",
      description:
        "Replays a recording made by record_start against the running app and reports each step whose result differs from the recording. Volatile fields such as screenshot data and timestamps are ignored.",
      inputSchema: z.object({ file: z.string() }),
      run: async (args) => {
        const { file } = z.object({ file: z.string() }).parse(args);
        return textResult(await session.replay(file));
      },
    },
    {
      name: "verify",
      description:
        "Runs a sequence of operations with assertions and returns pass or fail for each step. Each assertion checks a dotted path in the step's result. A failing step returns a screenshot. Stops at the first failure unless stopOnFailure is false.",
      inputSchema: z.object({
        steps: z.array(stepSchema),
        stopOnFailure: z.boolean().optional(),
      }),
      run: async (args) => {
        const parsed = z
          .object({
            steps: z.array(stepSchema),
            stopOnFailure: z.boolean().optional(),
          })
          .safeParse(args);
        if (!parsed.success) return errorResult(parsed.error.message);
        const steps: Array<Step> = parsed.data.steps;
        const report = await verify(session, steps, {
          stopOnFailure: parsed.data.stopOnFailure ?? true,
        });
        const { screenshots, ...summary } = report;
        const images: Array<Content> = screenshots.map(({ data }) => ({
          type: "image",
          data,
          mimeType: "image/png",
        }));
        return {
          content: [{ type: "text", text: JSON.stringify(summary) }, ...images],
          structuredContent: summary,
          isError: !report.pass,
        };
      },
    },
  ];
}

function parsed(line: string): Message | null {
  try {
    const value: unknown = JSON.parse(line);
    return typeof value === "object" && value != null && !Array.isArray(value)
      ? value
      : null;
  } catch {
    return null;
  }
}

function field(value: unknown, name: string): unknown {
  return typeof value === "object" && value != null
    ? Reflect.get(value, name)
    : undefined;
}

export async function serveDevtools({
  version,
  input = process.stdin,
  output = process.stdout,
  cwd = process.cwd(),
}: {
  version: string;
  input?: Readable;
  output?: Writable;
  cwd?: string;
}): Promise<void> {
  const send = (reply: Record<string, unknown>): void => {
    output.write(`${JSON.stringify({ jsonrpc: "2.0", ...reply })}\n`);
  };
  const available = tools(cwd);
  const answer = async (
    message: Message,
  ): Promise<
    { result: unknown } | { error: { code: number; message: string } }
  > => {
    switch (message.method) {
      case "initialize": {
        return {
          result: {
            protocolVersion:
              typeof field(message.params, "protocolVersion") === "string"
                ? field(message.params, "protocolVersion")
                : "2025-06-18",
            capabilities: { tools: {} },
            serverInfo: { name: "sveltenative-devtools", version },
            instructions:
              "These tools inspect and drive a running Svelte Native app. Start with tree or find to learn the node ids and test ids, act with tap, type_text, press_key, scroll, or swipe, and check the result with find, layout, or screenshot. Use verify to prove a screen works, and record_start to keep a run you can replay. Pause the clock before a screenshot you compare.",
          },
        };
      }
      case "ping": {
        return { result: {} };
      }
      case "tools/list": {
        return {
          result: {
            tools: available.map(({ name, description, inputSchema }) => ({
              name,
              description,
              inputSchema: z.toJSONSchema(inputSchema),
            })),
          },
        };
      }
      case "tools/call": {
        const name = field(message.params, "name");
        const tool = available.find((candidate) => candidate.name === name);
        if (tool == null)
          return {
            result: errorResult(`There's no tool named ${String(name)}.`),
          };
        try {
          return { result: await tool.run(field(message.params, "arguments")) };
        } catch (error) {
          return {
            result: errorResult(
              error instanceof Error ? error.message : String(error),
            ),
          };
        }
      }
      default: {
        return {
          error: {
            code: -32_601,
            message: `There's no method named ${String(message.method)}.`,
          },
        };
      }
    }
  };
  const pending: Array<Promise<void>> = [];
  const lines = createInterface({ input });
  for await (const line of lines) {
    if (line.trim() === "") continue;
    const message = parsed(line);
    if (message == null) {
      send({ id: null, error: { code: -32_700, message: "Parse error" } });
      continue;
    }
    if (message.id == null) continue;
    const id = message.id;
    pending.push(
      (async () => {
        send({ id, ...(await answer(message)) });
      })(),
    );
  }
  await Promise.all(pending);
}
