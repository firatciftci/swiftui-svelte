import { execFileSync } from "node:child_process";
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import process from "node:process";
import {
  LAYOUT_CRATE,
  LAYOUT_FRAMEWORK,
  LAYOUT_MANIFEST,
  layoutManifest,
} from "./layout-hash.ts";

process.env.ZERO_AR_DATE = "1";

type Slice = {
  targets: Array<string>;
  isNightly: boolean;
  environment: Record<string, string>;
};

const IOS = { IPHONEOS_DEPLOYMENT_TARGET: "18.0" };
const VISION = { XROS_DEPLOYMENT_TARGET: "2.0" };

const slices: Array<Slice> = [
  { targets: ["aarch64-apple-ios"], isNightly: false, environment: IOS },
  {
    targets: ["aarch64-apple-ios-sim", "x86_64-apple-ios"],
    isNightly: false,
    environment: IOS,
  },
  {
    targets: ["aarch64-apple-darwin", "x86_64-apple-darwin"],
    isNightly: false,
    environment: { MACOSX_DEPLOYMENT_TARGET: "15.0" },
  },
  {
    targets: ["aarch64-apple-ios-macabi", "x86_64-apple-ios-macabi"],
    isNightly: false,
    environment: IOS,
  },
  { targets: ["aarch64-apple-visionos"], isNightly: true, environment: VISION },
  {
    targets: ["aarch64-apple-visionos-sim"],
    isNightly: true,
    environment: VISION,
  },
];

function run(
  command: string,
  args: Array<string>,
  environment: Record<string, string> = {},
): string {
  return execFileSync(command, args, {
    cwd: LAYOUT_CRATE,
    encoding: "utf8",
    env: { ...process.env, ...environment },
    stdio: ["ignore", "pipe", "inherit"],
  });
}

function build(target: string, slice: Slice, scratch: string): string {
  const args = slice.isNightly
    ? [
        "+nightly",
        "build",
        "--release",
        "-Zbuild-std=core,alloc",
        "--target",
        target,
      ]
    : ["build", "--release", "--target", target];
  run("cargo", args, slice.environment);
  const archive = path.join(
    LAYOUT_CRATE,
    "target",
    target,
    "release",
    "libsveltenative_layout.a",
  );
  const member = run("ar", ["-t", archive])
    .split("\n")
    .find((name) => name.startsWith("sveltenative_layout-"));
  if (member == null) throw new Error(`${target} has no layout object`);
  const directory = path.join(scratch, target);
  mkdirSync(directory, { recursive: true });
  execFileSync("ar", ["-x", archive, member], { cwd: directory });
  const library = path.join(directory, "libsveltenative_layout.a");
  execFileSync("libtool", [
    "-static",
    "-o",
    library,
    path.join(directory, member),
  ]);
  return library;
}

const scratch = mkdtempSync(path.join(tmpdir(), "sveltenative-layout-"));
try {
  const libraries: Array<string> = [];
  for (const [index, slice] of slices.entries()) {
    const built = slice.targets.map((target) => build(target, slice, scratch));
    const library = path.join(
      scratch,
      `slice-${String(index)}`,
      "libsveltenative_layout.a",
    );
    mkdirSync(path.dirname(library), { recursive: true });
    execFileSync("lipo", ["-create", ...built, "-output", library]);
    libraries.push(library);
  }
  rmSync(LAYOUT_FRAMEWORK, { recursive: true, force: true });
  execFileSync("xcodebuild", [
    "-create-xcframework",
    ...libraries.flatMap((library) => [
      "-library",
      library,
      "-headers",
      path.join(LAYOUT_CRATE, "include"),
    ]),
    "-output",
    LAYOUT_FRAMEWORK,
  ]);
  writeFileSync(LAYOUT_MANIFEST, layoutManifest());
  process.stdout.write(`Built ${LAYOUT_FRAMEWORK}\n`);
} finally {
  rmSync(scratch, { recursive: true, force: true });
}
