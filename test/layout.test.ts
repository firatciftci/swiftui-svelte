import { originalPositionFor, TraceMap } from "@jridgewell/trace-mapping";
import { mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { buildClassTable } from "../src/tailwind/build.ts";
import { TAG_OF } from "../src/tailwind/layout-encoding.ts";
import { globalSubjects, lowerMarkup } from "../src/tailwind/lower.ts";
import { fixtures } from "./layout/fixtures.ts";
import { OUTPUT, resolveFixtures } from "./layout/harness.ts";

describe("layout differential fixtures", () => {
  it("match the fixtures and the class table they were measured with", async () => {
    const committed = JSON.parse(readFileSync(OUTPUT, "utf8")) as {
      fixtures: Array<{ frames?: unknown }>;
    };
    const current = await resolveFixtures(fixtures);
    expect(
      committed.fixtures.map(({ frames: _frames, ...rest }) => rest),
    ).toEqual(structuredClone(current));
  });
});

describe("lowering", async () => {
  const dir = mkdtempSync(path.join(tmpdir(), "sveltenative-lowering-"));
  const markup = [
    '<div class="flex flex-col gap-2 p-4 bg-red-500">\n  <div class="h-5"></div>\n  {#each items as item}<div class="h-5 w-10"></div>{/each}\n</div>',
    '<div class="flex flex-col items-center gap-2"><div class="h-5"></div></div>',
    '<div class="flex flex-col gap-2">text</div>',
    '<div class="flex items-center gap-2"><div class="h-5 w-10"></div></div>',
    '<div class="flex flex-col gap-2 md:flex-row"><div class="h-5"></div></div>',
    '<div class={classes}><div class="h-5"></div></div>',
    '<div class="flex flex-col gap-2"><Card /></div>',
    '<div class="flex flex-col justify-between gap-2"><div class="h-5"></div></div>',
    '<div class="@container flex flex-col gap-2"><div class="h-5"></div></div>',
    '<div class="flex flex-col gap-2"><div class="absolute inset-0"></div><div class="h-5"></div></div>',
    '<div class="relative flex flex-col gap-2 border-2"><div class="absolute inset-0"></div><div class="h-5"></div></div>',
    '<div class="relative flex flex-col gap-2"><div class="absolute top-0 h-2 w-2"></div><div class="h-5"></div></div>',
  ];
  const layered =
    '<div class="relative flex flex-col gap-2 p-4"><div class="absolute inset-0 -z-10 bg-blue-500"></div><div class="h-5"></div><div class="absolute -top-1 -right-1 size-2"></div></div>';
  writeFileSync(path.join(dir, "app.css"), '@import "tailwindcss";\n');
  writeFileSync(
    path.join(dir, "Lowering.svelte"),
    [...markup, layered].join("\n"),
  );
  const { table } = await buildClassTable({
    root: path.resolve(import.meta.dirname, ".."),
    css: path.join(dir, "app.css"),
    sources: [dir],
    fonts: {},
  });

  it("lowers a static column to a stack with explicit spacing and a source map", () => {
    const [source = ""] = markup;
    const lowered = lowerMarkup(source, table, "Lowering.svelte");
    expect(lowered?.code).toBe(
      '<vstack spacing={8} alignment="leading" maxwidth="infinity" framealignment="leading" class="p-4 bg-red-500">\n  <div class="h-5"></div>\n  {#each items as item}<div class="h-5 w-10"></div>{/each}\n</vstack>',
    );
    const map = new TraceMap(JSON.stringify(lowered?.map));
    expect(originalPositionFor(map, { line: 2, column: 2 })).toMatchObject({
      source: "Lowering.svelte",
      line: 2,
      column: 2,
    });
  });

  it("lowers a relative column and keeps its absolute children as layers", () => {
    expect(lowerMarkup(layered, table)?.code).toBe(
      '<vstack spacing={8} alignment="leading" maxwidth="infinity" framealignment="leading" class="p-4"><div class="absolute inset-0 -z-10 bg-blue-500"></div><div class="h-5"></div><div class="absolute -top-1 -right-1 size-2"></div></vstack>',
    );
  });

  it("lowers sectioning boxes but not a section's header or footer slot", () => {
    expect(
      lowerMarkup(
        '<sn-section><header class="flex flex-col gap-2"><p>a</p></header></sn-section><nav class="flex flex-col gap-2"><div class="h-5"></div></nav><button class="flex flex-col gap-2"><div class="h-5"></div></button>',
        table,
      )?.code,
    ).toBe(
      '<sn-section><header class="flex flex-col gap-2"><p>a</p></header></sn-section><vstack spacing={8} alignment="leading" maxwidth="infinity" framealignment="leading"><div class="h-5"></div></vstack><button class="flex flex-col gap-2"><div class="h-5"></div></button>',
    );
  });

  it("keeps a div that another component's global rule can select", () => {
    const a = '<div class="flex flex-col gap-2"><div class="h-5"></div></div>';
    const b =
      '<style>\n  :global(div) .x { color: red; }\n</style>\n<p class="x">b</p>';
    const global = globalSubjects(b);
    expect(lowerMarkup(a, table, "A.svelte")?.code).toContain("<vstack");
    expect(lowerMarkup(a, table, "A.svelte", global)).toBeNull();
    expect(
      lowerMarkup(
        a,
        table,
        "A.svelte",
        globalSubjects("<style>:global(.other) { }</style>"),
      ),
    ).not.toBeNull();
    expect(
      lowerMarkup(
        a,
        table,
        "A.svelte",
        globalSubjects("<style>:global { .flex.gap-2 { margin: 0 } }</style>"),
      ),
    ).toBeNull();
  });

  it("leaves boxes alone when a stack can't match them frame for frame", () => {
    for (const source of markup.slice(1))
      expect(lowerMarkup(source, table)).toBeNull();
  });
});

describe("box style tags", () => {
  it("names every tag the Swift host reads with the number the encoder writes", () => {
    const swift = readFileSync(
      path.resolve(import.meta.dirname, "../Sources/SvelteNative/BoxTag.swift"),
      "utf8",
    );
    let count = 0;
    for (const [, name = "", tag] of swift.matchAll(
      /static let (\w+): Double = (\d+)/g,
    )) {
      count += 1;
      const property = name.replaceAll(
        /[A-Z]/g,
        (letter) => `-${letter.toLowerCase()}`,
      );
      expect({ property, tag: Number(tag) }).toEqual({
        property,
        tag: TAG_OF.get(property)?.tag,
      });
    }
    expect(count).toBeGreaterThan(0);
  });
});
