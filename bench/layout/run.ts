import { execFileSync } from "node:child_process";
import {
  existsSync,
  mkdirSync,
  readdirSync,
  readFileSync,
  statSync,
  writeFileSync,
} from "node:fs";
import path from "node:path";
import process from "node:process";

type Node = {
  id: number;
  tag: string;
  text?: string;
  attributes: { boxstyle?: Array<number> };
  children: Array<Node>;
};
type Fixture = {
  name: string;
  width: number;
  height?: number;
  isRightToLeft?: boolean;
  isLowered?: boolean;
  root: Node;
  frames: Record<string, Array<number>>;
};
type Result = {
  engine: string;
  fixture?: string;
  mismatches?: number;
  rows?: number;
  nodes?: number;
  cold?: number;
  warm?: number;
  single?: number;
  full?: number;
};

const YOGA_TAG = "v3.2.1";
const root = path.resolve(import.meta.dirname, "../..");
const cache = path.join(root, "node_modules/.cache/sveltenative-layout-bench");
const yoga = path.join(cache, `yoga-${YOGA_TAG}`);
const framework = path.join(root, "Frameworks/SvelteNativeLayout.xcframework");
const source = path.join(import.meta.dirname, "bench.cpp");
mkdirSync(cache, { recursive: true });

if (!existsSync(yoga))
  execFileSync(
    "git",
    [
      "clone",
      "--quiet",
      "--depth",
      "1",
      "--branch",
      YOGA_TAG,
      "https://github.com/facebook/yoga.git",
      yoga,
    ],
    { stdio: "inherit" },
  );

const fixtures = (
  JSON.parse(
    readFileSync(
      path.join(
        root,
        "Tests/SvelteNativeTests/Fixtures/layout-differential.json",
      ),
      "utf8",
    ),
  ) as { fixtures: Array<Fixture> }
).fixtures.filter((fixture) => fixture.isLowered !== true);
const lines: Array<string> = [];
for (const fixture of fixtures) {
  lines.push(
    `fixture ${String(fixture.width)} ${String(fixture.height ?? -1)} ${fixture.isRightToLeft === true ? "1" : "0"} ${fixture.name}`,
  );
  const visit = (node: Node, parent: number): void => {
    const style = node.attributes.boxstyle ?? [];
    lines.push(
      `node ${String(node.id)} ${String(parent)} ${node.tag === "txt" ? "1" : "0"} ${String(style.length)} ${style.join(" ")} ${node.text ?? ""}`.trimEnd(),
    );
    for (const child of node.children) visit(child, node.id);
  };
  visit(fixture.root, 0);
  const frames = Object.entries(fixture.frames);
  for (const [id, frame] of frames)
    lines.push(`expect ${id} ${frame.join(" ")}`);
}
const input = path.join(cache, "fixtures.txt");
writeFileSync(input, `${lines.join("\n")}\n`);

function yogaSources(): Array<string> {
  const files: Array<string> = [];
  const walk = (dir: string): void => {
    const entries = readdirSync(dir, { withFileTypes: true });
    for (const entry of entries) {
      const file = path.join(dir, entry.name);
      if (entry.isDirectory()) walk(file);
      else if (entry.name.endsWith(".cpp")) files.push(file);
    }
  };
  walk(path.join(yoga, "yoga"));
  return files;
}

function build(
  output: string,
  engines: Array<"taffy" | "yoga">,
  slice: string,
  flags: Array<string>,
): string {
  const args = ["-std=c++20", ...flags, "-o", output, source];
  if (engines.includes("yoga"))
    args.push("-DWITH_YOGA", "-I", yoga, ...yogaSources());
  if (engines.includes("taffy"))
    args.push(
      "-DWITH_TAFFY",
      "-I",
      path.join(framework, slice, "Headers"),
      path.join(framework, slice, "libsveltenative_layout.a"),
    );
  execFileSync("xcrun", ["clang++", ...args], { stdio: "inherit" });
  return output;
}

const bench = build(
  path.join(cache, "bench"),
  ["taffy", "yoga"],
  "macos-arm64_x86_64",
  ["-O2"],
);
const results = execFileSync(bench, [input], { encoding: "utf8" })
  .trim()
  .split("\n")
  .map((line) => JSON.parse(line) as Result);

const sdk = execFileSync("xcrun", ["--sdk", "iphoneos", "--show-sdk-path"], {
  encoding: "utf8",
}).trim();
const ios = [
  "-target",
  "arm64-apple-ios17.0",
  "-isysroot",
  sdk,
  "-Os",
  "-ffunction-sections",
  "-fdata-sections",
  "-Wl,-dead_strip",
  "-Wl,-x",
];
const sizeOf = (engines: Array<"taffy" | "yoga">): number =>
  statSync(
    build(
      path.join(cache, `size-${engines.join("-") || "none"}`),
      engines,
      "ios-arm64",
      ios,
    ),
  ).size;
const baseline = sizeOf([]);

const summary: Record<string, unknown> = {};
for (const engine of ["taffy", "yoga"] as const) {
  const rows = results.filter(
    (result) => result.engine === engine && result.fixture != null,
  );
  summary[engine] = {
    fixtures: rows.length,
    passing: rows.filter((row) => row.mismatches === 0).length,
    failing: rows
      .filter((row) => row.mismatches !== 0)
      .map((row) => row.fixture),
    performance: results.find(
      (result) => result.engine === engine && result.rows != null,
    ),
    bytes: sizeOf([engine]) - baseline,
  };
}
process.stdout.write(`${JSON.stringify(summary, null, 2)}\n`);
