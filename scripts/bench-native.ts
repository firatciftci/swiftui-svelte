import { execFileSync, spawn } from "node:child_process";
import { appendFileSync, readFileSync } from "node:fs";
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
const summary = process.env.GITHUB_STEP_SUMMARY;
const bundle = "com.example.SvelteHost";
const kinds = { BENCH: "svelte", NATIVE: "swiftui", KIT: "uikit" } as const;
const environment = { ...process.env, SIMCTL_CHILD_JSC_useJIT: "0" };

type Kind = (typeof kinds)[keyof typeof kinds];
type Sample = {
  round: number;
  kind: Kind;
  key: string;
  minstr: number;
  ops: number | null;
};
type Budget = { budget: number; tolerance: number };
type Budgets = {
  machine: string;
  instructions: Record<string, Budget>;
  ops: Record<string, number>;
};

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value != null && !Array.isArray(value);
}

function isBudget(value: unknown): value is Budget {
  return (
    isRecord(value) &&
    typeof value.budget === "number" &&
    typeof value.tolerance === "number"
  );
}

function readBudgets(): Budgets {
  const parsed: unknown = JSON.parse(readFileSync(budgetFile, "utf8"));
  if (
    !isRecord(parsed) ||
    typeof parsed.machine !== "string" ||
    !isRecord(parsed.instructions) ||
    Object.values(parsed.instructions).some((entry) => !isBudget(entry)) ||
    !isRecord(parsed.ops) ||
    Object.values(parsed.ops).some((entry) => typeof entry !== "number")
  )
    throw new TypeError(
      `${budgetFile} needs a machine, instruction budgets with a tolerance each, and operation budgets.`,
    );
  return {
    machine: parsed.machine,
    instructions: parsed.instructions as Record<string, Budget>,
    ops: parsed.ops as Record<string, number>,
  };
}

function machine(udid: string): string {
  const list = JSON.parse(
    execFileSync("xcrun", ["simctl", "list", "--json"], { encoding: "utf8" }),
  ) as {
    devices: Record<
      string,
      Array<{ udid: string; deviceTypeIdentifier?: string }>
    >;
    runtimes: Array<{ identifier: string; name: string; buildversion: string }>;
  };
  const cpu = execFileSync("sysctl", ["-n", "machdep.cpu.brand_string"], {
    encoding: "utf8",
  }).trim();
  for (const [runtime, devices] of Object.entries(list.devices)) {
    const device = devices.find((candidate) => candidate.udid === udid);
    if (device == null) continue;
    const type = (device.deviceTypeIdentifier ?? "").replace(
      "com.apple.CoreSimulator.SimDeviceType.",
      "",
    );
    const found = list.runtimes.find(
      (candidate) => candidate.identifier === runtime,
    );
    return `${type} ${found?.name ?? runtime} (${found?.buildversion ?? "unknown"}) on ${cpu}`;
  }
  throw new Error(`There's no simulator ${udid}.`);
}

async function simctl(args: Array<string>): Promise<void> {
  const child = spawn("xcrun", ["simctl", ...args], {
    stdio: "inherit",
    env: environment,
  });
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
    env: environment,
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

function parse(lines: Array<string>, round: number): Array<Sample> {
  const samples: Array<Sample> = [];
  for (const line of lines) {
    const match =
      /\b(BENCH|NATIVE|KIT) +(\S+) +pass=([a-z]+) .*?\bminstr=([\d.]+)/.exec(
        line,
      );
    if (match == null) continue;
    const [, marker, scenario, pass, minstr] = match;
    if (marker == null || scenario == null || pass == null || minstr == null)
      continue;
    const ops = /\bops=(\d+)/.exec(line)?.[1];
    samples.push({
      round,
      kind: kinds[marker as keyof typeof kinds],
      key: scenario === "idle" ? "idle" : `${scenario} ${pass}`,
      minstr: Number(minstr),
      ops: ops == null ? null : Number(ops),
    });
  }
  return samples;
}

function median(values: Array<number>): number {
  const sorted = values.toSorted((a, b) => a - b);
  const middle = Math.floor(sorted.length / 2);
  return sorted.length % 2 === 1
    ? (sorted[middle] ?? NaN)
    : ((sorted[middle - 1] ?? NaN) + (sorted[middle] ?? NaN)) / 2;
}

function spread(values: Array<number>): number {
  return (Math.max(...values) - Math.min(...values)) / median(values);
}

const budgets = readBudgets();
const current = machine(simulator);
await simctl(["install", simulator, app]);
const samples: Array<Sample> = [];

const measure = async (round: number): Promise<void> => {
  process.stdout.write(`Round ${round}\n`);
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
  samples.push(...parse(svelte, round));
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
    samples.push(...parse(native, round));
  }
};

function isOverBudget(): boolean {
  if (budgets.machine !== current) return false;
  const counts = new Map<string, Array<number>>();
  for (const sample of samples)
    if (sample.kind === "svelte" && sample.minstr > 0)
      counts.set(sample.key, [
        ...(counts.get(sample.key) ?? []),
        sample.minstr,
      ]);
  return [...counts].some(([key, values]) => {
    const budget = budgets.instructions[key];
    return (
      budget != null && median(values) > budget.budget * (1 + budget.tolerance)
    );
  });
}

const confirmationRounds = 2;
for (let round = 1; round <= rounds; round++) {
  await measure(round);
  if (samples.every((sample) => sample.minstr === 0)) break;
}
if (isOverBudget())
  for (let round = rounds + 1; round <= rounds + confirmationRounds; round++)
    await measure(round);
try {
  await simctl(["terminate", simulator, bundle]);
} catch {}

const failures: Array<string> = [];
const notes: Array<string> = [];
const hasCounters = samples.some((sample) => sample.minstr > 0);
const isSameMachine = budgets.machine === current;
if (!hasCounters)
  notes.push(
    `${current} doesn't expose instruction counters, as in a virtual machine, so only the bridge operation budgets were checked.`,
  );
else if (!isSameMachine)
  notes.push(
    `The instruction budgets were measured on ${budgets.machine}, so they weren't checked on ${current}. Instruction counts change with the simulator runtime and the CPU.`,
  );

const counted = new Map<string, Record<Kind, Array<number>>>();
const ops = new Map<string, Array<number>>();
for (const sample of samples) {
  if (hasCounters && sample.minstr === 0)
    failures.push(
      `${sample.key} (${sample.kind}, round ${sample.round}) counted no instructions.`,
    );
  const row = counted.get(sample.key) ?? { svelte: [], swiftui: [], uikit: [] };
  row[sample.kind].push(sample.minstr);
  counted.set(sample.key, row);
  if (sample.kind === "svelte" && sample.ops != null)
    ops.set(sample.key, [...(ops.get(sample.key) ?? []), sample.ops]);
}
if (ops.size === 0) throw new Error("The benchmark printed no scenarios.");

const measuredOps: Record<string, number> = {};
for (const [key, values] of ops) {
  const highest = Math.max(...values);
  measuredOps[key] = highest;
  if (Math.min(...values) !== highest)
    failures.push(
      `${key} sent ${values.join(", ")} bridge operations in its rounds, which should match.`,
    );
}
for (const key of Object.keys(budgets.ops))
  if (!Object.hasOwn(measuredOps, key))
    failures.push(`${key} has an operation budget but didn't run.`);
for (const [key, count] of Object.entries(measuredOps)) {
  const budget = budgets.ops[key];
  if (budget == null) failures.push(`${key} has no operation budget.`);
  else if (count > budget)
    failures.push(
      `${key} sent ${count} bridge operations, over its budget of ${budget}.`,
    );
  else if (count < budget)
    notes.push(
      `${key} sent ${count} bridge operations, under its budget of ${budget}, so lower the budget.`,
    );
}

const minimumTolerance = 0.1;
const measuredInstructions: Record<string, Budget> = {};
const lines = [
  "| Scenario | Svelte Native (M instr.) | Spread | Budget | SwiftUI | UIKit | Svelte / SwiftUI | Bridge ops |",
  "| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: |",
];
const ratio = (svelte: number, swiftui: number): string => {
  if (!hasCounters) return "n/a";
  return Number.isNaN(swiftui) ? "" : (svelte / swiftui).toFixed(2);
};
const format = (value: number): string => {
  if (!hasCounters) return "n/a";
  return Number.isNaN(value) ? "" : value.toFixed(1);
};
for (const [key, row] of counted) {
  const svelte = median(row.svelte);
  const swiftui = median(row.swiftui);
  const variation = spread(row.svelte);
  const budget = budgets.instructions[key];
  let mark = "";
  if (hasCounters) {
    measuredInstructions[key] = {
      budget: Math.round(svelte * 10) / 10,
      tolerance: Math.max(minimumTolerance, Math.ceil(variation * 2 * 20) / 20),
    };
    if (isSameMachine && budget == null)
      failures.push(`${key} has no instruction budget.`);
    if (
      isSameMachine &&
      budget != null &&
      svelte > budget.budget * (1 + budget.tolerance)
    ) {
      mark = " ❌";
      failures.push(
        `${key}: ${svelte.toFixed(1)}M instructions, more than ${Math.round(budget.tolerance * 100)}% over its budget of ${budget.budget}M.`,
      );
    }
  }
  const limit =
    budget == null
      ? "none"
      : `${budget.budget} + ${Math.round(budget.tolerance * 100)}%`;
  lines.push(
    `| ${key}${mark} | ${format(svelte)} | ${hasCounters && row.svelte.length > 1 ? `${(variation * 100).toFixed(1)}%` : ""} | ${limit} | ${format(swiftui)} | ${format(median(row.uikit))} | ${ratio(svelte, swiftui)} | ${measuredOps[key] ?? ""} |`,
  );
}
if (hasCounters && isSameMachine)
  for (const key of Object.keys(budgets.instructions))
    if (!Object.hasOwn(measuredInstructions, key))
      failures.push(`${key} has an instruction budget but didn't run.`);

const measured: Budgets = {
  machine: hasCounters ? current : budgets.machine,
  instructions: hasCounters ? measuredInstructions : budgets.instructions,
  ops: measuredOps,
};
const ran = Math.max(...samples.map((sample) => sample.round));
const report = `Each count is the median over ${ran} rounds of the instructions that the app ran, with JavaScriptCore's JIT off as on a device, from a scenario's change until 600 ms later. Before each scenario, the app runs a full garbage collection, so no collection lands inside a scenario's count, and the collections rows add up those collections for each pass. The spread is the range over the median, and each new budget's tolerance is twice the spread, at least ${minimumTolerance * 100}%.\n\n${lines.join("\n")}\n\n${notes.map((note) => `- ${note}`).join("\n")}\n\nThese counts as \`scripts/bench-budgets.json\`:\n\n\`\`\`json\n${JSON.stringify(measured, null, 2)}\n\`\`\`\n`;
process.stdout.write(report);
if (summary != null)
  appendFileSync(summary, `## Counted benchmark\n\n${report}`);
if (failures.length > 0) {
  process.stderr.write(`${failures.join("\n")}\n`);
  process.exitCode = 1;
}
