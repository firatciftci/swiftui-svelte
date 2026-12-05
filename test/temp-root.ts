import {
  cpSync,
  mkdirSync,
  mkdtempSync,
  realpathSync,
  rmSync,
  symlinkSync,
} from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";

const roots = new Array<string>();
const repository = path.resolve(import.meta.dirname, "..");

export const svelteConfig = path.join(repository, "svelte.config.js");

export function tempRoot(...copies: Array<string>): string {
  const root = realpathSync(
    mkdtempSync(path.join(tmpdir(), "sveltenative-root-")),
  );
  roots.push(root);
  mkdirSync(path.join(root, "node_modules"));
  for (const name of ["svelte", "hermes-compiler", "tailwindcss"])
    symlinkSync(
      path.join(repository, "node_modules", name),
      path.join(root, "node_modules", name),
    );
  for (const copy of copies)
    cpSync(path.join(repository, copy), path.join(root, copy), {
      recursive: true,
    });
  return root;
}

export function removeTempRoots(): void {
  for (const root of roots.splice(0))
    rmSync(root, { recursive: true, force: true });
}
