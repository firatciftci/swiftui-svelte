import type { Browser } from "playwright";
import { mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import { readFile } from "node:fs/promises";
import { createRequire } from "node:module";
import { tmpdir } from "node:os";
import path from "node:path";
import { compile } from "tailwindcss";
import type { State } from "../../src/tailwind/runtime.ts";
import type { LayoutFixture, LayoutNode } from "./fixtures.ts";
import { buildClassTable } from "../../src/tailwind/build.ts";
import { resolveClasses } from "../../src/tailwind/runtime.ts";

export type Frame = [number, number, number, number];

export type ResolvedNode = {
  id: number;
  tag: string;
  text?: string;
  attributes: Record<string, unknown>;
  children: Array<ResolvedNode>;
};

export type ResolvedFixture = Omit<LayoutFixture, "root"> & {
  root: ResolvedNode;
  frames?: Record<string, Frame>;
};

const root = path.resolve(import.meta.dirname, "../..");
export const AHEM = path.join(root, "Tests/SvelteNativeTests/Fixtures/Ahem.ttf");
export const OUTPUT = path.join(root, "Tests/SvelteNativeTests/Fixtures/layout-differential.json");

const STATE: State = {
  dark: false,
  width: 390,
  height: 844,
  reduceMotion: false,
  rtl: false,
  disabled: false,
  platform: "ios",
  idiom: "phone",
  increaseContrast: false,
  insets: { top: 0, right: 0, bottom: 0, left: 0 },
  pixelRatio: 3,
  fontScale: 1,
  containers: {},
};

function walk(node: LayoutNode, visit: (node: LayoutNode) => void): void {
  visit(node);
  for (const child of node.children ?? []) walk(child, visit);
}

function classesOf(fixtures: Array<LayoutFixture>): Array<string> {
  const classes = new Set<string>();
  for (const fixture of fixtures)
    walk(fixture.root, (node) => {
      for (const name of (node.classes ?? "").split(/\s+/)) if (name !== "") classes.add(name);
    });
  return [...classes];
}

export async function resolveFixtures(fixtures: Array<LayoutFixture>): Promise<Array<ResolvedFixture>> {
  const dir = mkdtempSync(path.join(tmpdir(), "sveltenative-layout-"));
  writeFileSync(path.join(dir, "app.css"), '@import "tailwindcss";\n');
  const tags = fixtures.flatMap((fixture) => {
    const lines: Array<string> = [];
    walk(fixture.root, (node) => lines.push(`<${node.tag ?? "div"} class="${node.classes ?? ""}"></${node.tag ?? "div"}>`));
    return lines;
  });
  writeFileSync(path.join(dir, "Fixtures.svelte"), tags.join("\n"));
  const { table } = await buildClassTable({
    root,
    css: path.join(dir, "app.css"),
    sources: [dir],
    fonts: {},
  });
  return fixtures.map((fixture) => {
    let next = 0;
    const resolve = (node: LayoutNode): ResolvedNode => {
      const tag = node.tag ?? "div";
      const classes = node.classes ?? "";
      const state = { ...STATE, rtl: fixture.isRightToLeft === true };
      return {
        id: ++next,
        tag,
        text: node.text,
        attributes: classes === "" ? {} : resolveClasses(table, tag, classes, state).attrs,
        children: (node.children ?? []).map(resolve),
      };
    };
    return { ...fixture, root: resolve(fixture.root) };
  });
}

function markup(node: LayoutNode, ids: { next: number }): string {
  const id = ++ids.next;
  const children = node.text ?? (node.children ?? []).map((child) => markup(child, ids)).join("");
  return `<div data-id="${String(id)}" class="${node.classes ?? ""}">${children}</div>`;
}

async function stylesheet(fixtures: Array<LayoutFixture>): Promise<string> {
  const compiler = await compile('@import "tailwindcss";', {
    base: root,
    loadStylesheet: async (id, base) => {
      const file = createRequire(path.join(base, "noop.js")).resolve(id === "tailwindcss" ? "tailwindcss/index.css" : id);
      return { path: file, base: path.dirname(file), content: await readFile(file, "utf8") };
    },
  });
  return compiler.build(classesOf(fixtures));
}

export async function measureFixtures(browser: Browser, fixtures: Array<ResolvedFixture>, sources: Array<LayoutFixture>): Promise<Array<ResolvedFixture>> {
  const css = await stylesheet(sources);
  const font = readFileSync(AHEM).toString("base64");
  const page = await browser.newPage();
  const measured: Array<ResolvedFixture> = [];
  for (const [index, fixture] of fixtures.entries()) {
    const source = sources[index];
    if (source == null) continue;
    const height = fixture.height == null ? "" : `height:${String(fixture.height)}px;`;
    await page.setContent(`<!doctype html><html><head><style>${css}
@font-face { font-family: Ahem; src: url(data:font/ttf;base64,${font}); }
body { margin: 0; }
#root { font: 10px/1 Ahem; width: ${String(fixture.width)}px; ${height} }
</style></head><body><div id="root" dir="${fixture.isRightToLeft === true ? "rtl" : "ltr"}">${markup(source.root, { next: 0 })}</div></body></html>`);
    await page.evaluate(async () => document.fonts.ready);
    const frames = await page.evaluate(() => {
      const origin = document.querySelector('[data-id="1"]')?.getBoundingClientRect();
      const result: Record<string, [number, number, number, number]> = {};
      for (const element of document.querySelectorAll("[data-id]")) {
        const rect = element.getBoundingClientRect();
        const round = (value: number): number => Math.round(value * 100) / 100;
        result[element.getAttribute("data-id") ?? ""] = [
          round(rect.x - (origin?.x ?? 0)),
          round(rect.y - (origin?.y ?? 0)),
          round(rect.width),
          round(rect.height),
        ];
      }
      return result;
    });
    measured.push({ ...fixture, frames });
  }
  await page.close();
  return measured;
}
