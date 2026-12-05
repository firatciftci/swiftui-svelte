import { execFileSync } from "node:child_process";
import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import {
  bindings,
  elementNames,
  elements,
  markupElements,
  modifiers,
  sharedBindings,
} from "@sveltenative/core/known";
import removed from "./removed-names.json" with { type: "json" };

const root = path.resolve(import.meta.dirname, "..");
const ignored = new Set([
  "CHANGELOG.md",
  "test/doctor.test.ts",
  "test/components/NativeHover.svelte",
  "test/removed-names.json",
]);
const scanned = /\.(?:svelte|md|ts|js|mjs|cjs|json|html|swift|kt|kts)$/;
const tag = new RegExp(
  String.raw`</?(?:${removed.elements.join("|")})(?=[\s/>])`,
  "g",
);
const attribute = new RegExp(
  String.raw`(?<=\s)(?:bind:)?(?:${[...removed.attributes, ...removed.events].join("|")})(?==[^=]|\s*/?>)`,
  "g",
);

const mentions = new RegExp(`${tag.source}|${attribute.source}`);

const scoped = Object.entries(removed.elementAttributes).map(
  ([element, names]) =>
    new RegExp(
      String.raw`<${element}(?=[\s/>])[^>]*?\s(?:${names.join("|")})=`,
      "g",
    ),
);

const files = execFileSync("git", ["ls-files", "-z"], {
  cwd: root,
  encoding: "utf8",
})
  .split("\0")
  .filter((file) => scanned.test(file) && !ignored.has(file));

function attributeNames(): Set<string> {
  const names = new Set<string>(modifiers);
  for (const table of [elements, markupElements])
    for (const list of Object.values(table))
      for (const name of list) names.add(name);
  for (const table of [...Object.values(bindings), sharedBindings])
    for (const [name, events] of Object.entries(table)) {
      names.add(name);
      for (const event of Object.keys(events)) names.add(`on${event}`);
    }
  return names;
}

function lineUses(file: string, text: string): Array<string> {
  const uses: Array<string> = [];
  if (!mentions.test(text)) return uses;
  for (const [index, line] of text.split("\n").entries())
    for (const pattern of [tag, attribute])
      for (const match of line.matchAll(pattern))
        uses.push(`${file}:${index + 1}: ${match[0].trim()}`);
  return uses;
}

function scopedUses(file: string, text: string): Array<string> {
  const uses: Array<string> = [];
  for (const pattern of scoped)
    for (const match of text.matchAll(pattern))
      uses.push(
        `${file}:${text.slice(0, match.index).split("\n").length}: ${match[0].split(/\s/, 1)[0] ?? ""} ${match[0].split(/\s/).at(-1) ?? ""}`,
      );
  return uses;
}

describe("removed names", () => {
  it("lists only names the schema no longer has", () => {
    const names = attributeNames();
    expect([
      ...removed.elements.filter((name) => elementNames.has(name)),
      ...[...removed.attributes, ...removed.events].filter((name) =>
        names.has(name),
      ),
      ...Object.entries(removed.elementAttributes).flatMap(
        ([element, scopedNames]) =>
          scopedNames.filter((name) => elements[element]?.includes(name)),
      ),
    ]).toEqual([]);
  });

  it("scans the tracked files", () => {
    expect(files.length).toBeGreaterThan(500);
  });

  it("finds no removed element, attribute, or event in tracked files", () => {
    const uses: Array<string> = [];
    for (const file of files) {
      const text = readFileSync(path.join(root, file), "utf8");
      uses.push(...lineUses(file, text), ...scopedUses(file, text));
    }
    expect(uses).toEqual([]);
  });
});
