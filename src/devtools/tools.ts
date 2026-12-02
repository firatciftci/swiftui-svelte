import { z } from "zod";
import type { Content, Tool, ToolResult } from "@sveltenative/swiftui/mcp";
import type { ReplyEnvelope } from "./protocol.ts";
import type { Step } from "./steps.ts";
import { errorCodes } from "./protocol.ts";
import { opSchemas, opUnion, parseOp } from "./schema.ts";
import { createSession } from "./session.ts";
import { runSteps } from "./steps.ts";

const assertionSchema = z.object({
  path: z
    .string()
    .describe("A dotted path into the result, such as matches.0.text."),
  exists: z.boolean().optional(),
  equals: z.unknown().optional(),
  includes: z.string().optional(),
});

const stepsSchema = z.object({
  steps: z.array(
    z.object({
      name: z.string().optional(),
      op: opUnion,
      expect: z.array(assertionSchema).optional(),
      expectError: z.enum(errorCodes).optional(),
    }),
  ),
  stopOnFailure: z.boolean().optional(),
});

const fileSchema = z.object({
  file: z.string().describe("The path of the recording."),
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
      "Returns the native node tree of the running app as JSON. By default it keeps text and the nodes a user can see and act on, each with its id, element name, text or accessibility label, test id, frame, and the source file and line that made it. Pass full to get every node with its attributes.",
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
      "Taps a node, found by its test id, accessibility label, text, or id, the way VoiceOver activates it. It fails with disabled, inert, covered, or offscreen when a user couldn't tap it. Native controls without a node, such as a navigation bar's back button or an alert's buttons, are found by their label. The result's path is accessibility when the platform activated the control, and handler when the node's tap handler ran.",
  },
  {
    name: "type_text",
    op: "type",
    description:
      "Focuses a text field, found the same way as tap, and types text into it through the platform's text input. Set submit to press return after the text.",
  },
  {
    name: "press_key",
    op: "key",
    description:
      "Presses a key, such as return, escape, tab, delete, or a character, on a node or the focused field.",
  },
  {
    name: "scroll",
    op: "scroll",
    description: "Scrolls a scroll view to its top or bottom.",
  },
  {
    name: "swipe",
    op: "swipe",
    description:
      "Swipes across a node in a direction, the same drag event a user's swipe produces. It fails like tap when a user couldn't reach the node.",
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
      "Returns the host's environment: platform, OS version, device, app and bundle versions, color scheme, text size, locale, and screen.",
  },
  {
    name: "prefer",
    op: "prefer",
    description:
      "Sets the appearance (light or dark), the text size, or the locale that the app sees, as if the user changed them in Settings, so you can check a screen in dark mode or at the largest text size. Pass system to go back to the device's setting.",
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
      "Controls the app's clock. Pausing it freezes timers, requestAnimationFrame, Date, and performance.now, and turns off native animations so each change lands at once. Step advances the paused clock by ms, runs what is due, and settles promises between timers. Use it to make a run deterministic before a screenshot.",
  },
  {
    name: "perf",
    op: "perf",
    description:
      "Returns the app's performance counters: node count, the largest frame gap, and the time spent applying the last commit.",
  },
];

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

const inputs: Record<keyof typeof opSchemas, z.ZodType> = {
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
  prefer: opSchemas.prefer.omit({ op: true }),
  logs: opSchemas.logs.omit({ op: true }),
  clock: opSchemas.clock.omit({ op: true }),
  perf: opSchemas.perf.omit({ op: true }),
};

function schema(type: z.ZodType): Record<string, unknown> {
  return z.toJSONSchema(type);
}

export function devtoolsTools(cwd: string): Array<Tool> {
  const session = createSession(cwd);
  const operationTools = operations.map(({ name, op, description }): Tool => ({
    name,
    description,
    inputSchema: schema(inputs[op]),
    run: async (args) => {
      const parsed = parseOp({ ...(typeof args === "object" && args), op });
      if (parsed == null)
        return errorResult(`The arguments don't match ${name}.`);
      return replyResult(await session.run(parsed));
    },
  }));
  return [
    ...operationTools,
    {
      name: "record_start",
      description:
        "Starts recording every operation and its result to an NDJSON file, with the environment in its first line. Replay the file with replay to reproduce a run.",
      inputSchema: schema(fileSchema),
      run: async (args) =>
        textResult(await session.startRecording(fileSchema.parse(args).file)),
    },
    {
      name: "record_stop",
      description: "Stops the recording started with record_start.",
      inputSchema: schema(z.object({})),
      run: async () =>
        textResult(session.stopRecording() ?? { file: null, steps: 0 }),
    },
    {
      name: "replay",
      description:
        "Replays a recording made by record_start against the running app and reports each step whose result differs from the recording. Volatile fields such as screenshot data and timestamps are ignored.",
      inputSchema: schema(fileSchema),
      run: async (args) =>
        textResult(await session.replay(fileSchema.parse(args).file)),
    },
    {
      name: "run_steps",
      description:
        "Runs a sequence of operations with assertions and returns pass or fail for each step. Each assertion checks a dotted path in the step's result, and expectError expects an error code instead. A failing step returns a screenshot. Stops at the first failure unless stopOnFailure is false.",
      inputSchema: schema(stepsSchema),
      run: async (args) => {
        const parsed = stepsSchema.safeParse(args);
        if (!parsed.success) return errorResult(parsed.error.message);
        const steps: Array<Step> = parsed.data.steps;
        const { screenshots, ...summary } = await runSteps(session, steps, {
          stopOnFailure: parsed.data.stopOnFailure ?? true,
        });
        const images: Array<Content> = screenshots.map(({ data }) => ({
          type: "image",
          data,
          mimeType: "image/png",
        }));
        return {
          content: [{ type: "text", text: JSON.stringify(summary) }, ...images],
          structuredContent: summary,
          isError: !summary.pass,
        };
      },
    },
  ];
}
