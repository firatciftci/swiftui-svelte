import { originalPositionFor, TraceMap } from "@jridgewell/trace-mapping";
import { readFileSync } from "node:fs";
import path from "node:path";
import { z } from "zod";
import type { LogEntry, ReplyEnvelope, SourceLocation } from "./protocol.ts";

type Frame = NonNullable<LogEntry["stack"]>[number];

const logsReply = z.object({
  next: z.number(),
  entries: z.array(
    z.object({
      seq: z.number(),
      time: z.number(),
      level: z.string(),
      message: z.string(),
      stack: z
        .array(
          z.object({
            file: z.string(),
            line: z.number(),
            column: z.number(),
            function: z.string().optional(),
          }),
        )
        .optional(),
    }),
  ),
});

function bundleName(file: string): string {
  try {
    return path.basename(new URL(file).pathname);
  } catch {
    return path.basename(file.split("?", 1)[0] ?? file);
  }
}

function readMap(outFile: string): TraceMap | null {
  try {
    return new TraceMap(readFileSync(`${outFile}.map`, "utf8"));
  } catch {
    return null;
  }
}

function mapFrame(
  frame: Frame,
  map: TraceMap | null,
  outFile: string,
  root: string,
): Frame {
  if (map == null || bundleName(frame.file) !== path.basename(outFile))
    return frame;
  const original = originalPositionFor(map, {
    line: frame.line,
    column: Math.max(frame.column - 1, 0),
  });
  if (original.source == null) return frame;
  const source = path
    .relative(root, path.resolve(path.dirname(outFile), original.source))
    .split(path.sep)
    .join("/");
  const mapped: SourceLocation & { function?: string } = {
    file: source,
    line: original.line,
    column: original.column + 1,
    ...(frame.function != null && { function: frame.function }),
  };
  return mapped;
}

export function mapLogsReply(
  reply: ReplyEnvelope,
  { outFile, root }: { outFile: string; root: string },
): ReplyEnvelope {
  if (!reply.ok) return reply;
  const parsed = logsReply.safeParse(reply.result);
  if (!parsed.success) return reply;
  const map = readMap(outFile);
  const entries = parsed.data.entries.map((entry) => {
    if (entry.stack == null) return entry;
    return {
      ...entry,
      stack: entry.stack.map((frame) => mapFrame(frame, map, outFile, root)),
    };
  });
  return { ...reply, result: { next: parsed.data.next, entries } };
}
