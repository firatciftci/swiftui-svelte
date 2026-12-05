import type { Plugin } from "vite";
import { execFile, execFileSync } from "node:child_process";
import { renameSync } from "node:fs";
import { mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { createRequire } from "node:module";
import { tmpdir } from "node:os";
import path from "node:path";
import process from "node:process";
import { promisify } from "node:util";
import { transformWithOxc } from "vite";

const folders: Readonly<Partial<Record<NodeJS.Platform, string>>> = {
  darwin: "osx-bin",
  linux: "linux64-bin",
  win32: "win64-bin",
};

const flags = [
  "-emit-binary",
  "-O",
  "-w",
  "-Xes6-block-scoping",
  "-Xasync-generators",
  "-output-source-map",
];

export function bytecodeFile(bundle: string): string {
  return `${bundle.slice(0, -".js".length)}.hbc`;
}

function hermesc(root: string): string {
  const folder = folders[process.platform];
  if (folder == null)
    throw new Error(
      `svelteNative(): hermes-compiler has no hermesc for ${process.platform}.`,
    );
  let entry: string;
  try {
    entry = createRequire(path.join(root, "package.json")).resolve(
      "hermes-compiler",
    );
  } catch {
    throw new Error(
      "svelteNative(): hermes: true needs the hermes-compiler package. Install the version that @sveltenative/core lists in its devDependencies.",
    );
  }
  const name = process.platform === "win32" ? "hermesc.exe" : "hermesc";
  return path.join(path.dirname(entry), "hermesc", folder, name);
}

export function compileBytecode(root: string, bundle: string): void {
  const output = bytecodeFile(bundle);
  const partial = `${output}.partial`;
  execFileSync(hermesc(root), [...flags, `-out=${partial}`, bundle], {
    stdio: "inherit",
  });
  renameSync(`${partial}.map`, `${output}.map`);
  renameSync(partial, output);
}

export async function compileModule(
  root: string,
  source: string,
): Promise<{ bytecode: string; map: string }> {
  const folder = await mkdtemp(path.join(tmpdir(), "sveltenative-hermes-"));
  try {
    const input = path.join(folder, "module.js");
    const output = path.join(folder, "module.hbc");
    await writeFile(input, source.replaceAll(/^\/\/# sourceURL=.*$/gm, ""));
    await promisify(execFile)(hermesc(root), [
      ...flags,
      `-out=${output}`,
      input,
    ]);
    const bytecode = await readFile(output);
    return {
      bytecode: bytecode.toString("base64"),
      map: await readFile(`${output}.map`, "utf8"),
    };
  } finally {
    await rm(folder, { recursive: true, force: true });
  }
}

const asyncGenerator = /\basync\s*(?:function\s*)?\*|\bfor\s+await\b/;

export async function lowerAsyncGenerators(
  code: string,
  id: string,
): ReturnType<typeof transformWithOxc> {
  const file = id.split("?", 1)[0] ?? id;
  return transformWithOxc(code, file, {
    lang: file.endsWith(".svelte") ? "js" : undefined,
    target: "es2017",
    sourcemap: true,
  });
}

export function asyncGeneratorLowering(): Plugin {
  return {
    name: "sveltenative:hermes-async-generators",
    transform: {
      filter: { code: asyncGenerator },
      handler: lowerAsyncGenerators,
    },
  };
}
