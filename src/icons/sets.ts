import { existsSync, readFileSync } from "node:fs";
import { createRequire } from "node:module";
import path from "node:path";
import process from "node:process";
import type { IconSet, ResolvedIcon } from "./types.ts";
import { parseVector } from "./vector.ts";

interface IconifyIcon {
  body: string;
  width?: number;
  height?: number;
  left?: number;
  top?: number;
}

interface IconifyJson {
  width?: number;
  height?: number;
  icons: Record<string, IconifyIcon>;
  aliases?: Record<string, { parent: string }>;
}

function own<Value>(
  record: Record<string, Value> | undefined,
  key: string,
): Value | undefined {
  return record != null && Object.hasOwn(record, key) ? record[key] : undefined;
}

function isIconifyJson(value: unknown): value is IconifyJson {
  return (
    typeof value === "object" &&
    value != null &&
    "icons" in value &&
    typeof value.icons === "object" &&
    value.icons != null
  );
}

function loadIconify(packageName: string): IconifyJson {
  const requireFromApp = createRequire(
    path.join(process.cwd(), "package.json"),
  );
  let file: string;
  try {
    file = requireFromApp.resolve(`${packageName}/icons.json`);
  } catch {
    throw new Error(
      `Install ${packageName} to use its icons, such as with pnpm add -D ${packageName}.`,
    );
  }
  const data: unknown = JSON.parse(readFileSync(file, "utf8"));
  if (!isIconifyJson(data))
    throw new Error(`${packageName} isn't an Iconify icon set.`);
  return data;
}

function findIcon(
  json: IconifyJson,
  name: string,
): { icon: IconifyIcon; json: IconifyJson } | undefined {
  let current = name;
  for (let depth = 0; depth <= 8; depth++) {
    const icon = own(json.icons, current);
    if (icon != null) return { icon, json };
    const parent = own(json.aliases, current)?.parent;
    if (parent == null) return undefined;
    current = parent;
  }
  return undefined;
}

function iconifyMarkup(json: IconifyJson, icon: IconifyIcon): string {
  const width = icon.width ?? json.width ?? 16;
  const height = icon.height ?? json.height ?? 16;
  const left = icon.left ?? 0;
  const top = icon.top ?? 0;
  return `<svg viewBox="${left} ${top} ${width} ${height}">${icon.body}</svg>`;
}

export function iconify(prefix: string, packageName: string): IconSet {
  let json: IconifyJson | undefined;
  return {
    prefix,
    resolve(name) {
      json ??= loadIconify(packageName);
      const found = findIcon(json, name);
      if (found == null) return;
      return {
        kind: "vector",
        icon: parseVector(iconifyMarkup(found.json, found.icon), name),
      };
    },
  };
}

export function sf(): IconSet {
  return {
    prefix: "sf",
    platforms: ["ios"],
    resolve: (name) => (name === "" ? undefined : { kind: "symbol", name }),
  };
}

export function lucide(): IconSet {
  return iconify("lucide", "@iconify-json/lucide");
}

export function hugeicons(): IconSet {
  return iconify("hugeicons", "@iconify-json/hugeicons");
}

export function materialSymbols(): IconSet {
  return iconify("material-symbols", "@iconify-json/material-symbols");
}

export function folder(directory: string, prefix = "app"): IconSet {
  const base = path.resolve(directory);
  return {
    prefix,
    resolve(name): ResolvedIcon | undefined {
      const file = path.resolve(base, `${name}.svg`);
      if (!file.startsWith(`${base}${path.sep}`) || !existsSync(file))
        return undefined;
      return {
        kind: "vector",
        icon: parseVector(readFileSync(file, "utf8"), name),
      };
    },
  };
}
