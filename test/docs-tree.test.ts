import path from "node:path";
import { describe, expect, it } from "vitest";
import { readTree, validateTree } from "../scripts/check-docs.ts";

const root = path.join(import.meta.dirname, "../documentation/docs");

function tree(changes: Record<string, string | null>): Map<string, string> {
  const files = new Map([
    ["index.md", "---\ntitle: Docs\n---\n"],
    ["01-guide/index.md", "---\ntitle: Guide\n---\n"],
    [
      "01-guide/01-start.md",
      "---\ntitle: Start\n---\n\n## First steps\n\nRead [the API](api#Calls-ios:run), then [the next steps](#First-steps). Write links as `[text](slug)`.\n\n```md\n[not a link](nowhere)\n```\n",
    ],
    ["02-reference/index.md", "---\ntitle: 'Reference'\n---\n"],
    [
      "02-reference/01-api.md",
      "---\ntitle: API\n---\n\n## Calls\n\n### `ios:run`\n\nGo back to [the start](start), or read [Svelte](https://svelte.dev/docs).\n",
    ],
  ]);
  for (const [file, text] of Object.entries(changes)) {
    if (text == null) files.delete(file);
    else files.set(file, text);
  }
  return files;
}

describe("documentation/docs", () => {
  it("has the generated reference pages in the svelte.dev layout", () => {
    const files = readTree(root);
    for (const file of [
      "index.md",
      "98-reference/index.md",
      "98-reference/10-elements.md",
      "98-reference/20-html-and-svg.md",
      "98-reference/30-modifiers.md",
      "98-reference/40-events.md",
      "98-reference/50-value-types.md",
      "98-reference/60-ecosystem.md",
    ])
      expect(files.has(file), file).toBe(true);
    expect(validateTree(files)).toEqual([]);
  });

  it("accepts a valid tree", () => {
    expect(validateTree(tree({}))).toEqual([]);
  });

  it("reports a missing title", () => {
    expect(
      validateTree(
        tree({
          "01-guide/01-start.md": "## First steps\n",
          "02-reference/index.md": "---\ntitle:\n---\n",
        }),
      ),
    ).toEqual([
      "documentation/docs/01-guide/01-start.md: the frontmatter has no title",
      "documentation/docs/02-reference/index.md: the section has no title",
    ]);
    expect(validateTree(tree({ "index.md": null }))).toEqual([
      "documentation/docs/index.md: the section has no title",
    ]);
  });

  it("reports a duplicate slug or prefix", () => {
    expect(
      validateTree(
        tree({
          "01-guide/02-start.md": "---\ntitle: Again\n---\n",
          "01-guide/01-next.md": "---\ntitle: Next\n---\n",
          "02-reference/02-api.md": "---\ntitle: API again\n---\n",
          "02-reference/03-start.md": "---\ntitle: Start again\n---\n",
        }),
      ),
    ).toEqual([
      'documentation/docs/01-guide/02-start.md: slug "start" is also used by 01-start.md',
      "documentation/docs/01-guide/01-next.md: prefix 01 is also used by 01-start.md",
      'documentation/docs/02-reference/02-api.md: slug "api" is also used by 01-api.md',
      'documentation/docs/02-reference/03-start.md: slug "start" is also used by documentation/docs/01-guide/01-start.md',
    ]);
  });

  it("reports a name without a numeric prefix", () => {
    expect(
      validateTree(tree({ "01-guide/later.md": "---\ntitle: Later\n---\n" })),
    ).toEqual([
      "documentation/docs/01-guide/later.md: the name doesn't start with a number and a dash",
    ]);
  });

  it("reports a broken link or anchor", () => {
    expect(
      validateTree(
        tree({
          "02-reference/01-api.md":
            "---\ntitle: API\n---\n\n## Calls\n\nSee [the guide](guide), [running](#Calls-run), [the start](start#Last-steps), and [a file](../01-guide/01-start.md).\n",
        }),
      ),
    ).toEqual([
      "documentation/docs/01-guide/01-start.md: api#Calls-ios:run names a heading that doesn't exist",
      "documentation/docs/02-reference/01-api.md: guide doesn't name a page",
      "documentation/docs/02-reference/01-api.md: #Calls-run names a heading that doesn't exist",
      "documentation/docs/02-reference/01-api.md: start#Last-steps names a heading that doesn't exist",
      "documentation/docs/02-reference/01-api.md: ../01-guide/01-start.md doesn't name a page",
    ]);
  });
});
