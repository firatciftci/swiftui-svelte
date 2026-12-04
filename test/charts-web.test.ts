import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import type { ChartEntry, Environment } from "../packages/charts/web/chart.ts";
import { charts } from "../packages/charts/web.js";
import {
  layoutChart,
  plotValue,
  sectorSelection,
  xSelection,
} from "../packages/charts/web/chart.ts";
import {
  curve,
  niceDomain,
  scaleLinear,
  ticks,
  tickStep,
  timeTicks,
} from "../packages/charts/web/scale.ts";
import { colorOf } from "../src/dom/modifiers.ts";

const environment: Environment = {
  isUtc: true,
  locale: "en-US",
  color: colorOf,
};
const size = { width: 400, height: 200 };

function entry(kind: string, attributes: Record<string, unknown>): ChartEntry {
  return { kind, attributes, anchor: null };
}

describe("chart scales", () => {
  it("picks steps of 1, 2, or 5 times a power of ten", () => {
    expect(tickStep(0, 111, 5)).toBe(20);
    expect(tickStep(0, 1, 5)).toBe(0.2);
    expect(tickStep(0, 25_000, 5)).toBe(5000);
    expect(tickStep(0, 0.003, 3)).toBe(0.001);
  });

  it("widens the domain to whole ticks", () => {
    expect(niceDomain([0, 111], 5)).toEqual([0, 120]);
    expect(niceDomain([-7, 33], 4)).toEqual([-10, 40]);
    expect(niceDomain([0.12, 0.88], 5)).toEqual([0, 1]);
    expect(niceDomain([-1e308, 1e308], 5)).toEqual([-1e308, 1e308]);
  });

  it("lists ticks without floating point noise", () => {
    expect(ticks(0, 120, 5)).toEqual([0, 20, 40, 60, 80, 100, 120]);
    expect(ticks(0, 1, 5)).toEqual([0, 0.2, 0.4, 0.6, 0.8, 1]);
    expect(ticks(0.1, 0.3, 2)).toEqual([0.1, 0.2, 0.3]);
    expect(ticks(5, 5, 5)).toEqual([]);
    expect(ticks(0, Infinity, 5)).toEqual([]);
    expect(ticks(0, 1e308, 5)).toHaveLength(6);
  });

  it("maps values linearly without overflowing on huge domains", () => {
    expect(scaleLinear(60, [0, 120], [200, 0])).toBe(100);
    expect(scaleLinear(0, [-1.7e308, 1.7e308], [0, 100])).toBe(50);
  });

  it("puts date ticks on calendar boundaries", () => {
    const start = Date.UTC(2026, 10, 23);
    const stop = Date.UTC(2026, 10, 29);
    const daily = timeTicks(start, stop, 7, true);
    expect(daily.unit).toBe("day");
    expect(daily.ticks).toHaveLength(7);
    const months = timeTicks(
      Date.UTC(2026, 0, 15),
      Date.UTC(2026, 11, 15),
      5,
      true,
    );
    expect(months.unit).toBe("month");
    expect(months.ticks.map((time) => new Date(time).getUTCDate())).toEqual(
      months.ticks.map(() => 1),
    );
    const years = timeTicks(
      Date.UTC(1990, 0, 1),
      Date.UTC(2030, 0, 1),
      5,
      true,
    );
    expect(years.unit).toBe("year");
    expect(years.ticks.map((time) => new Date(time).getUTCFullYear())).toEqual([
      1990, 2000, 2010, 2020, 2030,
    ]);
    expect(timeTicks(start, stop, 40, true, 86_400_000).unit).toBe("day");
  });

  it("draws each interpolation through its points", () => {
    const points = [
      [0, 10],
      [10, 0],
      [20, 10],
    ] as const;
    expect(curve(points, "linear")).toBe("M0,10L10,0L20,10");
    expect(curve(points, "stepStart")).toBe(
      "M0,10L0,10L0,0L10,0L10,0L10,10L20,10",
    );
    expect(curve(points, "stepEnd")).toBe(
      "M0,10L10,10L10,0L10,0L20,0L20,10L20,10",
    );
    for (const interpolation of [
      "catmullRom",
      "cardinal",
      "monotone",
    ] as const) {
      const d = curve(points, interpolation);
      expect(d).toMatch(/^M0,10C[\d.,-]+,10,0C[\d.,-]+,20,10$/);
    }
    expect(curve([], "linear")).toBe("");
  });
});

describe("chart values", () => {
  it("reads numbers, categories, and dates as Swift Charts does", () => {
    expect(plotValue(4, true)).toEqual({ kind: "number", value: 4 });
    expect(plotValue("Jan", true)).toEqual({ kind: "category", value: "Jan" });
    expect(plotValue("2026-11-29T12:30:00.000Z", true)).toEqual({
      kind: "date",
      value: Date.UTC(2026, 10, 29, 12, 30),
    });
    expect(plotValue("2026-11-29", true)).toEqual({
      kind: "date",
      value: Date.UTC(2026, 10, 29),
    });
    expect(plotValue("2026-02-30", true)).toEqual({
      kind: "category",
      value: "2026-02-30",
    });
    expect(plotValue("1-2 years", true)?.kind).toBe("category");
    expect(plotValue(NaN, true)).toBeNull();
    expect(plotValue(true, true)).toBeNull();
    expect(plotValue(new Date(NaN), true)).toBeNull();
  });
});

describe("chart layout", () => {
  it("stacks bars by series and fits the axis to the piles", () => {
    const layout = layoutChart(
      [
        entry("barmark", { x: "Jan", y: 70, series: "North" }),
        entry("barmark", { x: "Jan", y: 41, series: "South" }),
        entry("barmark", { x: "Feb", y: 20, series: "North" }),
      ],
      { colors: { South: "orange" } },
      size,
      environment,
    );
    expect(layout.paths).toHaveLength(3);
    expect(layout.paths.map((path) => path.fill)).toEqual([
      "light-dark(#007aff, #0a84ff)",
      "light-dark(#ff9500, #ff9f0a)",
      "light-dark(#007aff, #0a84ff)",
    ]);
    expect(layout.legend.map((item) => item.name)).toEqual(["North", "South"]);
    expect(
      layout.labels
        .filter((label) => label.role === "tick")
        .map((label) => label.text),
    ).toContain("120");
    expect(layout.summary).toBe(
      "Bar chart. 2 series: North and South. X axis: Jan to Feb. Y axis: 0 to 120.",
    );
    expect(layout.table.rows).toEqual([
      ["North", "Jan", "70"],
      ["South", "Jan", "41"],
      ["North", "Feb", "20"],
    ]);
  });

  it("skips marks it can't plot and says why, as the native chart does", () => {
    const layout = layoutChart(
      [
        entry("barmark", { x: "Jan", y: 3 }),
        entry("linemark", { x: "Feb" }),
        entry("pointmark", { x: true, y: 1 }),
        entry("rulemark", { label: "Nothing" }),
        entry("barmark", { x: 2, y: 3 }),
        entry("areamark", { x: "Mar", y: 1, interpolation: "wiggly" }),
        entry("barmark", { x: "Apr", y: NaN }),
        entry("sectormark", { angle: 3 }),
      ],
      { xdomain: [5, 5] },
      size,
      environment,
    );
    expect(layout.problems).toEqual([
      "<linemark> needs both x and y, so the chart skips it.",
      "<pointmark>'s x should be a number, a string, or a date, so the chart skips the mark.",
      "<rulemark> needs an x for a vertical line or a y for a horizontal one, so the chart skips it.",
      "<barmark>'s x is a number, but the chart's x axis already shows category values, and one axis can't mix them. The chart skips the mark.",
      "<areamark>'s interpolation should be one of linear, catmullRom, cardinal, monotone, stepStart, stepCenter, stepEnd, so the chart skips the mark.",
      "<barmark>'s y should be a number, a string, or a date, so the chart skips the mark.",
      "<sectormark> draws a pie, so it can't share a <chart> with marks on x and y axes. The chart skips it.",
      "<chart>'s xdomain should be [lowest, highest], so the axis keeps its automatic range.",
    ]);
    expect(layout.paths).toHaveLength(1);
  });

  it("uses a given domain and keeps every coordinate finite", () => {
    const layout = layoutChart(
      [
        entry("barmark", { x: "A", y: 1e308, label: "<b>huge</b>" }),
        entry("barmark", { x: "A", y: 1e308 }),
        entry("rulemark", { y: -1e308, linewidth: Infinity }),
        entry("linemark", { x: "B", y: 5, color: "red; background: url(x)" }),
      ],
      { ydomain: [0, 400] },
      size,
      environment,
    );
    for (const path of layout.paths) {
      expect(path.d).not.toMatch(/NaN|Infinity/);
      expect(Number.isFinite(path.width)).toBe(true);
    }
    expect(layout.paths.at(-1)?.stroke).toBe("light-dark(#007aff, #0a84ff)");
    expect(layout.labels.some((label) => label.text === "<b>huge</b>")).toBe(
      true,
    );
    expect(
      layout.labels
        .filter((label) => label.role === "tick")
        .map((label) => label.text),
    ).toContain("400");
  });

  it("describes an empty chart", () => {
    const layout = layoutChart([], {}, size, environment);
    expect(layout.paths).toEqual([]);
    expect(layout.summary).toBe("Chart with no data.");
  });

  it("finds the x value and the slice under a point", () => {
    const bars = layoutChart(
      [
        entry("barmark", { x: "Jan", y: 1 }),
        entry("barmark", { x: "Feb", y: 2 }),
      ],
      {},
      size,
      environment,
    );
    expect(xSelection(bars, 0)).toBe("Jan");
    expect(xSelection(bars, 399)).toBe("Feb");
    const steps = layoutChart(
      [
        entry("linemark", { x: "2026-11-23", y: 1 }),
        entry("linemark", { x: "2026-11-25", y: 2 }),
      ],
      {},
      size,
      environment,
    );
    expect(xSelection(steps, 0)).toBe("2026-11-23T00:00:00.000Z");
    const pie = layoutChart(
      [
        entry("sectormark", { angle: 30, series: "Rent" }),
        entry("sectormark", { angle: 10 }),
        entry("sectormark", { angle: 60, series: "Food" }),
      ],
      {},
      size,
      environment,
    );
    expect(sectorSelection(pie, [250, 100])).toBe("Rent");
    expect(sectorSelection(pie, [150, 100])).toBe("Food");
    expect(pie.summary).toBe("Pie chart. 2 slices: Rent and Food.");
    expect(pie.table.rows).toEqual([
      ["Rent", "30", "30%"],
      ["", "10", "10%"],
      ["Food", "60", "60%"],
    ]);
  });
});

describe("the charts add-on on the web", () => {
  it("declares the same attributes for each element as its types", () => {
    const types = readFileSync(
      path.join(import.meta.dirname, "../packages/charts/index.d.ts"),
      "utf8",
    ).replaceAll(/\/\*\*[\s\S]*?\*\//g, "");
    const keys = (name: string): Set<string> => {
      const match = new RegExp(
        String.raw`type ${name} =([^;]*?)\{([\s\S]*?)\};`,
      ).exec(types);
      const references = Array.from(
        (match?.[1] ?? "").matchAll(/(\w+)\s*&/g),
        (found) => found[1] ?? "",
      );
      const own = Array.from(
        (match?.[2] ?? "").matchAll(/\n\s+(\w+)\??:/g),
        (found) => found[1] ?? "",
      );
      return new Set([
        ...own,
        ...references.flatMap((reference) => [...keys(reference)]),
      ]);
    };
    const declared = new Map(
      Array.from(types.matchAll(/\n\s+(\w+): (\w+)(?:<[^;]*>)?;/g), (found) => [
        found[1] ?? "",
        found[2] ?? "",
      ]),
    );
    expect(charts.map((component) => component.name)).toEqual([
      "chart",
      "barmark",
      "linemark",
      "pointmark",
      "areamark",
      "rulemark",
      "sectormark",
    ]);
    for (const component of charts) {
      const type =
        component.name === "chart"
          ? "ChartAttributes"
          : (declared.get(component.name) ?? "");
      const events =
        component.name === "chart"
          ? [...keys("ChartEvents")].map((event) => `on${event}`)
          : [];
      expect(new Set(component.attributes), component.name).toEqual(
        new Set([...keys(type), ...events]),
      );
    }
  });
});
