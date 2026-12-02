import { execFileSync } from "node:child_process";
import path from "node:path";
import process from "node:process";

const root = path.join(import.meta.dirname, "..");
const [udidArgument, roundsArgument] = process.argv.slice(2);
if (udidArgument == null) {
  throw new Error(
    "Usage: node scripts/renderer-bench.ts <simulator-udid> [rounds]",
  );
}
const udid: string = udidArgument;
const rounds = Number(roundsArgument ?? 5);
const arms = ["swiftui", "hybrid"] as const;
const bundle = "com.example.SvelteHost";
const app = path.join(
  root,
  "build/renderer/Build/Products/Release-iphonesimulator/SvelteHost.app",
);

type Arm = (typeof arms)[number];
type Line = {
  arm: Arm;
  name: string;
  pass: string;
  values: Map<string, number>;
};

function run(command: string, args: Array<string>) {
  execFileSync(command, args, { cwd: root, stdio: "inherit" });
}

function build() {
  run(process.execPath, ["--run", "bench"]);
  run(process.execPath, ["--run", "ios:project"]);
  run("xcodebuild", [
    "-quiet",
    "-project",
    "example/ios/SvelteHost.xcodeproj",
    "-scheme",
    "SvelteHost",
    "-configuration",
    "Release",
    "-destination",
    `id=${udid}`,
    "-derivedDataPath",
    "build/renderer",
    "CODE_SIGNING_ALLOWED=NO",
    "build",
  ]);
  run("xcrun", ["simctl", "install", udid, app]);
}

function parseLine(arm: Arm, name: string, rest: string): Line {
  const values = new Map<string, number>();
  let pass = "warm";
  const pairs = rest.trim().split(" ");
  for (const pair of pairs) {
    const [key, raw] = pair.split("=", 2);
    if (key == null || raw == null) continue;
    if (key === "pass") pass = raw;
    else values.set(key, Number(raw));
  }
  return { arm, name, pass, values };
}

function parse(arm: Arm, text: string): Array<Line> {
  const lines: Array<Line> = [];
  for (const line of text.split("\n")) {
    const start = line.indexOf("BENCH ");
    if (start === -1) continue;
    const [name = "", ...rest] = line
      .slice(start + 6)
      .split(" ")
      .filter((part) => part !== "");
    lines.push(parseLine(arm, name, rest.join(" ")));
  }
  return lines;
}

function pad(value: number) {
  return String(value).padStart(2, "0");
}

function localTime(date: Date) {
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())} ${pad(date.getHours())}:${pad(date.getMinutes())}:${pad(date.getSeconds())}`;
}

function benchLog(since: Date) {
  return execFileSync(
    "xcrun",
    [
      "simctl",
      "spawn",
      udid,
      "log",
      "show",
      "--style",
      "compact",
      "--start",
      localTime(since),
      "--predicate",
      'eventMessage CONTAINS "BENCH"',
    ],
    { encoding: "utf8", maxBuffer: 1 << 24 },
  );
}

function terminate() {
  try {
    execFileSync("xcrun", ["simctl", "terminate", udid, bundle], {
      stdio: "ignore",
    });
  } catch {}
}

async function launch(arm: Arm, isCounting: boolean): Promise<Array<Line>> {
  terminate();
  const since = new Date(Date.now() - 1000);
  execFileSync(
    "xcrun",
    [
      "simctl",
      "launch",
      udid,
      bundle,
      ...(isCounting ? ["-CountAllocations"] : []),
    ],
    {
      env: {
        ...process.env,
        SIMCTL_CHILD_JSC_useJIT: "0",
        SIMCTL_CHILD_SVELTE_NATIVE_RENDERER: arm,
      },
      stdio: "ignore",
    },
  );
  const deadline = Date.now() + 300_000;
  let text = "";
  while (Date.now() < deadline && !text.includes("BENCH done")) {
    await new Promise((resolve) => setTimeout(resolve, 5000));
    text = benchLog(since);
  }
  terminate();
  return parse(arm, text);
}

function median(values: Array<number>) {
  const sorted = values.toSorted((a, b) => a - b);
  const middle = Math.floor(sorted.length / 2);
  if (sorted.length % 2 === 1) return sorted[middle] ?? NaN;
  return ((sorted[middle - 1] ?? NaN) + (sorted[middle] ?? NaN)) / 2;
}

function cell(lines: Array<Line>, arm: Arm, name: string, key: string) {
  const values: Array<number> = [];
  for (const line of lines) {
    const value = line.values.get(key);
    const isMatch =
      line.arm === arm && line.name === name && line.pass === "warm";
    if (isMatch && value != null) values.push(value);
  }
  if (values.length === 0) return "";
  const low = Math.min(...values).toFixed(1);
  const high = Math.max(...values).toFixed(1);
  return `${median(values).toFixed(1)} (${low}–${high})`;
}

function table(lines: Array<Line>, keys: Array<string>, title: string) {
  const names = [...new Set(lines.map((line) => line.name))];
  const header = ["Scenario"];
  for (const key of keys) for (const arm of arms) header.push(`${key} ${arm}`);
  const rows = [header, header.map(() => "---")];
  for (const name of names) {
    const cells = keys.flatMap((key) =>
      arms.map((arm) => cell(lines, arm, name, key)),
    );
    if (cells.some((value) => value !== "")) rows.push([name, ...cells]);
  }
  process.stdout.write(`\n### ${title}\n\n`);
  for (const row of rows) process.stdout.write(`| ${row.join(" | ")} |\n`);
}

build();
const counted: Array<Line> = [];
const allocated: Array<Line> = [];
for (let round = 0; round < rounds; round++) {
  const order = round % 2 === 0 ? arms : arms.toReversed();
  for (const arm of order) {
    process.stderr.write(`round ${round + 1} of ${rounds}: ${arm}\n`);
    counted.push(...(await launch(arm, false)));
  }
}
for (let round = 0; round < Math.max(1, Math.ceil(rounds / 2)); round++) {
  const order = round % 2 === 0 ? arms : arms.toReversed();
  for (const arm of order) {
    process.stderr.write(`allocation round ${round + 1}: ${arm}\n`);
    allocated.push(...(await launch(arm, true)));
  }
}
table(counted, ["minstr", "frame"], "Millions of instructions, warm pass");
table(counted, ["hitchMs", "frames"], "Scrolling, warm pass");
table(allocated, ["allocs"], "Allocations, warm pass");
