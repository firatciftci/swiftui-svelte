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
] as const;

export const errorCodes = [
  "no_app",
  "timeout",
  "not_found",
  "ambiguous",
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

export type ReplyEnvelope =
  | { id: number; ok: true; result: unknown }
  | { id: number; ok: false; error: DevtoolsError };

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
