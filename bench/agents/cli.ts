import { execFileSync, spawnSync } from "node:child_process";
import path from "node:path";
import process from "node:process";
import { parseArgs } from "node:util";
import { claudeAgent, fakeAgent } from "./agents.ts";
import { frameworks, pendingFrameworks } from "./frameworks.ts";
import { report, runAll } from "./run.ts";
import { benchRoot, loadTasks } from "./tasks.ts";

const { values } = parseArgs({
  options: {
    agent: { type: "string", default: "fake" },
    model: { type: "string" },
    tasks: { type: "string" },
    frameworks: { type: "string" },
    repeats: { type: "string", default: "1" },
    "max-rounds": { type: "string", default: "3" },
    "max-turns": { type: "string", default: "80" },
    "max-budget-usd": { type: "string", default: "5" },
    "timeout-minutes": { type: "string", default: "30" },
    device: { type: "string", default: "iPhone 17 Pro" },
    out: { type: "string" },
  },
});

function list(value: string | undefined, all: Array<string>): Array<string> {
  if (value == null) return all;
  const names = value.split(",").map((name) => name.trim());
  for (const name of names)
    if (!all.includes(name))
      throw new Error(`Unknown name ${name}; choose from ${all.join(", ")}.`);
  return names;
}

function positive(
  name:
    | "repeats"
    | "max-rounds"
    | "max-turns"
    | "max-budget-usd"
    | "timeout-minutes",
): number {
  const value = Number(values[name]);
  if (Number.isNaN(value) || value <= 0)
    throw new Error(`--${name} must be a positive number.`);
  return value;
}

const allTasks = loadTasks();
const taskNames = list(
  values.tasks,
  allTasks.map((task) => task.name),
);
const frameworkNames = list(values.frameworks, [
  ...frameworks.map((framework) => framework.name),
  ...pendingFrameworks.map((framework) => framework.name),
]);
const tasks = allTasks.filter((task) => taskNames.includes(task.name));
const ready = frameworks.filter((framework) =>
  frameworkNames.includes(framework.name),
);
const skipped = pendingFrameworks
  .filter((framework) => frameworkNames.includes(framework.name))
  .map((framework) => ({
    framework: framework.name,
    reason: framework.reason,
  }));
const repeats = positive("repeats");
const maxRounds = positive("max-rounds");

let agent = fakeAgent;
if (values.agent === "claude") {
  if (values.model == null)
    throw new Error("Pass --model with --agent claude, such as --model opus.");
  const maxBudgetUsd = positive("max-budget-usd");
  agent = claudeAgent({
    model: values.model,
    maxTurns: positive("max-turns"),
    maxBudgetUsd,
    timeoutMinutes: positive("timeout-minutes"),
  });
  const rounds = tasks.length * ready.length * repeats * maxRounds;
  process.stdout.write(
    `Calling the Claude API with ${values.model}: up to ${rounds} agent rounds at up to $${maxBudgetUsd} each, $${(rounds * maxBudgetUsd).toFixed(2)} at most.\n`,
  );
} else if (values.agent !== "fake") {
  throw new Error("--agent must be fake or claude.");
}

const out = path.resolve(
  values.out ??
    path.join(
      benchRoot,
      "../build/agents",
      new Date().toISOString().replaceAll(/[:.]/g, "-"),
    ),
);

function xcrun(...args: Array<string>): string {
  return execFileSync("xcrun", ["simctl", ...args], {
    encoding: "utf8",
  }).trim();
}

const given = process.env.BENCH_SIMULATOR;
const simulator =
  given ?? xcrun("create", `sn-agents-${process.pid}`, values.device);
try {
  if (given == null) xcrun("bootstatus", simulator, "-b");
  const results = await runAll({
    out,
    agent,
    tasks,
    frameworks: ready,
    skipped,
    repeats,
    maxRounds,
    simulator,
    log: (line) => process.stdout.write(`${line}\n`),
  });
  process.stdout.write(`\n${report(results)}\nResults are in ${out}\n`);
} finally {
  if (given == null) {
    spawnSync("xcrun", ["simctl", "shutdown", simulator]);
    spawnSync("xcrun", ["simctl", "delete", simulator]);
  }
}
