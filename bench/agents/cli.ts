import { execFileSync, spawnSync } from "node:child_process";
import path from "node:path";
import process from "node:process";
import { parseArgs } from "node:util";
import { claudeAgent, fakeAgent } from "./agents.ts";
import { frameworks, pendingFrameworks } from "./frameworks.ts";
import { report, runAll } from "./run.ts";
import { benchRoot, chooseTasks, loadTasks, pilotTask } from "./tasks.ts";

const { values } = parseArgs({
  options: {
    agent: { type: "string", default: "fake" },
    model: { type: "string" },
    tasks: { type: "string" },
    frameworks: { type: "string" },
    repeats: { type: "string", default: "1" },
    "max-rounds": { type: "string", default: "3" },
    "max-turns": { type: "string", default: "80" },
    "timeout-minutes": { type: "string", default: "30" },
    device: { type: "string", default: "iPhone 17 Pro" },
    out: { type: "string" },
  },
});

if (values.agent !== "fake" && values.agent !== "claude")
  throw new Error("--agent must be fake or claude.");
const isReal = values.agent === "claude";

function positive(
  name: "repeats" | "max-rounds" | "max-turns" | "timeout-minutes",
): number {
  const value = Number(values[name]);
  if (!Number.isSafeInteger(value) || value <= 0)
    throw new Error(`--${name} must be a positive whole number.`);
  return value;
}

const allFrameworks = [...frameworks, ...pendingFrameworks].map(
  (framework) => framework.name,
);
const frameworkNames =
  values.frameworks?.split(",").map((name) => name.trim()) ?? allFrameworks;
for (const name of frameworkNames)
  if (!allFrameworks.includes(name))
    throw new Error(
      `Unknown framework ${name}; choose from ${allFrameworks.join(", ")}.`,
    );
const allTasks = loadTasks();
const tasks = chooseTasks(values.tasks, isReal, allTasks);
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
if (isReal) {
  if (values.model == null)
    throw new Error("Pass --model with --agent claude, such as --model opus.");
  const maxTurns = positive("max-turns");
  const timeoutMinutes = positive("timeout-minutes");
  agent = claudeAgent(
    { model: values.model, maxTurns, timeoutMinutes },
    process.env,
  );
  const rounds = tasks.length * ready.length * repeats * maxRounds;
  const scope =
    values.tasks == null
      ? `a pilot on the ${pilotTask} task (pass --tasks all for all ${allTasks.length})`
      : `${tasks.length} of ${allTasks.length} tasks`;
  process.stdout.write(
    `Running Claude Code on your Claude subscription with ${values.model}, ${scope}: up to ${rounds} agent rounds of up to ${maxTurns} turns and ${timeoutMinutes} minutes each, ${rounds * maxTurns} turns at most.\n`,
  );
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
