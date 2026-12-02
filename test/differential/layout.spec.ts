import type { Browser } from "playwright";
import { readFileSync } from "node:fs";
import path from "node:path";
import { chromium } from "playwright";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import type { LayoutRecord } from "./layout-harness.ts";
import { LAYOUT_FIXTURES } from "./layout-fixtures.ts";
import { renderFixtures } from "./layout-harness.ts";

const COMMITTED = path.resolve(
  import.meta.dirname,
  "../../Tests/SvelteNativeTests/Fixtures/layout-differential.json",
);

const TOLERANCE = 0.5;

describe("layout fixtures against live Chromium", () => {
  let browser: Browser;
  let live: Array<LayoutRecord> = [];
  const committed = JSON.parse(readFileSync(COMMITTED, "utf8")) as {
    version: number;
    fixtures: Array<LayoutRecord>;
  };

  beforeAll(async () => {
    browser = await chromium.launch();
    live = await renderFixtures(LAYOUT_FIXTURES, browser);
  }, 180_000);

  afterAll(async () => {
    await browser.close();
  });

  it("commits at least 60 fixtures across flex, grid, and lowered", () => {
    expect(committed.version).toBe(1);
    expect(committed.fixtures.length).toBeGreaterThanOrEqual(60);
    const categories = new Set(
      committed.fixtures.map((fixture) => fixture.category),
    );
    expect([...categories].toSorted((a, b) => a.localeCompare(b))).toEqual([
      "flex",
      "grid",
      "lowered",
    ]);
  });

  it("has the same fixture names as the committed JSON", () => {
    expect(committed.fixtures.map((fixture) => fixture.name)).toEqual(
      live.map((fixture) => fixture.name),
    );
  });

  it.each(LAYOUT_FIXTURES.map((fixture) => fixture.name))("%s", (name) => {
    const expected = committed.fixtures.find(
      (fixture) => fixture.name === name,
    );
    const actual = live.find((fixture) => fixture.name === name);
    expect(
      expected,
      `${name} is missing from the committed JSON`,
    ).toBeDefined();
    expect(actual).toBeDefined();
    if (expected == null || actual == null) return;
    expect(actual.frames.length).toBe(expected.frames.length);
    for (const [index, frame] of expected.frames.entries()) {
      const found = actual.frames[index];
      expect(found, `${name} child ${String(index)}`).toBeDefined();
      if (found == null) continue;
      for (const key of ["x", "y", "width", "height"] as const)
        expect(
          Math.abs(found[key] - frame[key]),
          `${name} child ${String(index)} ${key}`,
        ).toBeLessThanOrEqual(TOLERANCE);
    }
  });
});
