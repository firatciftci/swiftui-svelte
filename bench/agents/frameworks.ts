import { spawnSync } from "node:child_process";
import { cpSync, existsSync, writeFileSync } from "node:fs";
import path from "node:path";
import process from "node:process";
import type { Grade, Task } from "./tasks.ts";
import { asCount, asRecord, benchRoot } from "./tasks.ts";

const root = path.resolve(benchRoot, "..");

type GradeContext = { attempt: string; round: number; simulator: string };

export type Framework = {
  name: string;
  label: string;
  check: string;
  instructions: string;
  scaffold: (task: Task, workspace: string, attempt: string) => void;
  reference: (task: Task) => string;
  grade: (task: Task, workspace: string, context: GradeContext) => Grade;
};

export const pendingFrameworks: Array<{
  name: string;
  label: string;
  reason: string;
}> = [
  {
    name: "swiftui",
    label: "SwiftUI",
    reason: "needs a starting Xcode project and a grader that builds it",
  },
  {
    name: "compose",
    label: "Compose",
    reason: "needs the Android acceptance tests in bench/android/tests",
  },
  {
    name: "expo",
    label: "Expo",
    reason: "needs a starting Expo project and a grader that builds it for iOS",
  },
  {
    name: "exact",
    label: "Exact",
    reason: "needs a starting project and a grader that builds it",
  },
];

function tail(text: string, lines = 40): string {
  return text.trimEnd().split("\n").slice(-lines).join("\n");
}

function failed(log: string): Grade {
  return { isPassed: false, passed: 0, total: 0, failures: [], log: tail(log) };
}

export function readTestSummary(summary: unknown): Grade {
  const fields = asRecord(summary);
  const passed = asCount(fields.passedTests);
  const total = asCount(fields.totalTestCount);
  const failures: Grade["failures"] = [];
  const reported = Array.isArray(fields.testFailures)
    ? (fields.testFailures as Array<unknown>)
    : [];
  for (const failure of reported) {
    const entry = asRecord(failure);
    failures.push({
      test: String(entry.testIdentifierString ?? entry.testName ?? ""),
      message: String(entry.failureText ?? ""),
    });
  }
  return {
    isPassed: fields.result === "Passed" && total > 0 && passed === total,
    passed,
    total,
    failures,
    log: "",
  };
}

export function runCheck(workspace: string, command: string): Grade | null {
  const result = spawnSync("/bin/sh", ["-c", command], {
    cwd: workspace,
    encoding: "utf8",
  });
  return result.status === 0 ? null : failed(result.stdout + result.stderr);
}

function iosGrade(task: Task, workspace: string, context: GradeContext): Grade {
  const bundle = path.join(context.attempt, `round-${context.round}.xcresult`);
  const run = spawnSync(
    "/bin/sh",
    [path.join(benchRoot, "scripts/ios-test.sh"), task.name],
    {
      cwd: root,
      encoding: "utf8",
      maxBuffer: 256 * 1024 * 1024,
      env: {
        ...process.env,
        BENCH_SIMULATOR: context.simulator,
        BENCH_APP_DIR: workspace,
        BENCH_RESULT: bundle,
      },
    },
  );
  if (!existsSync(bundle)) return failed(run.stdout + run.stderr);
  const summary = spawnSync(
    "xcrun",
    ["xcresulttool", "get", "test-results", "summary", "--path", bundle],
    { encoding: "utf8" },
  );
  if (summary.status !== 0) return failed(summary.stderr);
  return { ...readTestSummary(JSON.parse(summary.stdout)), log: "" };
}

const check = "sh check.sh";

const svelteNativeInstructions = `Build it with Svelte Native in this folder. \`main.ts\` mounts \`App.svelte\`, and the iOS host app that runs it is already set up: write the app in \`App.svelte\`, add more \`.svelte\` or \`.ts\` files next to it if you like, and leave \`main.ts\` as it is. The Svelte Native docs are in \`docs/\`, starting with \`docs/README.md\`.

Run \`${check}\` to compile the app. It prints the compiler's errors and has to pass before you finish, and it's the only command you can run.

The host app:

- clears \`localStorage\` when it launches with \`-benchReset\`, so keep anything that the spec says survives a relaunch in \`localStorage\`
- bundles the spec's media fixtures as \`media/photo-01.png\` through \`media/photo-12.png\`, so use those paths as image sources
- registers the map components from \`@sveltenative/swiftui-maps\``;

export const svelteNative: Framework = {
  name: "svelte-native",
  label: "Svelte Native",
  check,
  instructions: svelteNativeInstructions,
  scaffold: (_task, workspace, attempt) => {
    cpSync(path.join(root, "docs"), path.join(workspace, "docs"), {
      recursive: true,
    });
    writeFileSync(
      path.join(workspace, "main.ts"),
      'import { mountApp } from "@sveltenative/swiftui";\nimport App from "./App.svelte";\n\nmountApp(App);\n',
    );
    writeFileSync(path.join(workspace, "App.svelte"), "<p>Hello</p>\n");
    writeFileSync(
      path.join(workspace, "check.sh"),
      [
        "#!/bin/sh",
        `cd ${JSON.stringify(root)} || exit 1`,
        `BENCH_APP_DIR=${JSON.stringify(workspace)} BENCH_OUT_FILE=${JSON.stringify(path.join(attempt, "check/app.js"))} exec node node_modules/vite/bin/vite.js build --config bench/vite.config.ts --logLevel warn`,
        "",
      ].join("\n"),
    );
  },
  reference: (task) => path.join(benchRoot, "apps", task.name),
  grade: (task, workspace, context) =>
    runCheck(workspace, check) ?? iosGrade(task, workspace, context),
};

export const frameworks: Array<Framework> = [svelteNative];
