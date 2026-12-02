import { execFileSync } from "node:child_process";
import {
  cpSync,
  existsSync,
  mkdtempSync,
  readdirSync,
  readFileSync,
  rmSync,
} from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import process from "node:process";

type Config = {
  commit: string;
  tests: Array<string>;
  support: Array<string>;
  skip: Array<{ files: Array<string> }>;
};

const root = path.resolve(import.meta.dirname, "..");
const target = path.join(root, "test/web/wpt");
const config = JSON.parse(
  readFileSync(path.join(root, "test/web/wpt.json"), "utf8"),
) as Config;
const checkout = mkdtempSync(path.join(tmpdir(), "wpt-"));

function git(...args: Array<string>): void {
  execFileSync("git", ["-C", checkout, ...args], { stdio: "inherit" });
}

function testsIn(directory: string): Array<string> {
  const found: Array<string> = [];
  const entries = readdirSync(path.join(checkout, directory), {
    withFileTypes: true,
  });
  for (const entry of entries) {
    const relative = path.posix.join(directory, entry.name);
    if (entry.isDirectory()) found.push(...testsIn(relative));
    else if (
      entry.name.endsWith(".any.js") &&
      !entry.name.includes("idlharness")
    )
      found.push(relative);
  }
  return found;
}

function resolve(file: string, reference: string): string {
  return reference.startsWith("/")
    ? reference.slice(1)
    : path.posix.normalize(
        path.posix.join(path.posix.dirname(file), reference),
      );
}

function dependencies(file: string): Array<string> {
  const source = readFileSync(path.join(checkout, file), "utf8");
  const scripts = Array.from(
    source.matchAll(/^\/\/ META: script=(\S+)/gm),
    ([, reference = ""]) => resolve(file, reference),
  );
  const missing = scripts.filter(
    (script) => !existsSync(path.join(checkout, script)),
  );
  if (missing.length > 0)
    throw new Error(
      `${file} needs ${missing.join(", ")}; add it to "support".`,
    );
  const data = Array.from(
    source.matchAll(/["'`]([\w./-]+\.(?:json|txt))["'`]/g),
    ([, reference = ""]) => resolve(file, reference),
  ).filter((resource) => existsSync(path.join(checkout, resource)));
  return [...scripts, ...data];
}

try {
  git("init", "--quiet");
  git(
    "remote",
    "add",
    "origin",
    "https://github.com/web-platform-tests/wpt.git",
  );
  git(
    "sparse-checkout",
    "set",
    "--no-cone",
    "/LICENSE.md",
    "/resources/testharness.js",
    ...[...config.tests, ...config.support].map(
      (directory) => `/${directory}/`,
    ),
  );
  git(
    "fetch",
    "--quiet",
    "--depth=1",
    "--filter=blob:none",
    "origin",
    config.commit,
  );
  git("checkout", "--quiet", "FETCH_HEAD");
  const skipped = config.skip
    .flatMap((group) => group.files)
    .filter((entry) => !entry.includes("?"));
  const isSkipped = (test: string): boolean =>
    skipped.some((entry) =>
      entry.endsWith("/") ? test.startsWith(entry) : test === entry,
    );
  const files = new Set(["LICENSE.md", "resources/testharness.js"]);
  const tests = config.tests.flatMap((directory) => testsIn(directory));
  for (const test of tests) {
    if (isSkipped(test)) continue;
    files.add(test);
    for (const dependency of dependencies(test)) files.add(dependency);
  }
  rmSync(target, { recursive: true, force: true });
  for (const file of files)
    cpSync(path.join(checkout, file), path.join(target, file));
  process.stdout.write(
    `Vendored ${String(files.size)} files from WPT ${config.commit}.\n`,
  );
} finally {
  rmSync(checkout, { recursive: true, force: true });
}
