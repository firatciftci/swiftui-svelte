import { createHash } from "node:crypto";
import { readdirSync, readFileSync } from "node:fs";
import path from "node:path";

export const LAYOUT_CRATE = path.resolve(
  import.meta.dirname,
  "../crates/layout",
);
export const LAYOUT_FRAMEWORK = path.resolve(
  import.meta.dirname,
  "../Frameworks/SvelteNativeLayout.xcframework",
);
export const LAYOUT_MANIFEST = path.join(LAYOUT_CRATE, "framework.sha256");

const SOURCES = [
  "Cargo.toml",
  "Cargo.lock",
  "rust-toolchain.toml",
  "src",
  "include",
];

function files(root: string, entry: string): Array<string> {
  const full = path.join(root, entry);
  try {
    return readdirSync(full, { recursive: true, withFileTypes: true })
      .filter((item) => item.isFile())
      .map((item) =>
        path.relative(root, path.join(item.parentPath, item.name)),
      );
  } catch {
    return [entry];
  }
}

function sorted(names: Array<string>): Array<string> {
  return names.toSorted((a, b) => a.localeCompare(b));
}

function layoutSourceHash(): string {
  const hash = createHash("sha256");
  const names = sorted(SOURCES.flatMap((entry) => files(LAYOUT_CRATE, entry)));
  for (const name of names) {
    hash.update(name);
    hash.update(readFileSync(path.join(LAYOUT_CRATE, name)));
  }
  return hash.digest("hex");
}

export function layoutManifest(framework = LAYOUT_FRAMEWORK): string {
  const lines = [`${layoutSourceHash()}  sources`];
  const libraries = sorted(files(framework, ".")).filter((name) =>
    name.endsWith(".a"),
  );
  for (const name of libraries) {
    const hash = createHash("sha256")
      .update(readFileSync(path.join(framework, name)))
      .digest("hex");
    lines.push(`${hash}  ${name}`);
  }
  return `${lines.join("\n")}\n`;
}

if (import.meta.main) {
  const recorded = new Set(
    readFileSync(LAYOUT_MANIFEST, "utf8").trim().split("\n"),
  );
  const current = layoutManifest().trim().split("\n");
  const changed = current
    .filter((line) => !recorded.has(line))
    .map((line) => line.slice(line.indexOf("  ") + 2));
  if (changed.length > 0 || recorded.size !== current.length)
    throw new Error(
      `crates/layout/framework.sha256 doesn't match the layout engine's sources and Frameworks/SvelteNativeLayout.xcframework${changed.length > 0 ? ` (${changed.join(", ")})` : ""}. Run \`pnpm run layout\` and commit the framework.`,
    );
}
