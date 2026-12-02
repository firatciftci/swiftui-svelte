import { execFileSync } from "node:child_process";
import { createRequire } from "node:module";
import path from "node:path";
import process from "node:process";

const folders: Readonly<Record<string, string>> = {
  darwin: "osx-bin",
  linux: "linux64-bin",
  win32: "win64-bin",
};

export function compileBytecode(
  root: string,
  source: string,
  target: string,
): void {
  const folder = folders[process.platform];
  if (folder == null)
    throw new Error(
      `svelteNative(): hermes-compiler has no hermesc for ${process.platform}.`,
    );
  const load = createRequire(path.join(root, "package.json"));
  const compiler = path.dirname(load.resolve("hermes-compiler"));
  const name = process.platform === "win32" ? "hermesc.exe" : "hermesc";
  execFileSync(
    path.join(compiler, "hermesc", folder, name),
    [
      "-emit-binary",
      "-O",
      "-w",
      "-Xes6-block-scoping",
      "-Xasync-generators",
      "-output-source-map",
      "-out",
      target,
      source,
    ],
    { stdio: "inherit" },
  );
}
