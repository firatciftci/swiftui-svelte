import { existsSync, readdirSync, readFileSync, statSync } from "node:fs";
import { createRequire } from "node:module";
import path from "node:path";
import { sfSymbols } from "./sf-symbols.ts";

export type Icon = { body: string; width: number; height: number };

type IconifyJSON = {
  prefix: string;
  icons: Record<string, { body: string; width?: number; height?: number }>;
  aliases?: Record<
    string,
    { parent: string; width?: number; height?: number } | undefined
  >;
  width?: number;
  height?: number;
};

export type IconOptions = {
  defaultSet?: string;
  aliases?: Record<string, string>;
  include?: Array<string>;
};

const sourceExtensions = new Set([".svelte", ".ts", ".js", ".md", ".svx"]);
const token = /["'`]([a-z0-9][a-z0-9.:-]{0,80})["'`]/g;

function isIconifyJSON(value: unknown): value is IconifyJSON {
  return (
    typeof value === "object" &&
    value != null &&
    "prefix" in value &&
    "icons" in value &&
    typeof value.icons === "object"
  );
}

export function iconSets(root: string): (prefix: string) => IconifyJSON | null {
  const require = createRequire(path.join(root, "package.json"));
  const cache = new Map<string, IconifyJSON | null>();
  return (prefix) => {
    if (cache.has(prefix)) return cache.get(prefix) ?? null;
    let set: IconifyJSON | null = null;
    try {
      const parsed: unknown = JSON.parse(
        readFileSync(
          require.resolve(`@iconify-json/${prefix}/icons.json`),
          "utf8",
        ),
      );
      if (isIconifyJSON(parsed)) set = parsed;
    } catch {
      set = null;
    }
    cache.set(prefix, set);
    return set;
  };
}

function lookup(set: IconifyJSON, name: string, depth = 0): Icon | null {
  const icon = Object.hasOwn(set.icons, name) ? set.icons[name] : undefined;
  if (icon != null)
    return {
      body: icon.body,
      width: icon.width ?? set.width ?? 16,
      height: icon.height ?? set.height ?? 16,
    };
  const alias =
    set.aliases != null && Object.hasOwn(set.aliases, name)
      ? set.aliases[name]
      : undefined;
  if (alias == null || depth > 4) return null;
  const parent = lookup(set, alias.parent, depth + 1);
  return parent == null
    ? null
    : {
        body: parent.body,
        width: alias.width ?? parent.width,
        height: alias.height ?? parent.height,
      };
}

function symbolTarget(name: string): string | undefined {
  const bare = name.replace(/\.fill$/, "");
  return sfSymbols[name] ?? sfSymbols[bare];
}

function nextName(
  name: string,
  aliases: Record<string, string>,
): string | null {
  if (Object.hasOwn(aliases, name)) return aliases[name] ?? null;
  if (name.startsWith("sf:")) return symbolTarget(name.slice(3)) ?? null;
  if (name.includes(":")) return null;
  const target = symbolTarget(name);
  return target == null || target === name ? null : target;
}

export function resolveIcon(
  name: string,
  sets: (prefix: string) => IconifyJSON | null,
  { defaultSet = "lucide", aliases = {} }: IconOptions = {},
): Icon | null {
  let current = name;
  for (let depth = 0; depth <= 4; depth += 1) {
    const next = nextName(current, aliases);
    if (next == null) {
      if (current.startsWith("sf:")) return null;
      const separator = current.indexOf(":");
      const prefix =
        separator === -1 ? defaultSet : current.slice(0, separator);
      const set = sets(prefix);
      return set == null ? null : lookup(set, current.slice(separator + 1));
    }
    current = next;
  }
  return null;
}

function files(folder: string): Array<string> {
  if (!existsSync(folder)) return [];
  const found: Array<string> = [];
  const entries = readdirSync(folder, { recursive: true, encoding: "utf8" });
  for (const entry of entries) {
    const parts = entry.split(path.sep);
    const isHidden = parts.some(
      (part) => part === "node_modules" || part.startsWith("."),
    );
    if (!isHidden && sourceExtensions.has(path.extname(entry)))
      found.push(path.join(folder, entry));
  }
  return found;
}

export function collectIcons(
  root: string,
  folders: Array<string>,
  options: IconOptions,
): Map<string, Icon> {
  const sets = iconSets(root);
  const icons = new Map<string, Icon>();
  const names = new Set(options.include);
  for (const folder of folders) {
    const target = path.resolve(root, folder);
    const sources = statSync(target, { throwIfNoEntry: false })?.isFile()
      ? [target]
      : files(target);
    for (const file of sources) {
      for (const match of readFileSync(file, "utf8").matchAll(token)) {
        if (match[1] != null) names.add(match[1]);
      }
    }
  }
  for (const name of names) {
    const icon = resolveIcon(name, sets, options);
    if (icon != null) icons.set(name, icon);
  }
  return icons;
}

export function iconsModule(icons: Map<string, Icon>): string {
  const entries = [...icons].map(
    ([name, icon]) =>
      `${JSON.stringify(name)}: [${JSON.stringify(icon.body)}, ${String(icon.width)}, ${String(icon.height)}]`,
  );
  return `export default {\n${entries.join(",\n")}\n};\n`;
}
