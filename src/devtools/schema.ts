import { z } from "zod";

const selectorSchema = z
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

const textSizes = [
  "xSmall",
  "small",
  "medium",
  "large",
  "xLarge",
  "xxLarge",
  "xxxLarge",
  "accessibility1",
  "accessibility2",
  "accessibility3",
  "accessibility4",
  "accessibility5",
  "system",
] as const;

export const opSchemas = {
  tree: z.object({
    op: z.literal("tree"),
    root: selectorSchema.optional(),
    depth: z.number().int().positive().optional(),
    full: z
      .boolean()
      .optional()
      .describe(
        "Return every node with its attributes. By default the tree keeps only text and the nodes that a user can see and act on.",
      ),
  }),
  find: z.object({
    op: z.literal("find"),
    selector: selectorSchema,
    all: z.boolean().optional(),
    timeoutMs: z.number().int().nonnegative().max(30_000).optional(),
  }),
  screenshot: z.object({
    op: z.literal("screenshot"),
    target: selectorSchema.optional(),
    scale: z.number().positive().max(3).optional(),
  }),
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
    to: z.enum(["top", "bottom"]),
  }),
  swipe: z.object({
    op: z.literal("swipe"),
    target: selectorSchema,
    direction: z.enum(["up", "down", "left", "right"]),
    distance: z.number().positive().optional(),
  }),
  layout: z.object({ op: z.literal("layout"), target: selectorSchema }),
  environment: z.object({ op: z.literal("environment") }),
  prefer: z.object({
    op: z.literal("prefer"),
    appearance: z.enum(["light", "dark", "system"]).optional(),
    textSize: z
      .enum(textSizes)
      .optional()
      .describe(
        "A dynamic type size, from xSmall to accessibility5, or system.",
      ),
    locale: z
      .string()
      .optional()
      .describe("A BCP 47 locale, such as fr-FR or ar, or system."),
  }),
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

export type Op = {
  [Name in keyof typeof opSchemas]: z.infer<(typeof opSchemas)[Name]>;
}[keyof typeof opSchemas];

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
  opSchemas.prefer,
  opSchemas.logs,
  opSchemas.clock,
  opSchemas.perf,
]);

export function parseOp(value: unknown): Op | null {
  const parsed = opUnion.safeParse(value);
  return parsed.success ? parsed.data : null;
}
