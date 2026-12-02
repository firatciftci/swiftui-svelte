import { z } from "zod";

export const devtoolsVersion = 1;
export const devtoolsEvent = "sveltenative:devtools";
export const devtoolsCallPath = "/devtools";
export const devtoolsReplyPath = "/devtools/reply";
export const devtoolsRecordingFormat = "sveltenative.devtools.recording";

export const nativeOps = [
  "tree",
  "find",
  "screenshot",
  "tap",
  "type",
  "key",
  "scroll",
  "swipe",
  "layout",
  "environment",
] as const;

export const appOps = [...nativeOps, "logs", "clock", "perf"] as const;

export const errorCodes = [
  "no_app",
  "timeout",
  "not_found",
  "ambiguous",
  "unsupported",
  "invalid",
  "failed",
] as const;

export const selectorSchema = z
  .object({
    id: z.number().int().nonnegative().optional(),
    testid: z.string().optional(),
    label: z.string().optional(),
    text: z.string().optional(),
    name: z
      .string()
      .optional()
      .describe("The element name, such as btn or textfield."),
    index: z
      .number()
      .int()
      .nonnegative()
      .optional()
      .describe("Which match to use when several match."),
  })
  .describe(
    "Finds a node. Every key given must match. Use id from a tree or find result when you have it.",
  );

export type Selector = z.infer<typeof selectorSchema>;

const screenshotOptions = z.object({
  target: selectorSchema.optional(),
  scale: z.number().positive().max(3).optional(),
});

export const opSchemas = {
  tree: z.object({
    op: z.literal("tree"),
    root: selectorSchema.optional(),
    depth: z.number().int().positive().optional(),
  }),
  find: z.object({
    op: z.literal("find"),
    selector: selectorSchema,
    all: z.boolean().optional(),
    timeoutMs: z.number().int().nonnegative().max(30_000).optional(),
  }),
  screenshot: screenshotOptions.extend({ op: z.literal("screenshot") }),
  tap: z.object({ op: z.literal("tap"), target: selectorSchema }),
  type: z.object({
    op: z.literal("type"),
    target: selectorSchema,
    text: z.string(),
    submit: z.boolean().optional(),
  }),
  key: z.object({
    op: z.literal("key"),
    key: z
      .string()
      .describe(
        "A key name such as return, escape, tab, delete, or a character.",
      ),
    target: selectorSchema.optional(),
  }),
  scroll: z.object({
    op: z.literal("scroll"),
    target: selectorSchema,
    dx: z.number().optional(),
    dy: z.number().optional(),
    to: z.enum(["top", "bottom"]).optional(),
  }),
  swipe: z.object({
    op: z.literal("swipe"),
    target: selectorSchema,
    direction: z.enum(["up", "down", "left", "right"]),
    distance: z.number().positive().optional(),
  }),
  layout: z.object({ op: z.literal("layout"), target: selectorSchema }),
  environment: z.object({ op: z.literal("environment") }),
  logs: z.object({
    op: z.literal("logs"),
    since: z.number().int().nonnegative().optional(),
    level: z.enum(["debug", "info", "log", "warn", "error"]).optional(),
  }),
  clock: z.object({
    op: z.literal("clock"),
    action: z.enum(["status", "pause", "resume", "step", "set"]),
    ms: z.number().nonnegative().optional(),
    time: z.number().nonnegative().optional(),
  }),
  perf: z.object({ op: z.literal("perf") }),
} as const;

export type AppOpName = (typeof appOps)[number];
export type NativeOpName = (typeof nativeOps)[number];

export type Op = {
  [Name in keyof typeof opSchemas]: z.infer<(typeof opSchemas)[Name]>;
}[keyof typeof opSchemas];

export type Point = { x: number; y: number };
export type Frame = { x: number; y: number; width: number; height: number };
export type SourceLocation = { file: string; line: number; column: number };

export type NodeSummary = {
  id: number;
  name: string;
  kind: "fragment" | "element" | "text";
  text?: string;
  label?: string;
  testid?: string;
  frame?: Frame;
  source?: SourceLocation;
};

export type TreeNode = NodeSummary & {
  attributes: Record<string, unknown>;
  children: Array<TreeNode>;
};

export type TreeResult = { roots: Array<TreeNode> };

export type LogEntry = {
  seq: number;
  time: number;
  level: string;
  message: string;
  stack?: Array<SourceLocation & { function?: string }>;
};

export type ErrorCode = (typeof errorCodes)[number];

export type DevtoolsError = { code: ErrorCode; message: string };

export type ReplyEnvelope =
  | { id: number; ok: true; result: unknown }
  | { id: number; ok: false; error: DevtoolsError };

export type CallEnvelope = { id: number; op: Op };

export type RecordingHeader = {
  format: typeof devtoolsRecordingFormat;
  version: typeof devtoolsVersion;
  recordedAt: string;
  environment: unknown;
};

export type RecordingEntry = {
  seq: number;
  op: Op;
  ok: boolean;
  result?: unknown;
  error?: DevtoolsError;
};

export const opUnion = z.discriminatedUnion("op", [
  opSchemas.tree,
  opSchemas.find,
  opSchemas.screenshot,
  opSchemas.tap,
  opSchemas.type,
  opSchemas.key,
  opSchemas.scroll,
  opSchemas.swipe,
  opSchemas.layout,
  opSchemas.environment,
  opSchemas.logs,
  opSchemas.clock,
  opSchemas.perf,
]);

export function parseOp(value: unknown): Op | null {
  const parsed = opUnion.safeParse(value);
  return parsed.success ? parsed.data : null;
}
