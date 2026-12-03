import type { CacheKeyIdGenerator } from "vitest/node";
import { mkdirSync, mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { pluginCacheKey, sourcesHash } from "./plugin-cache.ts";

function generatedKey(
  entries: Array<string>,
): string | undefined | null | false {
  let generator: CacheKeyIdGenerator | undefined;
  pluginCacheKey(entries).configureVitest({
    defineCacheKeyGenerator: (callback) => {
      generator = callback;
    },
  });
  return generator?.({ id: "x", sourceCode: "", environment: {} as never });
}

describe("the Vitest plugin cache key", () => {
  const folder = mkdtempSync(path.join(tmpdir(), "sveltenative-cache-key-"));
  mkdirSync(path.join(folder, "nested"));
  const entry = path.join(folder, "plugin.ts");
  const leaf = path.join(folder, "nested", "leaf.ts");
  writeFileSync(entry, 'import { leaf } from "./nested/leaf.ts";\n');
  writeFileSync(leaf, "export const leaf = 1;\n");

  it("stays the same while the sources are unchanged", () => {
    expect(sourcesHash([entry])).toBe(sourcesHash([entry]));
  });

  it("changes when an entry source changes", () => {
    const before = sourcesHash([entry]);
    writeFileSync(entry, 'import { leaf } from "./nested/leaf.ts";\n// edit\n');
    expect(sourcesHash([entry])).not.toBe(before);
  });

  it("changes when a module an entry imports changes", () => {
    const before = sourcesHash([entry]);
    writeFileSync(leaf, "export const leaf = 2;\n");
    expect(sourcesHash([entry])).not.toBe(before);
  });

  it("is what the registered generator returns", () => {
    const before = generatedKey([entry]);
    expect(before).toBe(sourcesHash([entry]));
    writeFileSync(leaf, "export const leaf = 3;\n");
    expect(generatedKey([entry])).not.toBe(before);
  });
});
