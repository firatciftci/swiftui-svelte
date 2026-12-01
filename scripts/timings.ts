import { execFileSync } from "node:child_process";
import {
  existsSync,
  mkdirSync,
  readdirSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from "node:fs";
import path from "node:path";
import process from "node:process";

type Entry = { date: string; commit: string; values: Record<string, number> };

const directory = path.resolve(import.meta.dirname, "../timings");
const historyFile = path.join(directory, "history.json");
const recent = 10;
const kept = 100;

mkdirSync(directory, { recursive: true });
for (const file of readdirSync(directory))
  if (file !== "history.json" && file.endsWith(".json"))
    rmSync(path.join(directory, file));

const env = { ...process.env, SVELTENATIVE_TIMINGS: directory };
execFileSync(
  "pnpm",
  ["exec", "vitest", "run", "--config", "vitest.timings.config.ts"],
  { stdio: "inherit", env },
);
execFileSync("xcrun", ["swift", "test", "--filter", "TimingTests"], {
  stdio: "inherit",
  env: { ...env, JSC_useJIT: "0" },
});

const values: Record<string, number> = {};
const files = readdirSync(directory).toSorted((a, b) =>
  a.localeCompare(b, "en"),
);
for (const file of files) {
  if (file === "history.json" || !file.endsWith(".json")) continue;
  const timings = JSON.parse(
    readFileSync(path.join(directory, file), "utf8"),
  ) as Record<string, number>;
  Object.assign(values, timings);
}

const history = existsSync(historyFile)
  ? (JSON.parse(readFileSync(historyFile, "utf8")) as Array<Entry>)
  : [];

function median(numbers: Array<number>): number | undefined {
  const sorted = numbers.toSorted((a, b) => a - b);
  return sorted[Math.floor(sorted.length / 2)];
}

const lines = [
  `| Timing | Now (ms) | Median of the last ${recent} runs (ms) | Change |`,
  "| --- | ---: | ---: | ---: |",
];
const slower: Array<string> = [];
const latest = history.slice(-recent);
const names = Object.entries(values).toSorted(([a], [b]) =>
  a.localeCompare(b, "en"),
);
for (const [name, now] of names) {
  const previous: Array<number> = [];
  for (const entry of latest) {
    const value = entry.values[name];
    if (value != null) previous.push(value);
  }
  const typical = median(previous);
  const change =
    typical == null || typical === 0
      ? ""
      : `${Math.round((now / typical - 1) * 100)}%`;
  lines.push(
    `| ${name} | ${now.toFixed(2)} | ${typical?.toFixed(2) ?? ""} | ${change} |`,
  );
  if (
    typical != null &&
    previous.length >= 3 &&
    now > typical * 1.5 &&
    now - typical > 1
  )
    slower.push(`${name} took ${now.toFixed(2)} ms, ${change} over its median`);
}

const commit =
  process.env.GITHUB_SHA ??
  execFileSync("git", ["rev-parse", "HEAD"], { encoding: "utf8" }).trim();
history.push({ date: new Date().toISOString(), commit, values });
writeFileSync(
  historyFile,
  `${JSON.stringify(history.slice(-kept), null, 2)}\n`,
);
const summary = `${lines.join("\n")}\n`;
writeFileSync(path.join(directory, "summary.md"), summary);
process.stdout.write(summary);
for (const line of slower) console.warn(`::warning::${line}`);
