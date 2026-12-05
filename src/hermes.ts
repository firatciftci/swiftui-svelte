import type { Plugin } from "vite";
import { execFileSync } from "node:child_process";
import { createRequire } from "node:module";
import path from "node:path";
import process from "node:process";
import { transformWithOxc } from "vite";

const folders: Readonly<Partial<Record<NodeJS.Platform, string>>> = {
  darwin: "osx-bin",
  linux: "linux64-bin",
  win32: "win64-bin",
};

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
  execFileSync(
    hermesc(root),
    [
      "-emit-binary",
      "-O",
      "-w",
      "-Xes6-block-scoping",
      "-Xasync-generators",
      "-output-source-map",
      `-out=${bytecodeFile(bundle)}`,
      bundle,
    ],
    { stdio: "inherit" },
  );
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
