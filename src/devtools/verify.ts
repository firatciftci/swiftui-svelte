import { isDeepStrictEqual } from "node:util";
import type { ErrorCode, Op, ReplyEnvelope } from "./protocol.ts";
import type { Session } from "./session.ts";

export type Assertion = {
  path: string;
  exists?: boolean;
  equals?: unknown;
  includes?: string;
};

export type Step = {
  name?: string;
  op: Op;
  expect?: Array<Assertion>;
  expectError?: ErrorCode;
};

export type StepReport = {
  index: number;
  name: string;
  op: Op["op"];
  status: "pass" | "fail";
  failures: Array<string>;
  elapsedMs: number;
};

export type VerifyReport = {
  pass: boolean;
  passed: number;
  failed: number;
  steps: Array<StepReport>;
  screenshots: Array<{ step: number; data: string }>;
};

function lookup(value: unknown, dotted: string): unknown {
  let current = value;
  for (const key of dotted.split(".")) {
    if (Array.isArray(current)) {
      current = current[Number(key)];
    } else if (
      typeof current === "object" &&
      current != null &&
      Reflect.has(current, key)
    ) {
      current = Reflect.get(current, key);
    } else {
      return undefined;
    }
  }
  return current;
}

function describe(value: unknown): string {
  const json = JSON.stringify(value);
  return typeof json === "string" ? json : "undefined";
}

function check(result: unknown, assertion: Assertion): string | null {
  const actual = lookup(result, assertion.path);
  if (assertion.exists != null && (actual !== undefined) !== assertion.exists)
    return `${assertion.path} ${assertion.exists ? "is missing" : "is present"}.`;
  if ("equals" in assertion && !isDeepStrictEqual(actual, assertion.equals))
    return `${assertion.path} is ${describe(actual)}, not ${describe(assertion.equals)}.`;
  if (assertion.includes != null) {
    const isFound =
      typeof actual === "string" && actual.includes(assertion.includes);
    if (!isFound)
      return `${assertion.path} is ${describe(actual)}, which doesn't include ${describe(assertion.includes)}.`;
  }
  return null;
}

function failuresOf(step: Step, reply: ReplyEnvelope): Array<string> {
  if (step.expectError != null) {
    if (reply.ok)
      return [`The step succeeded, but ${step.expectError} was expected.`];
    return reply.error.code === step.expectError
      ? []
      : [
          `The error was ${reply.error.code}, not ${step.expectError}: ${reply.error.message}`,
        ];
  }
  if (!reply.ok) return [`${reply.error.code}: ${reply.error.message}`];
  const checks = (step.expect ?? []).map((assertion) =>
    check(reply.result, assertion),
  );
  return checks.filter((failure) => failure != null);
}

export async function verify(
  session: Session,
  steps: Array<Step>,
  { stopOnFailure = true }: { stopOnFailure?: boolean } = {},
): Promise<VerifyReport> {
  const reports: Array<StepReport> = [];
  const screenshots: Array<{ step: number; data: string }> = [];
  for (const [index, step] of steps.entries()) {
    const started = performance.now();
    const reply = await session.run(step.op);
    const failures = failuresOf(step, reply);
    const report: StepReport = {
      index,
      name: step.name ?? `${step.op.op} ${index + 1}`,
      op: step.op.op,
      status: failures.length === 0 ? "pass" : "fail",
      failures,
      elapsedMs: Math.round(performance.now() - started),
    };
    reports.push(report);
    if (report.status === "pass") continue;
    const shot = await session.run({ op: "screenshot" });
    if (
      shot.ok &&
      typeof shot.result === "object" &&
      shot.result != null &&
      "data" in shot.result &&
      typeof shot.result.data === "string"
    )
      screenshots.push({ step: index, data: shot.result.data });
    if (stopOnFailure) break;
  }
  const failed = reports.filter((report) => report.status === "fail").length;
  return {
    pass: failed === 0 && reports.length === steps.length,
    passed: reports.length - failed,
    failed,
    steps: reports,
    screenshots,
  };
}
