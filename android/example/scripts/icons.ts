import { mkdirSync, readFileSync, readdirSync, writeFileSync } from "node:fs";
import path from "node:path";

type IconifyIcon = { body: string; width?: number; height?: number };
type IconifySet = {
  width?: number;
  height?: number;
  icons: Record<string, IconifyIcon>;
};
type Output = Record<
  string,
  { width: number; height: number; paths: Array<string> }
>;

const example = path.resolve(import.meta.dirname, "..");
const sources = path.join(example, "svelte");
const output = path.join(example, "build/svelte/svelte-native/icons.json");
const modules = path.resolve(example, "../../node_modules/@iconify-json");

const hosted = ["material-symbols:arrow-back"];

function sourceNames(folder: string): Array<string> {
  const names: Array<string> = [];
  for (const entry of readdirSync(folder, { withFileTypes: true })) {
    if (entry.isDirectory()) {
      names.push(...sourceNames(path.join(folder, entry.name)));
    } else if (entry.name.endsWith(".svelte") || entry.name.endsWith(".ts")) {
      const text = readFileSync(path.join(folder, entry.name), "utf8");
      for (const match of text.matchAll(
        /\b(?:name|icon)="([a-z-]+:[a-z0-9-]+)"/g,
      )) {
        if (match[1] != null) names.push(match[1]);
      }
    }
  }
  return names;
}

function pathsOf(body: string): Array<string> {
  return [...body.matchAll(/\bd="([^"]+)"/g)].flatMap((match) =>
    match[1] == null ? [] : [match[1]],
  );
}

const names = [...new Set([...sourceNames(sources), ...hosted])].sort();
const loaded = new Map<string, IconifySet>();
const icons: Output = {};

for (const name of names) {
  const separator = name.indexOf(":");
  const set = name.slice(0, separator);
  const icon = name.slice(separator + 1);
  let data = loaded.get(set);
  if (data == null) {
    data = JSON.parse(
      readFileSync(path.join(modules, set, "icons.json"), "utf8"),
    ) as IconifySet;
    loaded.set(set, data);
  }
  const entry = data.icons[icon];
  if (entry == null)
    throw new Error(`svelte-native: ${name} is not in @iconify-json/${set}.`);
  icons[name] = {
    width: entry.width ?? data.width ?? 24,
    height: entry.height ?? data.height ?? 24,
    paths: pathsOf(entry.body),
  };
}

mkdirSync(path.dirname(output), { recursive: true });
writeFileSync(output, `${JSON.stringify(icons)}\n`);
console.log(
  `svelte-native: wrote ${names.length} icons to ${path.relative(process.cwd(), output)}`,
);
