import { readdirSync, readFileSync } from "node:fs";
import path from "node:path";
import { compile } from "svelte/compiler";
import { describe, expect, it } from "vitest";
import { bindings } from "@sveltenative/swiftui/known";
import { rewriteMarkup } from "@sveltenative/swiftui/preprocess";

const root = path.resolve(import.meta.dirname, "..");
const pages = [
  "README.md",
  ...readdirSync(path.join(root, "docs"))
    .filter((name) => name.endsWith(".md") && name !== "reference.md")
    .map((name) => `docs/${name}`),
];
const snippets: Array<{ name: string; source: string }> = [];
for (const page of pages) {
  const text = readFileSync(path.join(root, page), "utf8");
  for (const match of text.matchAll(/```svelte\n([\s\S]*?)```/g))
    snippets.push({
      name: `${page} #${snippets.filter((snippet) => snippet.name.startsWith(page)).length + 1}`,
      source: match[1] ?? "",
    });
}

describe("docs", () => {
  it("has Svelte snippets to check", () => {
    expect(snippets.length).toBeGreaterThan(20);
  });

  it.each(snippets)("compiles $name", ({ name, source }) => {
    expect(() =>
      compile(rewriteMarkup(source)?.code ?? source, {
        filename: `${name.replaceAll(/\W/g, "-")}.svelte`,
        experimental: {
          async: true,
          customRenderer: "@sveltenative/swiftui/renderer",
        },
      }),
    ).not.toThrow();
  });

  it("lists every binding in the elements guide", () => {
    const text = readFileSync(path.join(root, "docs/elements.md"), "utf8");
    const [, after = ""] = text.split("## Binding values", 2);
    const [section = ""] = after.split("\n## ", 1);
    const rows = section.matchAll(
      /^\|([^|]+)\|\s*(`[^|]+`)\s*\|\s*$/gm,
    );
    const listed: Record<string, Array<string>> = {};
    for (const [, names = "", bound = ""] of rows) {
      const attributes = Array.from(
        bound.matchAll(/`(\w+)`/g),
        ([, name = ""]) => name,
      ).toSorted((a, b) => a.localeCompare(b));
      for (const [, name = ""] of names.matchAll(/`([\w:-]+)`/g))
        listed[name] = [
          ...new Set([...(listed[name] ?? []), ...attributes]),
        ].toSorted((a, b) => a.localeCompare(b));
    }
    const known = Object.fromEntries(
      Object.entries(bindings).map(([name, attributes]) => [
        name,
        Object.keys(attributes).toSorted((a, b) => a.localeCompare(b)),
      ]),
    );
    expect(listed).toEqual(known);
  });
});
