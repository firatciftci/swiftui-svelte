import type { VitestPluginContext } from "vitest/node";
import { createHash } from "node:crypto";
import { existsSync, readFileSync, statSync } from "node:fs";
import path from "node:path";

const relativeImport = /(?:from\s*|import\s*\(?)["'](\.{1,2}\/[^"']+)["']/g;

export function sourcesHash(entries: Array<string>): string {
  const pending = [...entries];
  const seen = new Set<string>();
  while (pending.length > 0) {
    const file = pending.pop() ?? "";
    if (seen.has(file) || !existsSync(file) || !statSync(file).isFile())
      continue;
    seen.add(file);
    const text = readFileSync(file, "utf8");
    for (const [, specifier] of text.matchAll(relativeImport)) {
      if (specifier != null)
        pending.push(path.resolve(path.dirname(file), specifier));
    }
  }
  const hash = createHash("sha256");
  const files = [...seen].toSorted((a, b) => a.localeCompare(b));
  for (const file of files) {
    hash.update(file).update("\0").update(readFileSync(file)).update("\0");
  }
  return hash.digest("hex");
}

export function pluginCacheKey(entries: Array<string>): {
  name: string;
  configureVitest: (
    context: Pick<VitestPluginContext, "defineCacheKeyGenerator">,
  ) => void;
} {
  const key = sourcesHash(entries);
  return {
    name: "sveltenative-plugin-cache-key",
    configureVitest: ({ defineCacheKeyGenerator }) => {
      defineCacheKeyGenerator(() => key);
    },
  };
}
