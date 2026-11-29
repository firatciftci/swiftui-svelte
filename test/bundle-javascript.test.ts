import { spawnSync } from "node:child_process";
import {
  chmodSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { afterEach, beforeEach, describe, expect, it } from "vitest";

const script = path.resolve("template/ios/bundle-javascript.sh");
const hidden =
  '(version 1)(allow default)(deny file-read* (subpath "/opt/homebrew") (subpath "/usr/local"))';

let work = "";
let home = "";
let app = "";
let log = "";

function tool(folder: string, name: string): void {
  mkdirSync(folder, { recursive: true });
  const file = path.join(folder, name);
  writeFileSync(file, `#!/bin/sh\necho "${name} $*" >> "$LOG"\n`);
  chmodSync(file, 0o755);
}

function node(folder: string, ...runners: Array<string>): void {
  tool(folder, "node");
  for (const runner of ["npm", ...runners]) tool(folder, runner);
}

function run(
  configuration = "Release",
  environment: Record<string, string> = {},
): { status: number | null; stderr: string; calls: Array<string> } {
  const result = spawnSync("sandbox-exec", ["-p", hidden, "/bin/sh", script], {
    encoding: "utf8",
    env: {
      PATH: "/usr/bin:/bin",
      HOME: home,
      SHELL: "/usr/bin/false",
      LOG: log,
      SRCROOT: path.join(app, "ios"),
      TARGET_NAME: "HelloApp",
      CONFIGURATION: configuration,
      ...environment,
    },
  });
  let calls: Array<string> = [];
  try {
    calls = readFileSync(log, "utf8").trim().split("\n");
  } catch {}
  return { status: result.status, stderr: result.stderr, calls };
}

beforeEach(() => {
  work = mkdtempSync(path.join(tmpdir(), "bundle-javascript-"));
  home = path.join(work, "home");
  app = path.join(work, "app");
  log = path.join(work, "calls.log");
  mkdirSync(path.join(app, "ios", "HelloApp", "JavaScript"), {
    recursive: true,
  });
  mkdirSync(home);
});

afterEach(() => {
  rmSync(work, { recursive: true, force: true });
});

describe.runIf(process.platform === "darwin")("bundle-javascript.sh", () => {
  it("builds with Node installed only under vite-plus", () => {
    node(path.join(home, ".vite-plus", "bin"));
    expect(run()).toMatchObject({ status: 0, calls: ["npm run build"] });
  });

  it("finds Node under Volta, fnm, and the login shell's PATH", () => {
    node(path.join(home, ".volta", "bin"));
    expect(run().calls).toEqual(["npm run build"]);
    rmSync(path.join(home, ".volta"), { recursive: true });
    node(
      path.join(home, ".local", "share", "fnm", "aliases", "default", "bin"),
    );
    expect(run().calls).toEqual(["npm run build", "npm run build"]);
    rmSync(path.join(home, ".local"), { recursive: true });
    const login = path.join(work, "login");
    node(login);
    const shell = path.join(work, "shell");
    writeFileSync(shell, `#!/bin/sh\nprintf '%s' "${login}:/usr/bin:/bin"\n`);
    chmodSync(shell, 0o755);
    expect(run("Release", { SHELL: shell }).status).toBe(0);
  });

  it("loads Node through nvm", () => {
    const versions = path.join(
      home,
      ".nvm",
      "versions",
      "node",
      "v24.0.0",
      "bin",
    );
    node(versions);
    writeFileSync(
      path.join(home, ".nvm", "nvm.sh"),
      `nvm() { PATH="${versions}:$PATH"; }\n`,
    );
    expect(run()).toMatchObject({ status: 0, calls: ["npm run build"] });
  });

  it("uses the package manager that matches the lockfile", () => {
    node(path.join(home, ".vite-plus", "bin"), "pnpm", "yarn", "bun");
    const lockfiles: Array<[string, string]> = [
      ["pnpm-lock.yaml", "pnpm"],
      ["yarn.lock", "yarn"],
      ["bun.lock", "bun"],
    ];
    for (const [lockfile, runner] of lockfiles) {
      const file = path.join(app, lockfile);
      writeFileSync(file, "");
      expect(run().calls.at(-1)).toBe(`${runner} run build`);
      rmSync(file);
    }
    writeFileSync(path.join(work, "pnpm-lock.yaml"), "");
    expect(run().calls.at(-1)).toBe("pnpm run build");
  });

  it("skips a Debug build that already has a bundle, but not a Release build", () => {
    node(path.join(home, ".vite-plus", "bin"));
    writeFileSync(
      path.join(app, "ios", "HelloApp", "JavaScript", "app.js"),
      "",
    );
    expect(run("Debug")).toMatchObject({ status: 0, calls: [] });
    expect(run("Release").calls).toEqual(["npm run build"]);
  });

  it("fails with a message that names the fix when there's no Node", () => {
    const { status, stderr } = run();
    expect(status).toBe(1);
    expect(stderr).toMatch(
      /^error: Couldn't find Node\.js.*Install Node\.js 22/,
    );
  });

  it("fails with a message when the lockfile's package manager is missing", () => {
    node(path.join(home, ".vite-plus", "bin"));
    writeFileSync(path.join(app, "pnpm-lock.yaml"), "");
    const { status, stderr } = run();
    expect(status).toBe(1);
    expect(stderr).toMatch(/^error: The app's lockfile calls for pnpm/);
  });
});
