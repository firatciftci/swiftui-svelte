import type { LogEntry, Outcome } from "./protocol.ts";
import type { Op } from "./schema.ts";
import {
  clockStatus,
  pauseClock,
  resumeClock,
  setClock,
  stepClock,
} from "./clock.ts";
import { devtoolsReplyPath, nativeOps } from "./protocol.ts";

type Frame = NonNullable<LogEntry["stack"]>[number];

const logLimit = 1000;
const logs: Array<LogEntry> = [];
const answers = new Map<number, (outcome: Outcome) => void>();
const state = { nextLogSeq: 1, nextNativeID: 1, replyURL: "" };
const levels = ["debug", "info", "log", "warn", "error"] as const;
const locationPattern = /:(\d+):(\d+)\)?$/;

function describe(value: unknown): string {
  if (typeof value === "string") return value;
  if (value instanceof Error) return value.stack ?? String(value);
  try {
    const json = JSON.stringify(value);
    return typeof json === "string" ? json : String(value);
  } catch {
    return String(value);
  }
}

function splitName(head: string): [string, string] {
  const at = head.indexOf("@");
  if (at !== -1) return [head.slice(0, at).trim(), head.slice(at + 1)];
  const paren = head.indexOf(" (");
  if (paren !== -1) return [head.slice(0, paren).trim(), head.slice(paren + 2)];
  return ["", head];
}

function parseFrame(line: string): Frame | null {
  const text = line.trim().replace(/^at\s+/, "");
  const location = locationPattern.exec(text);
  if (location == null) return null;
  const [name, file] = splitName(text.slice(0, location.index));
  return {
    file,
    line: Number(location[1]),
    column: Number(location[2]),
    ...(name !== "" && { function: name }),
  };
}

function frames(stack: string): Array<Frame> {
  const found: Array<Frame> = [];
  for (const line of stack.split("\n")) {
    const frame = parseFrame(line);
    if (frame != null) found.push(frame);
  }
  return found;
}

function record(level: (typeof levels)[number], args: Array<unknown>): void {
  const message = args.map((arg) => describe(arg)).join(" ");
  const error = args.find((arg) => arg instanceof Error);
  const stack =
    error instanceof Error && error.stack != null
      ? frames(error.stack)
      : undefined;
  const entry: LogEntry = {
    seq: state.nextLogSeq++,
    time: clockStatus().now,
    level,
    message,
    ...(stack != null && { stack }),
  };
  logs.push(entry);
  if (logs.length > logLimit) logs.splice(0, logs.length - logLimit);
}

function captureConsole(): void {
  for (const level of levels) {
    const original = console[level].bind(console);
    console[level] = (...args: Array<unknown>) => {
      record(level, args);
      original(...args);
    };
  }
}

function failure(message: string): Outcome {
  return { ok: false, error: { code: "failed", message } };
}

async function askHost(op: unknown): Promise<Outcome> {
  if (typeof __nativeInspect !== "function")
    return {
      ok: false,
      error: {
        code: "unsupported",
        message:
          "This host doesn't answer devtools operations. Run a debug build.",
      },
    };
  const id = state.nextNativeID++;
  return new Promise((resolve) => {
    answers.set(id, resolve);
    __nativeInspect(id, JSON.stringify(op));
  });
}

async function runClock(op: Extract<Op, { op: "clock" }>): Promise<Outcome> {
  const before = clockStatus().mode;
  let fired: number | undefined;
  try {
    switch (op.action) {
      case "pause": {
        pauseClock();
        break;
      }
      case "resume": {
        resumeClock();
        break;
      }
      case "step": {
        fired = await stepClock(op.ms ?? 1000 / 60);
        break;
      }
      case "set": {
        setClock(op.time ?? clockStatus().now);
        break;
      }
      default: {
        break;
      }
    }
  } catch (error) {
    return failure(error instanceof Error ? error.message : String(error));
  }
  const status = clockStatus();
  if (status.mode !== before) {
    const host = await askHost({
      op: "animations",
      enabled: status.mode === "real",
    });
    if (!host.ok && host.error.code !== "unsupported") return host;
  }
  return { ok: true, result: { ...status, ...(fired != null && { fired }) } };
}

async function answer(op: Op): Promise<Outcome> {
  if ((nativeOps as ReadonlyArray<string>).includes(op.op)) return askHost(op);
  switch (op.op) {
    case "clock": {
      return runClock(op);
    }
    case "logs": {
      const since = op.since ?? 0;
      const entries = logs.filter(
        (entry) =>
          entry.seq > since && (op.level == null || entry.level === op.level),
      );
      return { ok: true, result: { next: state.nextLogSeq, entries } };
    }
    case "perf": {
      return {
        ok: true,
        result:
          typeof __nativeStats === "function"
            ? __nativeStats()
            : { nodes: 0, maxFrameGapMs: 0, applyMs: 0 },
      };
    }
    default: {
      return {
        ok: false,
        error: { code: "invalid", message: `${op.op} isn't an operation.` },
      };
    }
  }
}

function field(value: unknown, name: string): unknown {
  return typeof value === "object" && value != null
    ? (Reflect.get(value, name) as unknown)
    : undefined;
}

export function installDevtools(endpoint?: string): void {
  if (endpoint != null) state.replyURL = `${endpoint}${devtoolsReplyPath}`;
  captureConsole();
  Object.assign(globalThis, {
    __svelteInspectReply: (id: number, json: string): void => {
      const resolve = answers.get(id);
      if (resolve == null) return;
      answers.delete(id);
      resolve(JSON.parse(json) as Outcome);
    },
    __svelteDevtoolsAsk: (id: number, json: string): void => {
      void answer(JSON.parse(json) as Op).then((outcome) => {
        __nativeDevtoolsReply(id, JSON.stringify(outcome));
      });
    },
  });
}

export async function handleDevtoolsEvent(data: unknown): Promise<void> {
  const id = field(data, "id");
  const token = field(data, "token");
  const op = field(data, "op");
  if (typeof id !== "number" || typeof token !== "string" || op == null) return;
  const outcome = await answer(op as Op);
  try {
    await fetch(state.replyURL, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ id, token, ...outcome }),
    });
  } catch {}
}
