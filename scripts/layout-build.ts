import { execFileSync } from "node:child_process";
import { mkdirSync, mkdtempSync, readFileSync, rmSync } from "node:fs";
import { homedir, tmpdir } from "node:os";
import path from "node:path";
import process from "node:process";
import { LAYOUT_CRATE } from "./layout-hash.ts";

process.env.ZERO_AR_DATE = "1";

const NIGHTLY_TOOLCHAIN = "nightly-2026-12-02";

const STABLE_TOOLCHAIN = (() => {
  const match = /^channel = "([^"]+)"$/m.exec(
    readFileSync(path.join(LAYOUT_CRATE, "rust-toolchain.toml"), "utf8"),
  );
  if (match?.[1] == null)
    throw new Error("crates/layout/rust-toolchain.toml has no channel");
  return match[1];
})();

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

function rustcVersion(args: Array<string>): string {
  try {
    return run("rustc", [...args, "--version"]).trim();
  } catch {
    return "not installed";
  }
}

function requireToolchains(): void {
  const stable = rustcVersion([]);
  if (!stable.startsWith(`rustc ${STABLE_TOOLCHAIN} `))
    throw new Error(
      `The layout engine builds with rustc ${STABLE_TOOLCHAIN}, but \`rustc --version\` in crates/layout reports "${stable}". Install it with \`rustup toolchain install ${STABLE_TOOLCHAIN}\` and unset RUSTUP_TOOLCHAIN.`,
    );
  const nightly = rustcVersion([`+${NIGHTLY_TOOLCHAIN}`]);
  if (!nightly.includes("-nightly "))
    throw new Error(
      `The layout engine builds the visionOS slices with ${NIGHTLY_TOOLCHAIN}, but \`rustc +${NIGHTLY_TOOLCHAIN} --version\` reports "${nightly}". Install it with \`rustup toolchain install ${NIGHTLY_TOOLCHAIN} --component rust-src\`.`,
    );
}

function remappedPaths(targetDirectory: string): string {
  const cargoHome = process.env.CARGO_HOME ?? path.join(homedir(), ".cargo");
  const rustupHome = process.env.RUSTUP_HOME ?? path.join(homedir(), ".rustup");
  return [
    `--remap-path-prefix=${LAYOUT_CRATE}=/layout`,
    `--remap-path-prefix=${targetDirectory}=/target`,
    `--remap-path-prefix=${cargoHome}=/cargo`,
    `--remap-path-prefix=${rustupHome}=/rustup`,
    `--remap-path-prefix=${homedir()}=/home`,
    "-Ccodegen-units=1",
  ].join("\u{1F}");
}

function build(
  target: string,
  slice: Slice,
  scratch: string,
  targetDirectory: string,
): string {
  const args = slice.isNightly
    ? [
        `+${NIGHTLY_TOOLCHAIN}`,
        "build",
        "--locked",
        "--release",
        "-Zbuild-std=core,alloc",
        "--target",
        target,
      ]
    : ["build", "--locked", "--release", "--target", target];
  const environment = {
    ...slice.environment,
    CARGO_TARGET_DIR: targetDirectory,
    CARGO_ENCODED_RUSTFLAGS: remappedPaths(targetDirectory),
  };
  run("cargo", args, environment);
  const archive = path.join(
    targetDirectory,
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

export function buildLayoutFramework(output: string): void {
  requireToolchains();
  const scratch = mkdtempSync(path.join(tmpdir(), "sveltenative-layout-"));
  try {
    const targetDirectory = path.join(scratch, "target");
    const libraries: Array<string> = [];
    for (const [index, slice] of slices.entries()) {
      const built = slice.targets.map((target) =>
        build(target, slice, scratch, targetDirectory),
      );
      const library = path.join(
        scratch,
        `slice-${String(index)}`,
        "libsveltenative_layout.a",
      );
      mkdirSync(path.dirname(library), { recursive: true });
      execFileSync("lipo", ["-create", ...built, "-output", library]);
      libraries.push(library);
    }
    rmSync(output, { recursive: true, force: true });
    execFileSync("xcodebuild", [
      "-create-xcframework",
      ...libraries.flatMap((library) => [
        "-library",
        library,
        "-headers",
        path.join(LAYOUT_CRATE, "include"),
      ]),
      "-output",
      output,
    ]);
  } finally {
    rmSync(scratch, { recursive: true, force: true });
  }
}
