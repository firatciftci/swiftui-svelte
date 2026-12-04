import { existsSync, readdirSync, readFileSync } from "node:fs";
import { createRequire } from "node:module";
import path from "node:path";
import { builtInAliases } from "../icons/aliases.ts";
import { sfSymbols } from "./sf-symbols.ts";

type Icon = readonly [body: string, width: number, height: number];

type IconifyJSON = {
  icons: Record<string, { body: string; width?: number; height?: number }>;
  aliases?: Record<string, { parent: string } | undefined>;
  width?: number;
  height?: number;
};

const sourceExtensions = new Set([".svelte", ".ts", ".js"]);
const token = /["'`]([a-z][\d.:a-z-]{0,80})["'`]/g;

function isIconifyJSON(value: unknown): value is IconifyJSON {
  return (
    typeof value === "object" &&
    value != null &&
    "icons" in value &&
    typeof value.icons === "object" &&
    value.icons != null
  );
}

function own<Value>(
  record: Record<string, Value> | undefined,
  key: string,
): Value | undefined {
  return record != null && Object.hasOwn(record, key) ? record[key] : undefined;
}

function iconSets(root: string): (prefix: string) => IconifyJSON | null {
  const require = createRequire(path.join(root, "package.json"));
  const cache = new Map<string, IconifyJSON | null>();
  return (prefix) => {
    const cached = cache.get(prefix);
    if (cached !== undefined) return cached;
    let set: IconifyJSON | null = null;
    try {
      const file = require.resolve(`@iconify-json/${prefix}/icons.json`);
      const parsed: unknown = JSON.parse(readFileSync(file, "utf8"));
      if (isIconifyJSON(parsed)) set = parsed;
    } catch {
      set = null;
    }
    cache.set(prefix, set);
    return set;
  };
}

function lookup(set: IconifyJSON, name: string): Icon | null {
  let current = name;
  for (let depth = 0; depth <= 8; depth += 1) {
    const icon = own(set.icons, current);
    if (icon != null)
      return [
        icon.body,
        icon.width ?? set.width ?? 16,
        icon.height ?? set.height ?? 16,
      ];
    const parent = own(set.aliases, current)?.parent;
    if (parent == null) return null;
    current = parent;
  }
  return null;
}

function symbol(name: string): string | undefined {
  const target =
    own(sfSymbols, name) ?? own(sfSymbols, name.replace(/\.fill$/, ""));
  return target == null ? undefined : `lucide:${target}`;
}

function webName(name: string): string | undefined {
  if (name.startsWith("sf:")) return symbol(name.slice(3));
  if (name.includes(":")) return name;
  const alias = own(builtInAliases, name)?.lucide;
  return alias == null ? symbol(name) : `lucide:${alias}`;
}

function sources(folder: string): Array<string> {
  if (!existsSync(folder)) return [];
  const found: Array<string> = [];
  const entries = readdirSync(folder, { recursive: true, encoding: "utf8" });
  for (const entry of entries) {
    const isHidden = entry
      .split(path.sep)
      .some((part) => part === "node_modules" || part.startsWith("."));
    if (!isHidden && sourceExtensions.has(path.extname(entry)))
      found.push(path.join(folder, entry));
  }
  return found;
}

export function iconsModule(root: string, folder: string): string {
  const sets = iconSets(root);
  const names = new Set<string>();
  for (const file of sources(folder)) {
    for (const match of readFileSync(file, "utf8").matchAll(token)) {
      if (match[1] != null) names.add(match[1]);
    }
  }
  const icons: Record<string, Icon> = {};
  for (const name of names) {
    const target = webName(name);
    if (target == null) continue;
    const separator = target.indexOf(":");
    const set = sets(target.slice(0, separator));
    const icon = set == null ? null : lookup(set, target.slice(separator + 1));
    if (icon != null) icons[name] = icon;
  }
  return `const icons = ${JSON.stringify(icons)};\nexport default (name) => (Object.hasOwn(icons, name) ? icons[name] : undefined);\n`;
}
