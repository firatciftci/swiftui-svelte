import { mkdirSync, mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { SourceMapGenerator } from "source-map-js";
import { describe, expect, it } from "vitest";
import { mapLogsReply } from "@sveltenative/swiftui/devtools/sourcemap";

const root = mkdtempSync(path.join(tmpdir(), "devtools-map-"));
const outFile = path.join(root, "build", "app.js");
mkdirSync(path.dirname(outFile), { recursive: true });
const generator = new SourceMapGenerator({ file: "app.js" });
generator.addMapping({
  generated: { line: 10, column: 0 },
  original: { line: 3, column: 4 },
  source: "../src/Greeting.svelte",
});
writeFileSync(`${outFile}.map`, generator.toString());

function logs(stack: Array<{ file: string; line: number; column: number }>) {
  return {
    id: 1,
    ok: true as const,
    result: {
      next: 2,
      entries: [{ seq: 1, time: 0, level: "error", message: "x", stack }],
    },
  };
}

describe("mapping log stacks to source", () => {
  it("rewrites bundle frames to their original file, line, and column", () => {
    const reply = mapLogsReply(
      logs([
        { file: "http://localhost/app.js?v=1", line: 10, column: 1 },
        { file: "http://localhost/vendor.js", line: 4, column: 2 },
      ]),
      { outFile, root },
    );
    expect(reply).toEqual({
      id: 1,
      ok: true,
      result: {
        next: 2,
        entries: [
          {
            seq: 1,
            time: 0,
            level: "error",
            message: "x",
            stack: [
              { file: "src/Greeting.svelte", line: 3, column: 5 },
              { file: "http://localhost/vendor.js", line: 4, column: 2 },
            ],
          },
        ],
      },
    });
  });

  it("leaves frames alone when the source map is missing", () => {
    const missing = path.join(root, "missing", "app.js");
    const reply = logs([
      { file: "http://localhost/app.js", line: 10, column: 1 },
    ]);
    expect(mapLogsReply(reply, { outFile: missing, root })).toEqual(reply);
  });

  it("returns failed replies and unreadable results untouched", () => {
    const failed = {
      id: 2,
      ok: false as const,
      error: { code: "failed" as const, message: "no" },
    };
    expect(mapLogsReply(failed, { outFile, root })).toBe(failed);
    const unreadable = { id: 3, ok: true as const, result: { entries: 1 } };
    expect(mapLogsReply(unreadable, { outFile, root })).toBe(unreadable);
  });
});
