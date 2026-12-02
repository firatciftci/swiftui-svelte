import { spawn } from "node:child_process";
import { appendFileSync, existsSync, readFileSync } from "node:fs";
import path from "node:path";
import process from "node:process";

const root = path.resolve(import.meta.dirname, "..");
const budgetFile = path.join(root, "scripts/bench-budgets.json");
const { SIMULATOR_UDID: simulator, BENCH_APP: app } = process.env;
if (simulator == null || app == null)
  throw new Error(
    "Set SIMULATOR_UDID to a booted simulator and BENCH_APP to a Release build of the example app.",
  );
const rounds = Number(process.env.BENCH_ROUNDS ?? 3);
const tolerance = Number(process.env.BENCH_TOLERANCE ?? 0.05);
const summary = process.env.GITHUB_STEP_SUMMARY;
const bundle = "com.example.SvelteHost";
const kinds = { BENCH: "svelte", NATIVE: "swiftui", KIT: "uikit" } as const;

type Kind = (typeof kinds)[keyof typeof kinds];
type Sample = { scenario: string; pass: string; kind: Kind; minstr: number };

async function simctl(args: Array<string>): Promise<void> {
  const child = spawn("xcrun", ["simctl", ...args], { stdio: "inherit" });
  const code = await new Promise<number | null>((resolve) => {
    child.on("exit", resolve);
  });
  if (code !== 0)
    throw new Error(`simctl ${args.join(" ")} exited with ${code}`);
}

async function collect(
  args: Array<string>,
  until: string,
  start?: () => Promise<void>,
): Promise<Array<string>> {
  const child = spawn("xcrun", ["simctl", ...args], {
    stdio: ["ignore", "pipe", "inherit"],
  });
  const lines: Array<string> = [];
  const finished = new Promise<void>((resolve, reject) => {
    const timer = setTimeout(() => {
      reject(new Error(`Timed out waiting for "${until}".`));
    }, 300_000);
    let buffered = "";
    child.stdout.setEncoding("utf8");
    child.stdout.on("data", (chunk: string) => {
      buffered += chunk;
      const parts = buffered.split("\n");
      buffered = parts.pop() ?? "";
      lines.push(...parts);
      if (parts.every((line) => !line.includes(until))) return;
      clearTimeout(timer);
      resolve();
    });
  });
  try {
    if (start != null) {
      await new Promise((resolve) => setTimeout(resolve, 2000));
      await start();
    }
    await finished;
  } finally {
    child.kill();
  }
  return lines;
}

function parse(lines: Array<string>): Array<Sample> {
  const samples: Array<Sample> = [];
  for (const line of lines) {
    const match =
      /\b(BENCH|NATIVE|KIT) +(\S+) +pass=([a-z]+) [^\n]*?\bminstr=([\d.]+)/.exec(
        line,
      );
    if (match == null) continue;
    const [, marker, scenario, pass, minstr] = match;
    if (marker == null || scenario == null || pass == null || minstr == null)
      continue;
    samples.push({
      scenario,
      pass,
      kind: kinds[marker as keyof typeof kinds],
      minstr: Number(minstr),
    });
  }
  return samples;
}

function median(values: Array<number>): number {
  const sorted = values.toSorted((a, b) => a - b);
  const middle = Math.floor(sorted.length / 2);
  return sorted.length % 2 === 1
    ? (sorted[middle] ?? 0)
    : ((sorted[middle - 1] ?? 0) + (sorted[middle] ?? 0)) / 2;
}

await simctl(["install", simulator, app]);
const samples: Array<Sample> = [];
for (let round = 1; round <= rounds; round++) {
  process.stdout.write(`Round ${round} of ${rounds}\n`);
  const svelte = await collect(
    [
      "spawn",
      simulator,
      "log",
      "stream",
      "--style",
      "compact",
      "--predicate",
      'subsystem == "dev.sveltenative"',
    ],
    "BENCH done",
    async () =>
      simctl(["launch", "--terminate-running-process", simulator, bundle]),
  );
  samples.push(...parse(svelte));
  for (const [flag, marker] of [
    ["-NativeBench", "NATIVE done"],
    ["-NativeKitBench", "KIT done"],
  ] as const) {
    const native = await collect(
      [
        "launch",
        "--console-pty",
        "--terminate-running-process",
        simulator,
        bundle,
        flag,
      ],
      marker,
    );
    samples.push(...parse(native));
  }
}
try {
  await simctl(["terminate", simulator, bundle]);
} catch {}

const measured = new Map<string, Record<Kind, number>>();
const scenarios = new Set(samples.map((sample) => sample.scenario));
for (const scenario of scenarios) {
  for (const pass of ["cold", "warm"]) {
    const row: Record<Kind, number> = { svelte: NaN, swiftui: NaN, uikit: NaN };
    for (const kind of Object.values(kinds)) {
      const values = samples
        .filter(
          (sample) =>
            sample.scenario === scenario &&
            sample.pass === pass &&
            sample.kind === kind,
        )
        .map((sample) => sample.minstr);
      if (values.length > 0) row[kind] = median(values);
    }
    if (!Number.isNaN(row.svelte)) measured.set(`${scenario} ${pass}`, row);
  }
}
if (measured.size === 0)
  throw new Error("The benchmark printed no instruction counts.");
if (samples.every((sample) => sample.minstr === 0))
  throw new Error(
    "Every instruction count is zero, so this machine doesn't expose instruction counters.",
  );

const budgets = (
  existsSync(budgetFile) ? JSON.parse(readFileSync(budgetFile, "utf8")) : {}
) as Record<string, number>;
const failures: Array<string> = [];
const lines = [
  "| Scenario | Svelte Native (M instr.) | Budget | SwiftUI | UIKit | Svelte / SwiftUI |",
  "| --- | ---: | ---: | ---: | ---: | ---: |",
];
const counts: Record<string, number> = {};
for (const [key, row] of measured) {
  const budget = budgets[key];
  const isOver = budget != null && row.svelte > budget * (1 + tolerance);
  if (isOver)
    failures.push(
      `${key}: ${row.svelte.toFixed(1)}M instructions, more than ${tolerance * 100}% over the budget of ${budget}M`,
    );
  counts[key] = Math.round(row.svelte);
  lines.push(
    `| ${key}${isOver ? " ❌" : ""} | ${row.svelte.toFixed(1)} | ${budget ?? "none"} | ${row.swiftui.toFixed(1)} | ${row.uikit.toFixed(1)} | ${(row.svelte / row.swiftui).toFixed(2)} |`,
  );
}
const report = `${lines.join("\n")}\n\nThese counts as \`scripts/bench-budgets.json\`:\n\n\`\`\`json\n${JSON.stringify(counts, null, 2)}\n\`\`\`\n`;
process.stdout.write(report);
if (summary != null)
  appendFileSync(
    summary,
    `## Counted benchmark (median of ${rounds} rounds)\n\n${report}`,
  );
if (failures.length > 0) {
  process.stderr.write(`${failures.join("\n")}\n`);
  process.exitCode = 1;
}
