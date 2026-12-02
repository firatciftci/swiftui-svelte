import { appendFile, readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import { isDeepStrictEqual } from "node:util";
import type {
  DevtoolsError,
  Op,
  RecordingEntry,
  RecordingHeader,
  ReplyEnvelope,
} from "./protocol.ts";
import {
  devtoolsCallPath,
  devtoolsRecordingFormat,
  devtoolsVersion,
} from "./protocol.ts";
import { parseOp } from "./schema.ts";

const defaultTimeout = 10_000;
const timeouts: Partial<Record<Op["op"], number>> = { screenshot: 20_000 };
const volatileKeys = new Set(["data", "time", "now", "next", "elapsedMs"]);
const pollInterval = 100;

type Recording = { file: string; count: number };

type ReplayReport = {
  steps: number;
  mismatches: Array<{
    seq: number;
    op: Op["op"];
    expected: unknown;
    actual: unknown;
  }>;
};

export type Session = {
  run: (op: Op) => Promise<ReplyEnvelope>;
  startRecording: (file: string) => Promise<{ file: string }>;
  stopRecording: () => { file: string; steps: number } | null;
  replay: (file: string) => Promise<ReplayReport>;
};

function transportFailure(
  id: number,
  url: string,
  error: unknown,
): ReplyEnvelope {
  const detail = error instanceof Error ? error.message : String(error);
  const failure: DevtoolsError = {
    code: "no_app",
    message: `The dev server at ${url} didn't answer (${detail}). Start it with sveltenative ios, or run the command in the app's folder.`,
  };
  return { id, ok: false, error: failure };
}

export async function discover(cwd: string): Promise<string> {
  const file = path.join(cwd, "node_modules", ".sveltenative", "devtools.json");
  let text: string | null;
  try {
    text = await readFile(file, "utf8");
  } catch {
    text = null;
  }
  if (text == null)
    throw new Error(
      `No running dev server was found in ${cwd}. Run sveltenative ios (or the dev server) in the app's folder first.`,
    );
  const parsed: unknown = JSON.parse(text);
  if (
    typeof parsed !== "object" ||
    parsed == null ||
    !("url" in parsed) ||
    typeof parsed.url !== "string"
  )
    throw new Error(`The devtools discovery file in ${cwd} is malformed.`);
  return parsed.url;
}

async function post(
  url: string,
  body: unknown,
  timeout: number,
): Promise<ReplyEnvelope> {
  const response = await fetch(`${url}${devtoolsCallPath}`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify(body),
    signal: AbortSignal.timeout(timeout + 5000),
  });
  return (await response.json()) as ReplyEnvelope;
}

function timeoutFor(op: Op): number {
  return timeouts[op.op] ?? defaultTimeout;
}

async function once(cwd: string, op: Op): Promise<ReplyEnvelope> {
  const url = await discover(cwd);
  try {
    return await post(url, { op }, timeoutFor(op));
  } catch (error) {
    return transportFailure(0, url, error);
  }
}

async function sleep(milliseconds: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, milliseconds));
}

async function runWithPolling(cwd: string, op: Op): Promise<ReplyEnvelope> {
  if (op.op !== "find" || op.timeoutMs == null || op.timeoutMs === 0)
    return once(cwd, op);
  const deadline = Date.now() + op.timeoutMs;
  for (;;) {
    const reply = await once(cwd, op);
    const matches =
      reply.ok && isMatchList(reply.result) ? reply.result.matches : [];
    if (matches.length > 0 || Date.now() >= deadline || !reply.ok) return reply;
    await sleep(pollInterval);
  }
}

function isMatchList(value: unknown): value is { matches: Array<unknown> } {
  return (
    typeof value === "object" &&
    value != null &&
    "matches" in value &&
    Array.isArray(value.matches)
  );
}

function stripVolatile(value: unknown): unknown {
  if (Array.isArray(value)) return value.map((item) => stripVolatile(item));
  if (typeof value !== "object" || value == null) return value;
  const entries = Object.entries(value).filter(
    ([key]) => !volatileKeys.has(key),
  );
  return Object.fromEntries(
    entries.map(([key, item]) => [key, stripVolatile(item)]),
  );
}

export function createSession(cwd: string): Session {
  let recording: Recording | null = null;

  const append = async (entry: RecordingEntry): Promise<void> => {
    if (recording == null) return;
    await appendFile(recording.file, `${JSON.stringify(entry)}\n`);
    recording.count += 1;
  };

  const run = async (op: Op): Promise<ReplyEnvelope> => {
    const reply = await runWithPolling(cwd, op);
    if (recording != null) {
      const seq = recording.count + 1;
      await append(
        reply.ok
          ? { seq, op, ok: true, result: reply.result }
          : { seq, op, ok: false, error: reply.error },
      );
    }
    return reply;
  };

  return {
    run,
    async startRecording(file) {
      if (recording != null)
        throw new Error(`Already recording to ${recording.file}.`);
      const environment = await once(cwd, { op: "environment" });
      const header: RecordingHeader = {
        format: devtoolsRecordingFormat,
        version: devtoolsVersion,
        recordedAt: new Date().toISOString(),
        environment: environment.ok ? environment.result : null,
      };
      await writeFile(file, `${JSON.stringify(header)}\n`);
      recording = { file, count: 0 };
      return { file };
    },
    stopRecording() {
      if (recording == null) return null;
      const stopped = { file: recording.file, steps: recording.count };
      recording = null;
      return stopped;
    },
    async replay(file) {
      const content = await readFile(file, "utf8");
      const lines = content.split("\n").filter((line) => line.trim() !== "");
      const [headerLine, ...entryLines] = lines;
      const header: unknown =
        headerLine == null ? null : JSON.parse(headerLine);
      if (
        typeof header !== "object" ||
        header == null ||
        !("format" in header) ||
        header.format !== devtoolsRecordingFormat ||
        !("version" in header) ||
        header.version !== devtoolsVersion
      )
        throw new Error(
          `${file} isn't a version ${devtoolsVersion} devtools recording.`,
        );
      const report: ReplayReport = { steps: 0, mismatches: [] };
      for (const line of entryLines) {
        const entry = JSON.parse(line) as RecordingEntry;
        const op = parseOp(entry.op);
        if (op == null)
          throw new Error(
            `Entry ${entry.seq} in ${file} has an operation this version doesn't know.`,
          );
        const reply = await runWithPolling(cwd, op);
        report.steps += 1;
        const expected = entry.ok
          ? stripVolatile(entry.result)
          : entry.error?.code;
        const actual = reply.ok
          ? stripVolatile(reply.result)
          : reply.error.code;
        if (!isDeepStrictEqual(expected, actual))
          report.mismatches.push({
            seq: entry.seq,
            op: op.op,
            expected,
            actual,
          });
      }
      return report;
    },
  };
}
