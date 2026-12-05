import type { Op } from "./schema.ts";

export type { Op } from "./schema.ts";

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
  "prefer",
] as const;

export const errorCodes = [
  "no_app",
  "unauthorized",
  "timeout",
  "not_found",
  "ambiguous",
  "disabled",
  "inert",
  "covered",
  "offscreen",
  "unsupported",
  "invalid",
  "failed",
] as const;

export type SourceLocation = { file: string; line: number; column: number };

export type LogEntry = {
  seq: number;
  time: number;
  level: string;
  message: string;
  stack?: Array<SourceLocation & { function?: string }>;
};

export type ErrorCode = (typeof errorCodes)[number];

export type DevtoolsError = { code: ErrorCode; message: string };

export type Outcome =
  | { ok: true; result: unknown }
  | { ok: false; error: DevtoolsError };

export type ReplyEnvelope = Outcome & { id: number };

export type DevtoolsCall = { id: number; token: string; op: Op };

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

export function isJSONRequest(contentType = ""): boolean {
  return (
    contentType.split(";", 1)[0]?.trim().toLowerCase() === "application/json"
  );
}

export function timeoutFor(op: Op): number {
  return op.op === "screenshot" ? 20_000 : 15_000;
}
