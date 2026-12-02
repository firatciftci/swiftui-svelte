import type { ErrorCode, LogEntry, Op, ReplyEnvelope } from "./protocol.ts";
import {
  clockStatus,
  installClock,
  pauseClock,
  resumeClock,
  setClock,
  stepClock,
} from "./clock.ts";
import { devtoolsReplyPath, nativeOps, parseOp } from "./protocol.ts";

type Frame = NonNullable<LogEntry["stack"]>[number];

const logLimit = 1000;
const logs: Array<LogEntry> = [];
const state = { nextLogSeq: 1, replyURL: "" };
const levels = ["debug", "info", "log", "warn", "error"] as const;
const locationPattern = /:(\d+):(\d+)\)?$/;

function failure(id: number, code: ErrorCode, message: string): ReplyEnvelope {
  return { id, ok: false, error: { code, message } };
}

function success(id: number, result: unknown): ReplyEnvelope {
  return { id, ok: true, result };
}

function post(reply: ReplyEnvelope): void {
  if (state.replyURL === "") return;
  void fetch(state.replyURL, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify(reply),
  }).catch(() => {});
}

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

function localReply(op: Op): unknown {
  switch (op.op) {
    case "clock": {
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
          stepClock(op.ms ?? 1000 / 60);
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
      return clockStatus();
    }
    case "logs": {
      const since = op.since ?? 0;
      const entries = logs.filter(
        (entry) =>
          entry.seq > since && (op.level == null || entry.level === op.level),
      );
      return { next: state.nextLogSeq, entries };
    }
    case "perf": {
      return typeof __nativeStats === "function"
        ? __nativeStats()
        : { nodes: 0, maxFrameGapMs: 0, applyMs: 0 };
    }
    default: {
      return undefined;
    }
  }
}

function isLocal(op: Op): boolean {
  return !(nativeOps as ReadonlyArray<string>).includes(op.op);
}

export function installDevtools(endpoint: string): void {
  state.replyURL = `${endpoint}${devtoolsReplyPath}`;
  installClock();
  captureConsole();
  Object.assign(globalThis, {
    __svelteInspectReply: (id: number, json: string): void => {
      const outcome = JSON.parse(json) as Omit<ReplyEnvelope, "id">;
      post({ ...outcome, id } as ReplyEnvelope);
    },
  });
}

export function handleDevtoolsEvent(data: unknown): void {
  const id =
    typeof data === "object" && data != null && "id" in data ? data.id : null;
  if (typeof id !== "number") return;
  const request =
    typeof data === "object" && data != null && "op" in data ? data.op : null;
  const op = parseOp(request);
  if (op == null) {
    post(
      failure(
        id,
        "invalid",
        "The operation doesn't match the devtools protocol.",
      ),
    );
    return;
  }
  if (isLocal(op)) {
    post(success(id, localReply(op)));
    return;
  }
  if (typeof __nativeInspect !== "function") {
    post(
      failure(
        id,
        "unsupported",
        `This host doesn't answer ${op.op}. Run a debug build.`,
      ),
    );
    return;
  }
  __nativeInspect(id, JSON.stringify(op));
}
