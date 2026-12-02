import type { Browser } from "playwright";
import { mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import process from "node:process";
import { chromium } from "playwright";
import { compile } from "tailwindcss";
import type { Attributes } from "../../src/tailwind/runtime.ts";
import type { LayoutCategory, LayoutFixture, Size } from "./layout-fixtures.ts";
import { buildClassTable } from "../../src/tailwind/build.ts";
import { containerTag, NEUTRAL_STATE } from "../../src/tailwind/lower.ts";
import { resolveClasses } from "../../src/tailwind/runtime.ts";

type Frame = { x: number; y: number; width: number; height: number };

export type LayoutRecord = {
  name: string;
  category: LayoutCategory;
  container: { attrs: Attributes; width: number; height: number };
  children: Array<{ attrs: Attributes; content: Size | null }>;
  frames: Array<Frame>;
};

const ROOT_STYLE =
  "display:flex;flex-direction:column;align-items:flex-start;width:1000px;height:1000px";

function round(value: number): number {
  return Math.round(value * 100) / 100;
}

function classesOf(fixtures: ReadonlyArray<LayoutFixture>): Array<string> {
  const found = new Set<string>();
  for (const fixture of fixtures) {
    for (const token of fixture.container.classes.split(/\s+/))
      found.add(token);
    for (const child of fixture.children)
      for (const token of child.classes.split(/\s+/)) found.add(token);
  }
  found.delete("");
  return [...found];
}

function markupOf(fixtures: ReadonlyArray<LayoutFixture>): string {
  const lines = [];
  for (const fixture of fixtures) {
    lines.push(`<vstack class="${fixture.container.classes}"></vstack>`);
    for (const child of fixture.children)
      lines.push(`<vstack class="${child.classes}"></vstack>`);
  }
  return lines.join("\n");
}

function sizeStyle(width: number | null, height: number | null): string {
  const parts = [];
  if (width != null) parts.push(`width:${String(width)}px`);
  if (height != null) parts.push(`height:${String(height)}px`);
  return parts.join(";");
}

function pageOf(fixtures: ReadonlyArray<LayoutFixture>, css: string): string {
  const roots = fixtures
    .map((fixture) => {
      const children = fixture.children
        .map((child) => {
          const content =
            child.content == null
              ? ""
              : `<div style="${sizeStyle(child.content.width, child.content.height)}"></div>`;
          return `<div class="${child.classes}">${content}</div>`;
        })
        .join("");
      const container = `<div class="${fixture.container.classes}" style="${sizeStyle(fixture.container.width, fixture.container.height)}">${children}</div>`;
      return `<div class="root" style="${ROOT_STYLE}">${container}</div>`;
    })
    .join("\n");
  return `<!doctype html><html><head><meta charset="utf-8"><style id="tailwind">${css}</style></head><body>${roots}</body></html>`;
}

async function compiledCss(classes: Array<string>): Promise<string> {
  const compiler = await compile('@import "tailwindcss";', {
    base: process.cwd(),
    loadStylesheet: async (id, base) => {
      const { readFile } = await import("node:fs/promises");
      const { createRequire } = await import("node:module");
      const file = createRequire(path.join(base, "noop.js")).resolve(
        id === "tailwindcss" ? "tailwindcss/index.css" : id,
      );
      return {
        path: file,
        base: path.dirname(file),
        content: await readFile(file, "utf8"),
      };
    },
  });
  return compiler.build(classes);
}

type Measured = {
  container: { width: number; height: number };
  frames: Array<Frame>;
};

async function measure(
  browser: Browser,
  html: string,
  count: number,
): Promise<Array<Measured>> {
  const tab = await browser.newPage({
    viewport: { width: 1000, height: 1000 },
  });
  await tab.setContent(html);
  const measured = await tab.evaluate((total: number) => {
    const results: Array<{
      container: { width: number; height: number };
      frames: Array<{ x: number; y: number; width: number; height: number }>;
    }> = [];
    const roots = [...document.querySelectorAll(".root")];
    for (let index = 0; index < total; index++) {
      const root = roots[index];
      const container = root?.firstElementChild;
      if (container == null)
        throw new Error(`fixture ${String(index)} is missing`);
      const box = container.getBoundingClientRect();
      const frames = [...container.children].map((child) => {
        const rect = child.getBoundingClientRect();
        return {
          x: rect.left - box.left,
          y: rect.top - box.top,
          width: rect.width,
          height: rect.height,
        };
      });
      results.push({
        container: { width: box.width, height: box.height },
        frames,
      });
    }
    return results;
  }, count);
  await tab.close();
  return measured.map((result) => ({
    container: {
      width: round(result.container.width),
      height: round(result.container.height),
    },
    frames: result.frames.map((frame) => ({
      x: round(frame.x),
      y: round(frame.y),
      width: round(frame.width),
      height: round(frame.height),
    })),
  }));
}

export async function renderFixtures(
  fixtures: ReadonlyArray<LayoutFixture>,
  browser?: Browser,
): Promise<Array<LayoutRecord>> {
  const dir = mkdtempSync(path.join(tmpdir(), "sveltenative-layout-"));
  writeFileSync(path.join(dir, "app.css"), '@import "tailwindcss";\n');
  writeFileSync(path.join(dir, "Layouts.svelte"), markupOf(fixtures));
  const { table } = await buildClassTable({
    root: process.cwd(),
    css: path.join(dir, "app.css"),
    sources: [dir],
    fonts: {},
  });
  const parsed = structuredClone(table);
  const css = await compiledCss(classesOf(fixtures));
  const owned = browser ?? (await chromium.launch());
  let measured: Array<Measured>;
  try {
    measured = await measure(owned, pageOf(fixtures, css), fixtures.length);
  } finally {
    if (browser == null) await owned.close();
  }
  return fixtures.map((fixture, index) => {
    const containerClasses = fixture.container.classes;
    const containerAttrs = resolveClasses(
      parsed,
      containerTag(parsed, containerClasses, NEUTRAL_STATE),
      containerClasses,
      NEUTRAL_STATE,
    ).attrs;
    if (
      containerAttrs.width !== undefined ||
      containerAttrs.height !== undefined
    )
      throw new Error(
        `${fixture.name}: container classes set a size; use container.width and container.height`,
      );
    const result = measured[index];
    if (result == null) throw new Error(`${fixture.name} was not measured`);
    return {
      name: fixture.name,
      category: fixture.category,
      container: {
        attrs: containerAttrs,
        width: result.container.width,
        height: result.container.height,
      },
      children: fixture.children.map((child) => ({
        attrs: resolveClasses(parsed, "vstack", child.classes, NEUTRAL_STATE)
          .attrs,
        content: child.content ?? null,
      })),
      frames: result.frames,
    };
  });
}
