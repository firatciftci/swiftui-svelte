import type { Locator, Page } from "playwright/test";
import { expect, test } from "playwright/test";

test.use({ timezoneId: "UTC", locale: "en-US", colorScheme: "light" });

async function open(page: Page): Promise<void> {
  await page.goto("/charts");
  await page.locator("html[data-hydrated]").waitFor({ state: "attached" });
}

function marks(chart: Locator, kind: string): Locator {
  return chart.locator(`svg path[data-mark="${kind}"]`);
}

async function tickTexts(chart: Locator): Promise<Array<string>> {
  return chart.locator("svg text.sn-chart-tick").allTextContents();
}

async function styles(
  locator: Locator,
  property: "fill" | "stroke",
): Promise<Array<string>> {
  return locator.evaluateAll(
    (elements, name) =>
      elements.map((element) => getComputedStyle(element)[name]),
    property,
  );
}

async function xOrder(
  chart: Locator,
  names: Array<string>,
): Promise<Array<string>> {
  const labels = chart.locator("svg text.sn-chart-tick");
  const found = await labels.evaluateAll((elements) =>
    elements.map((element) => ({
      text: element.textContent,
      x: Number(element.getAttribute("x")),
    })),
  );
  return found
    .filter((label) => names.includes(label.text))
    .toSorted((a, b) => a.x - b.x)
    .map((label) => label.text);
}

test.describe("charts", () => {
  test("each mark type draws as SVG with scales, axes, and colors", async ({
    page,
  }) => {
    await open(page);
    const bars = page.getByTestId("bars");
    await expect(marks(bars, "barmark")).toHaveCount(6);
    expect(await styles(marks(bars, "barmark"), "fill")).toEqual([
      "rgb(48, 176, 199)",
      "rgb(255, 0, 255)",
      "rgb(48, 176, 199)",
      "rgb(255, 0, 255)",
      "rgb(48, 176, 199)",
      "rgb(255, 0, 255)",
    ]);
    expect(await styles(marks(bars, "rulemark"), "stroke")).toEqual([
      "rgb(255, 59, 48)",
    ]);
    expect(await tickTexts(bars)).toEqual(
      expect.arrayContaining([
        "0",
        "20",
        "40",
        "60",
        "80",
        "Jan",
        "Feb",
        "Mar",
      ]),
    );
    await expect(bars.locator("text.sn-chart-title")).toHaveText("Sales");
    await expect(bars.locator("text.sn-chart-annotation")).toHaveText("Target");
    await expect(bars.locator(".sn-chart-grid").first()).toBeAttached();
    await expect(bars.locator(".sn-chart-legend li")).toHaveText([
      "North",
      "South",
    ]);
    const first = await marks(bars, "barmark").first().boundingBox();
    const second = await marks(bars, "barmark").nth(1).boundingBox();
    expect(second?.y ?? 0).toBeLessThan(first?.y ?? 0);
    expect(Math.round(second?.x ?? 0)).toBe(Math.round(first?.x ?? 1));

    const lines = page.getByTestId("lines");
    await expect(lines.locator(".sn-chart-figure")).toHaveAttribute(
      "data-legend",
      "top",
    );
    await expect(marks(lines, "linemark")).toHaveCount(6);
    const strokes = lines.locator('path[data-mark="linemark"][stroke-width]');
    expect(
      await strokes.evaluateAll((elements) =>
        elements.map((element) => element.getAttribute("stroke-width")),
      ),
    ).toEqual(["2", "0", "0", "0", "0", "4"]);
    expect(await styles(marks(lines, "linemark").last(), "fill")).toEqual([
      "none",
    ]);
    await expect(lines.locator("text.sn-chart-title")).toHaveText("Day");

    const points = page.getByTestId("points");
    expect(await styles(marks(points, "pointmark"), "fill")).toEqual([
      "rgb(175, 82, 222)",
      "none",
    ]);
    expect(await styles(marks(points, "pointmark").nth(1), "stroke")).toEqual([
      "rgb(255, 149, 0)",
    ]);
    await expect(points.locator("text.sn-chart-annotation")).toHaveText("Peak");

    const areas = page.getByTestId("areas");
    expect(await styles(marks(areas, "areamark"), "fill")).toEqual([
      "rgb(0, 122, 255)",
      "rgb(52, 199, 89)",
    ]);
    expect(await tickTexts(areas)).toEqual(
      expect.arrayContaining(["Mar 1", "Mar 2", "Mar 3"]),
    );

    const horizontal = page.getByTestId("horizontal");
    const tea = await marks(horizontal, "barmark").nth(0).boundingBox();
    const coffee = await marks(horizontal, "barmark").nth(1).boundingBox();
    expect((tea?.width ?? 0) / (coffee?.width ?? 1)).toBeCloseTo(8 / 5, 1);
    expect(tea?.y ?? 0).toBeLessThan(coffee?.y ?? 0);

    const pie = page.getByTestId("pie");
    expect(await styles(marks(pie, "sectormark"), "fill")).toEqual([
      "rgb(0, 122, 255)",
      "rgb(52, 199, 89)",
    ]);
    await expect(pie.locator("text.sn-chart-sector")).toHaveText("Rent");
    await expect(pie.locator("text.sn-chart-tick")).toHaveCount(0);
  });

  test("the accessibility tree gets a summary and the data", async ({
    page,
  }) => {
    await open(page);
    const summary =
      "Bar chart. 2 series: North and South. X axis: Jan to Mar. Y axis, Sales: 0 to 80.";
    await expect(page.getByRole("img", { name: summary })).toBeVisible();
    const table = page.getByRole("table", { name: summary });
    await expect(table.getByRole("columnheader")).toHaveText([
      "Series",
      "X",
      "Sales",
      "Label",
    ]);
    await expect(table.getByRole("row").nth(1)).toHaveText(/North\s*Jan\s*30/);
    await expect(table.getByRole("row")).toHaveCount(8);
    await expect(
      page.getByRole("img", { name: "Pie chart. 2 slices: Rent and Food." }),
    ).toBeVisible();
    await expect(
      page.getByRole("table", { name: "Pie chart. 2 slices: Rent and Food." }),
    ).toContainText("75%");
    await expect(
      page.getByRole("img", {
        name: /^Area chart\. 2 series: Calls and Mail\. X axis: Mar 1, 2026 to Mar 3, 2026\./,
      }),
    ).toBeVisible();
    await expect(
      page.getByRole("img", { name: "Chart with no data." }),
    ).toBeVisible();
    const snapshot = await page.getByTestId("bars").ariaSnapshot();
    expect(snapshot).not.toContain("Jan\n");
    expect(snapshot).toContain(`img "${summary}"`);
  });

  test("marks follow data that changes after mount", async ({ page }) => {
    await open(page);
    const bars = page.getByTestId("bars");
    await page.getByTestId("append").click();
    await expect(marks(bars, "barmark")).toHaveCount(8);
    expect(await tickTexts(bars)).toEqual(
      expect.arrayContaining(["Apr", "160"]),
    );
    await page.getByTestId("remove").click();
    await page.getByTestId("remove").click();
    await expect(marks(bars, "barmark")).toHaveCount(4);
    expect(await xOrder(bars, ["Jan", "Feb", "Mar"])).toEqual(["Jan", "Feb"]);
    await page.getByTestId("replace").click();
    await expect(marks(bars, "barmark")).toHaveCount(4);
    expect(await xOrder(bars, ["Jan", "Q1", "Q2"])).toEqual(["Q1", "Q2"]);
    await page.getByTestId("reverse").click();
    await expect
      .poll(async () => xOrder(bars, ["Q1", "Q2"]))
      .toEqual(["Q2", "Q1"]);
    await page.getByTestId("domain").click();
    await expect(
      bars.locator("text.sn-chart-tick", { hasText: "400" }),
    ).toHaveCount(1);
    const wide = await marks(bars, "barmark").first().boundingBox();
    await page.getByTestId("narrow").click();
    await expect
      .poll(async () => {
        const box = await marks(bars, "barmark").first().boundingBox();
        return box?.width ?? 0;
      })
      .toBeLessThan((wide?.width ?? 0) * 0.7);
  });

  test("pointing at a chart reports the x value and the slice", async ({
    page,
  }) => {
    await open(page);
    const bar = await marks(page.getByTestId("bars"), "barmark")
      .nth(2)
      .boundingBox();
    await page.mouse.move((bar?.x ?? 0) + 4, (bar?.y ?? 0) + 4);
    await expect(page.getByTestId("picked")).toHaveText("Feb");
    await page.mouse.move(1, 1);
    await expect(page.getByTestId("picked")).toHaveText("none");
    await page.getByTestId("pie").scrollIntoViewIfNeeded();
    const rent = await marks(page.getByTestId("pie"), "sectormark")
      .first()
      .boundingBox();
    await page.mouse.move(
      (rent?.x ?? 0) + (rent?.width ?? 0) - 6,
      (rent?.y ?? 0) + (rent?.height ?? 0) / 2,
    );
    await expect(page.getByTestId("slice")).toHaveText("Rent");
  });

  test("hostile values draw nothing harmful", async ({ page }) => {
    await open(page);
    const hostile = page.getByTestId("hostile");
    const markup = '<img src="x" onerror="globalThis.chartAttack = true">';
    await expect(marks(hostile, "barmark")).toHaveCount(2);
    await expect(marks(hostile, "rulemark")).toHaveCount(1);
    await expect(hostile.locator("img")).toHaveCount(0);
    expect(
      await page.evaluate((): unknown =>
        Reflect.get(globalThis, "chartAttack"),
      ),
    ).toBeUndefined();
    await expect(
      hostile.locator("text.sn-chart-annotation").first(),
    ).toHaveText(markup);
    await expect(hostile.locator(".sn-chart-legend li")).toHaveText([markup]);
    const paths = await hostile
      .locator("svg path")
      .evaluateAll((elements) =>
        elements.map((element) => element.getAttribute("d") ?? ""),
      );
    for (const d of paths) expect(d).toMatch(/^[\d\s,.MLHVACZae+-]*$/);
    const inline = await hostile
      .locator("[style]")
      .evaluateAll((elements) =>
        elements.map((element) => element.getAttribute("style") ?? ""),
      );
    for (const style of inline) expect(style).not.toMatch(/url\(|javascript/);
    expect(await styles(marks(hostile, "barmark"), "fill")).toEqual([
      "rgb(0, 122, 255)",
      "rgb(0, 122, 255)",
    ]);
    await expect(
      page.getByRole("table", { name: /^Bar chart\./ }).last(),
    ).toContainText(markup);
    await expect(marks(page.getByTestId("empty"), "barmark")).toHaveCount(0);
  });

  test("the server renders the chart the browser hydrates", async ({
    page,
  }) => {
    await page.addInitScript(() => {
      let removed = 0;
      Object.assign(globalThis, { removedCharts: 0 });
      new MutationObserver((records) => {
        for (const record of records)
          for (const node of record.removedNodes)
            if (
              node instanceof Element &&
              (node.matches(".sn-chart") ||
                node.querySelector(".sn-chart") != null)
            )
              Object.assign(globalThis, { removedCharts: (removed += 1) });
      }).observe(document, { childList: true, subtree: true });
    });
    await open(page);
    await expect(marks(page.getByTestId("bars"), "barmark")).toHaveCount(6);
    expect(
      await page.evaluate((): unknown =>
        Reflect.get(globalThis, "removedCharts"),
      ),
    ).toBe(0);
  });
});

test.describe("charts without JavaScript", () => {
  test.use({ javaScriptEnabled: false });

  test("show the same chart, summary, and data", async ({ page }) => {
    await page.goto("/charts");
    const bars = page.getByTestId("bars");
    await expect(bars.locator("svg")).toHaveAttribute("viewBox", "0 0 400 200");
    await expect(marks(bars, "barmark")).toHaveCount(6);
    expect(await styles(marks(bars, "barmark").first(), "fill")).toEqual([
      "rgb(48, 176, 199)",
    ]);
    await expect(
      page.getByRole("img", {
        name: "Bar chart. 2 series: North and South. X axis: Jan to Mar. Y axis, Sales: 0 to 80.",
      }),
    ).toBeVisible();
    await expect(marks(page.getByTestId("pie"), "sectormark")).toHaveCount(2);
    await expect(marks(page.getByTestId("lines"), "linemark")).toHaveCount(6);
    await expect(
      page
        .getByRole("table", { name: /^Bar chart\. 2 series/ })
        .getByRole("row"),
    ).toHaveCount(8);
  });
});
