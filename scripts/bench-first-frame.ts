import { execFile } from "node:child_process";
import { readFileSync } from "node:fs";
import path from "node:path";
import process from "node:process";
import { promisify } from "node:util";

const run = promisify(execFile);
const root = path.resolve(import.meta.dirname, "..");
const { SIMULATOR_UDID: simulator, BENCH_APP: app } = process.env;
if (simulator == null || app == null)
  throw new Error(
    "Set SIMULATOR_UDID to a booted simulator and BENCH_APP to a Release build of the example app.",
  );
const rounds = Number(process.env.BENCH_ROUNDS ?? 12);
const { maxRatio } = JSON.parse(
  readFileSync(path.join(root, "scripts/first-frame-budget.json"), "utf8"),
) as { maxRatio: number };
const bundle = "com.example.SvelteHost";

const launch = async (flags: Array<string>): Promise<number> => {
  const { stdout } = await run("xcrun", [
    "simctl",
    "launch",
    "--console-pty",
    "--terminate-running-process",
    simulator,
    bundle,
    "-FirstFrameMetrics",
    "-ExitAtFirstFrame",
    ...flags,
  ]);
  const match = /FIRSTFRAME instructions=(\d+)/.exec(stdout);
  if (match?.[1] == null)
    throw new Error(`The app printed no first-frame count:\n${stdout}`);
  return Number(match[1]);
};

function median(values: Array<number>): number {
  const sorted = values.toSorted((a, b) => a - b);
  const middle = Math.floor(sorted.length / 2);
  return sorted.length % 2 === 1
    ? (sorted[middle] ?? 0)
    : ((sorted[middle - 1] ?? 0) + (sorted[middle] ?? 0)) / 2;
}

await run("xcrun", ["simctl", "install", simulator, app]);
const snapshot: Array<number> = [];
const twin: Array<number> = [];
const ratios: Array<number> = [];
for (let round = 1; round <= rounds; round++) {
  const svelte = await launch([]);
  const swiftui = await launch(["-SwiftUITwin"]);
  snapshot.push(svelte);
  twin.push(swiftui);
  ratios.push(svelte / swiftui);
  process.stdout.write(
    `Round ${round} of ${rounds}: ${(svelte / 1e9).toFixed(2)}e9 against ${(swiftui / 1e9).toFixed(2)}e9\n`,
  );
}
if (snapshot.every((count) => count === 0))
  throw new Error(
    "Every instruction count is zero, so this machine doesn't expose instruction counters.",
  );
const ratio = median(ratios);
process.stdout.write(
  `Snapshot ${(median(snapshot) / 1e9).toFixed(2)}e9, SwiftUI ${(median(twin) / 1e9).toFixed(2)}e9, median ratio ${ratio.toFixed(3)}, budget ${maxRatio}\n`,
);
if (ratio > maxRatio) {
  process.stderr.write(
    `The first frame costs ${ratio.toFixed(3)} times the SwiftUI version's, more than the budget of ${maxRatio}.\n`,
  );
  process.exitCode = 1;
}
