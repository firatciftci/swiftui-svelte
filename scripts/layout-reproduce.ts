import { mkdtempSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import process from "node:process";
import { buildLayoutFramework } from "./layout-build.ts";
import { LAYOUT_MANIFEST, layoutManifest } from "./layout-hash.ts";

const scratch = mkdtempSync(path.join(tmpdir(), "sveltenative-reproduce-"));
try {
  const rebuilt = path.join(scratch, "SvelteNativeLayout.xcframework");
  buildLayoutFramework(rebuilt);
  const recorded = new Set(
    readFileSync(LAYOUT_MANIFEST, "utf8").trim().split("\n"),
  );
  const current = layoutManifest(rebuilt).trim().split("\n");
  const changed = current
    .filter((line) => !recorded.has(line))
    .map((line) => line.slice(line.indexOf("  ") + 2));
  if (changed.length > 0 || recorded.size !== current.length)
    throw new Error(
      `A fresh build doesn't reproduce crates/layout/framework.sha256${changed.length > 0 ? ` (${changed.join(", ")})` : ""}.`,
    );
  process.stdout.write("Reproduced every layout engine library\n");
} finally {
  rmSync(scratch, { recursive: true, force: true });
}
