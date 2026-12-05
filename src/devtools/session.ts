import { appendFile, readFile, writeFile } from "node:fs/promises";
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
  timeoutFor,
} from "./protocol.ts";
import { parseOp } from "./schema.ts";
import { discoveryFile } from "./server.ts";

const volatileKeys = new Set([
  "data",
  "time",
  "now",
  "next",
  "elapsedMs",
  "frame",
]);
const pollInterval = 100;

export type Recording = { file: string; count: number };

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
  recording: () => Recording | null;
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

type Endpoint = { url: string; token: string };

function field(value: unknown, name: string): unknown {
  return typeof value === "object" && value != null
    ? (Reflect.get(value, name) as unknown)
    : undefined;
}

export async function discover(cwd: string): Promise<Endpoint> {
  let text: string;
  try {
    text = await readFile(discoveryFile(cwd), "utf8");
  } catch {
    throw new Error(
      `No running dev server was found in ${cwd}. Run sveltenative ios (or the dev server) in the app's folder first.`,
    );
  }
  const parsed: unknown = JSON.parse(text);
  const url = field(parsed, "url");
  const token = field(parsed, "token");
  if (typeof url !== "string" || typeof token !== "string")
    throw new TypeError(`The devtools discovery file in ${cwd} is malformed.`);
  return { url, token };
}

async function once(cwd: string, op: Op): Promise<ReplyEnvelope> {
  const { url, token } = await discover(cwd);
  try {
    const response = await fetch(`${url}${devtoolsCallPath}`, {
      method: "POST",
      headers: {
        authorization: `Bearer ${token}`,
        "content-type": "application/json",
      },
      body: JSON.stringify({ op }),
      signal: AbortSignal.timeout(timeoutFor(op) + 5000),
    });
    return (await response.json()) as ReplyEnvelope;
  } catch (error) {
    return transportFailure(0, url, error);
  }
}

async function sleep(milliseconds: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, milliseconds));
}

async function runWithPolling(
  send: (op: Op) => Promise<ReplyEnvelope>,
  op: Op,
): Promise<ReplyEnvelope> {
  if (op.op !== "find" || op.timeoutMs == null || op.timeoutMs === 0)
    return send(op);
  const deadline = Date.now() + op.timeoutMs;
  for (;;) {
    const reply = await send(op);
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

export function createSession(
  cwd: string,
  {
    send = async (op) => once(cwd, op),
    recording: resumed = null,
  }: {
    send?: (op: Op) => Promise<ReplyEnvelope>;
    recording?: Recording | null;
  } = {},
): Session {
  let recording = resumed;

  const append = async (entry: RecordingEntry): Promise<void> => {
    if (recording == null) return;
    await appendFile(recording.file, `${JSON.stringify(entry)}\n`);
    recording.count += 1;
  };

  const run = async (op: Op): Promise<ReplyEnvelope> => {
    const reply = await runWithPolling(send, op);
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
      const environment = await send({ op: "environment" });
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
        const reply = await runWithPolling(send, op);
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
    recording: () => recording,
  };
}
