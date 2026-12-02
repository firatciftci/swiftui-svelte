import { Buffer } from "node:buffer";
import { execFileSync } from "node:child_process";
import {
  existsSync,
  mkdirSync,
  readFileSync,
  renameSync,
  rmSync,
  writeFileSync,
} from "node:fs";
import path from "node:path";

const root = path.resolve(import.meta.dirname, "../..");

export const version = (
  JSON.parse(
    readFileSync(path.join(root, "node_modules/svelte/package.json"), "utf8"),
  ) as { version: string }
).version;

export const cache = path.join(
  root,
  "node_modules/.cache/svelte-tests",
  version,
);

export const tests = path.join(cache, "tests");

export default async function setup(): Promise<void> {
  if (existsSync(tests)) return;
  const url = `https://codeload.github.com/sveltejs/svelte/tar.gz/refs/tags/svelte@${version}`;
  const response = await fetch(url);
  if (!response.ok)
    throw new Error(
      `Downloading Svelte ${version}'s tests failed: ${url} answered ${response.status}.`,
    );
  const staging = `${cache}.download`;
  rmSync(staging, { recursive: true, force: true });
  mkdirSync(staging, { recursive: true });
  const archive = path.join(staging, "svelte.tar.gz");
  writeFileSync(archive, Buffer.from(await response.arrayBuffer()));
  execFileSync("tar", [
    "-xzf",
    archive,
    "-C",
    staging,
    "--strip-components=3",
    `svelte-svelte-${version}/packages/svelte/tests`,
  ]);
  rmSync(archive);
  rmSync(cache, { recursive: true, force: true });
  mkdirSync(path.dirname(cache), { recursive: true });
  renameSync(staging, cache);
}
