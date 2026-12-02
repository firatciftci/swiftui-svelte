import { execFileSync } from "node:child_process";
import { readdirSync } from "node:fs";
import process from "node:process";

const CORE: Readonly<Record<string, number>> = {
  "BridgeReader.swift": 95,
  "Node.swift": 95,
  "NodeStore.swift": 95,
  "Runtime.swift": 95,
};

type Lines = { count: number; covered: number; percent: number };
type Report = {
  data: Array<{
    files: Array<{ filename: string; summary: { lines: Lines } }>;
    totals: { lines: Lines };
  }>;
};

const binaries = readdirSync(".build/debug")
  .filter((name) => name.endsWith("Tests.xctest"))
  .map(
    (name) =>
      `.build/debug/${name}/Contents/MacOS/${name.slice(0, -".xctest".length)}`,
  );
if (binaries.length === 0) throw new Error("There are no Swift test bundles.");

const output = execFileSync(
  "xcrun",
  [
    "llvm-cov",
    "export",
    "-summary-only",
    ...binaries.flatMap((binary) => ["-object", binary]),
    "-instr-profile",
    ".build/debug/codecov/default.profdata",
    String.raw`-ignore-filename-regex=(Tests|\.build)/`,
  ],
  { encoding: "utf8", maxBuffer: 1 << 28 },
);
const [report] = (JSON.parse(output) as Report).data;
if (report == null) throw new Error("llvm-cov exported no coverage data.");

const failures: Array<string> = [];
function check(name: string, lines: Lines, threshold: number): void {
  const percent = lines.percent.toFixed(2);
  console.warn(
    `${name}: ${percent}% of ${lines.count} lines (at least ${threshold}%)`,
  );
  if (lines.percent < threshold)
    failures.push(`${name} has ${percent}% line coverage, below ${threshold}%`);
}

for (const [name, threshold] of Object.entries(CORE)) {
  const file = report.files.find((entry) =>
    entry.filename.endsWith(`/SvelteNative/${name}`),
  );
  if (file == null) failures.push(`${name} has no coverage data`);
  else check(name, file.summary.lines, threshold);
}
check("Every Swift module", report.totals.lines, 70);

if (failures.length > 0) {
  for (const failure of failures) console.warn(`::error::${failure}`);
  process.exitCode = 1;
}
