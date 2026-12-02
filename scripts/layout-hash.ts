import { createHash } from "node:crypto";
import { readdirSync, readFileSync } from "node:fs";
import path from "node:path";

export const LAYOUT_CRATE = path.resolve(
  import.meta.dirname,
  "../crates/layout",
);

const SOURCES = ["Cargo.toml", "Cargo.lock", "src", "include"];

function files(entry: string): Array<string> {
  const full = path.join(LAYOUT_CRATE, entry);
  try {
    return readdirSync(full, { recursive: true, withFileTypes: true })
      .filter((item) => item.isFile())
      .map((item) =>
        path.relative(LAYOUT_CRATE, path.join(item.parentPath, item.name)),
      );
  } catch {
    return [entry];
  }
}

export function layoutSourceHash(): string {
  const hash = createHash("sha256");
  const names = SOURCES.flatMap((entry) => files(entry)).toSorted((a, b) =>
    a.localeCompare(b),
  );
  for (const name of names) {
    hash.update(name);
    hash.update(readFileSync(path.join(LAYOUT_CRATE, name)));
  }
  return hash.digest("hex");
}

if (import.meta.main) {
  const built = readFileSync(
    path.join(LAYOUT_CRATE, "framework.sha256"),
    "utf8",
  ).trim();
  if (built !== layoutSourceHash())
    throw new Error(
      "The layout engine's sources changed since Frameworks/SvelteNativeLayout.xcframework was built. Run `pnpm run layout` and commit the framework.",
    );
}
