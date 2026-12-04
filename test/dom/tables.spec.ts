import type { Locator, Page } from "playwright/test";
import { expect, test } from "playwright/test";

async function openTables(page: Page): Promise<void> {
  await page.goto("/tables");
  await page.locator("html[data-hydrated]").waitFor({ state: "attached" });
}

function files(page: Page): Locator {
  return page.getByTestId("files").getByRole("grid");
}

function fileRow(page: Page, name: string): Locator {
  return files(page).getByRole("row").filter({ hasText: name });
}

function tasks(page: Page): Locator {
  return page.getByTestId("tasks").getByRole("grid");
}

function task(page: Page, name: string): Locator {
  return tasks(page).getByRole("row").filter({ hasText: name });
}

async function bodyRows(table: Locator): Promise<Array<string>> {
  return table
    .locator("tbody > tr")
    .evaluateAll((rows) =>
      rows.map((row) => row.querySelector("td")?.textContent.trim() ?? ""),
    );
}

test.describe("a table without JavaScript", () => {
  test.use({ javaScriptEnabled: false });

  test("the server renders a table with headers, rows, and cells", async ({
    page,
  }) => {
    await page.goto("/tables");
    const cities = page.getByTestId("cities").getByRole("table");
    await expect(cities.getByRole("columnheader")).toHaveText([
      "City",
      "Country",
      "Population",
    ]);
    await expect(cities.getByRole("row")).toHaveCount(3);
    await expect(
      cities.getByRole("row", { name: "Tokyo" }).getByRole("cell"),
    ).toHaveText(["Tokyo", "Japan", "37.1M"]);
    const grid = files(page);
    await expect(
      grid.getByRole("columnheader", { name: "Name" }),
    ).toHaveAttribute("aria-sort", "ascending");
    await expect(grid.getByRole("gridcell").first()).toHaveText(
      "Budget.numbers",
    );
  });
});

test.describe("sn-table", () => {
  test("reads as a table with column headers, rows, and cells", async ({
    page,
  }) => {
    await openTables(page);
    const cities = page.getByTestId("cities").getByRole("table");
    await expect(cities.getByRole("columnheader")).toHaveText([
      "City",
      "Country",
      "Population",
    ]);
    await expect(cities.locator("thead")).toHaveCount(1);
    await expect(cities.locator("tbody > tr")).toHaveCount(2);
    await expect(
      cities.getByRole("row", { name: "Delhi" }).getByRole("cell"),
    ).toHaveText(["Delhi", "India", "33.8M"]);
    await expect(files(page)).not.toHaveAttribute("aria-multiselectable");
    await expect(files(page).getByRole("columnheader")).toHaveText([
      "Name",
      "Kind",
      "Size",
    ]);
    await expect(fileRow(page, "Notes.txt").getByRole("gridcell")).toHaveText([
      "Notes.txt",
      "Text",
      "2 KB",
    ]);
    await expect(tasks(page)).toHaveAttribute("aria-multiselectable", "true");
  });

  test("clicking a header sorts and calls onsortchange", async ({ page }) => {
    await openTables(page);
    const grid = files(page);
    const name = grid.getByRole("columnheader", { name: "Name" });
    const size = grid.getByRole("columnheader", { name: "Size" });
    await expect(name).toHaveAttribute("aria-sort", "ascending");
    await expect(size).not.toHaveAttribute("aria-sort");
    await size.getByRole("button").click();
    await expect(size).toHaveAttribute("aria-sort", "ascending");
    await expect(name).not.toHaveAttribute("aria-sort");
    await expect(page.getByTestId("files-status")).toContainText(
      "sort: size forward, first: Notes.txt",
    );
    await size.getByRole("button").click();
    await expect(size).toHaveAttribute("aria-sort", "descending");
    await expect(page.getByTestId("files-status")).toContainText(
      "sort: size reverse, first: Trip.key",
    );
    await expect(page.getByTestId("files-events")).toHaveText(
      "sort size forward; sort size reverse",
    );
    expect(await bodyRows(grid)).toEqual([
      "Trip.key",
      "Budget.numbers",
      "Notes.txt",
    ]);
  });

  test("sorting again after rows change", async ({ page }) => {
    await openTables(page);
    const grid = files(page);
    const size = grid.getByRole("columnheader", { name: "Size" });
    await size.getByRole("button").click();
    await page.getByTestId("add-file").click();
    expect(await bodyRows(grid)).toEqual([
      "Notes.txt",
      "Budget.numbers",
      "Atlas.pdf",
      "Trip.key",
    ]);
    await expect(size).toHaveAttribute("aria-sort", "ascending");
    await size.getByRole("button").click();
    expect(await bodyRows(grid)).toEqual([
      "Trip.key",
      "Atlas.pdf",
      "Budget.numbers",
      "Notes.txt",
    ]);
    await page.getByTestId("remove-file").click();
    await grid
      .getByRole("columnheader", { name: "Name" })
      .getByRole("button")
      .click();
    expect(await bodyRows(grid)).toEqual([
      "Budget.numbers",
      "Notes.txt",
      "Trip.key",
    ]);
  });

  test("selection follows the row's tag through sorting and row changes", async ({
    page,
  }) => {
    await openTables(page);
    const grid = files(page);
    await fileRow(page, "Notes.txt").click();
    await expect(fileRow(page, "Notes.txt")).toHaveAttribute(
      "aria-selected",
      "true",
    );
    await expect(page.getByTestId("files-status")).toContainText(
      "Selected: Notes.txt",
    );
    await grid
      .getByRole("columnheader", { name: "Size" })
      .getByRole("button")
      .click();
    await page.getByTestId("add-file").click();
    await page.getByTestId("remove-budget").click();
    expect(await bodyRows(grid)).toEqual([
      "Notes.txt",
      "Atlas.pdf",
      "Trip.key",
    ]);
    await expect(grid.locator('tr[aria-selected="true"]')).toHaveText(
      /Notes\.txt/u,
    );
    await expect(grid.locator('tr[aria-selected="true"]')).toHaveCount(1);
    await expect(page.getByTestId("files-events")).toHaveText(
      "select Notes.txt; sort size forward",
    );
  });

  test("sort and selection set from outside update the table without events", async ({
    page,
  }) => {
    await openTables(page);
    const grid = files(page);
    await page.getByTestId("sort-size").click();
    await expect(
      grid.getByRole("columnheader", { name: "Size" }),
    ).toHaveAttribute("aria-sort", "descending");
    expect(await bodyRows(grid)).toEqual([
      "Trip.key",
      "Budget.numbers",
      "Notes.txt",
    ]);
    await page.getByTestId("select-trip").click();
    await expect(fileRow(page, "Trip.key")).toHaveAttribute(
      "aria-selected",
      "true",
    );
    await expect(fileRow(page, "Notes.txt")).toHaveAttribute(
      "aria-selected",
      "false",
    );
    await expect(page.getByTestId("files-events")).toHaveText("");
    await grid
      .getByRole("columnheader", { name: "Size" })
      .getByRole("button")
      .click();
    await expect(page.getByTestId("files-events")).toHaveText(
      "sort size forward",
    );
  });

  test("single selection follows the arrow keys", async ({ page }) => {
    await openTables(page);
    await page.getByTestId("files").locator("table").focus();
    await expect(fileRow(page, "Budget.numbers")).toBeFocused();
    await page.keyboard.press("Space");
    await expect(page.getByTestId("files-status")).toContainText(
      "Selected: Budget.numbers",
    );
    await page.keyboard.press("ArrowDown");
    await expect(fileRow(page, "Notes.txt")).toBeFocused();
    await expect(page.getByTestId("files-status")).toContainText(
      "Selected: Notes.txt",
    );
    await page.keyboard.press("End");
    await expect(page.getByTestId("files-status")).toContainText(
      "Selected: Trip.key",
    );
    await page.keyboard.press("Home");
    await expect(fileRow(page, "Budget.numbers")).toBeFocused();
    await expect(fileRow(page, "Budget.numbers")).toHaveAttribute(
      "aria-selected",
      "true",
    );
    await expect(fileRow(page, "Budget.numbers")).toHaveAttribute(
      "tabindex",
      "0",
    );
    await expect(fileRow(page, "Notes.txt")).toHaveAttribute("tabindex", "-1");
  });

  test("Tab enters at the selected row and leaves the table", async ({
    page,
  }) => {
    await openTables(page);
    await page.getByTestId("select-trip").click();
    await page.getByTestId("files").locator("table").focus();
    await expect(fileRow(page, "Trip.key")).toBeFocused();
    await page.keyboard.press("Shift+Tab");
    await expect(fileRow(page, "Trip.key")).not.toBeFocused();
    await expect(page.getByTestId("files").locator("table")).not.toBeFocused();
  });

  test("multiple selection with Space, arrows, and Shift ranges", async ({
    page,
  }) => {
    await openTables(page);
    const status = page.getByTestId("tasks-status");
    await tasks(page).focus();
    await expect(task(page, "Draft")).toBeFocused();
    await page.keyboard.press("Space");
    await expect(status).toHaveText("Picked: Draft");
    await page.keyboard.press("ArrowDown");
    await page.keyboard.press("ArrowDown");
    await expect(task(page, "Book")).toBeFocused();
    await expect(status).toHaveText("Picked: Draft");
    await page.keyboard.press("Space");
    await expect(status).toHaveText("Picked: Draft, Book");
    await page.keyboard.press("Shift+ArrowDown");
    await page.keyboard.press("Shift+ArrowDown");
    await expect(status).toHaveText("Picked: Draft, Book, Ship, Rest");
    await page.keyboard.press("Shift+ArrowUp");
    await expect(status).toHaveText("Picked: Draft, Book, Ship");
    await page.keyboard.press("Space");
    await expect(status).toHaveText("Picked: Draft, Book");
    await page.keyboard.press("Home");
    await page.keyboard.press("Shift+Space");
    await expect(status).toHaveText("Picked: Draft, Review, Book, Ship");
    await page.keyboard.press("ControlOrMeta+a");
    await expect(status).toHaveText("Picked: Draft, Review, Book, Ship, Rest");
    await expect(tasks(page).locator('tr[aria-selected="true"]')).toHaveCount(
      5,
    );
  });

  test("clicks toggle rows and Shift-clicks select a range", async ({
    page,
  }) => {
    await openTables(page);
    const status = page.getByTestId("tasks-status");
    await task(page, "Review").click();
    await expect(status).toHaveText("Picked: Review");
    await task(page, "Ship").click({ modifiers: ["Shift"] });
    await expect(status).toHaveText("Picked: Review, Book, Ship");
    await task(page, "Book").click();
    await expect(status).toHaveText("Picked: Review, Ship");
    await page.getByTestId("pick-ship").click();
    await expect(task(page, "Ship")).toHaveAttribute("aria-selected", "true");
    await expect(task(page, "Review")).toHaveAttribute(
      "aria-selected",
      "false",
    );
    await task(page, "Rest").click({ modifiers: ["Shift"] });
    await expect(status).toHaveText("Picked: Ship, Rest");
  });

  test("narrow viewports show only the first column, as on iPhone", async ({
    page,
  }) => {
    await openTables(page);
    await fileRow(page, "Notes.txt").click();
    await page.setViewportSize({ width: 390, height: 844 });
    const grid = files(page);
    await expect(grid.getByRole("columnheader")).toHaveCount(0);
    await expect(grid.locator("thead")).toBeHidden();
    await expect(fileRow(page, "Notes.txt").getByRole("gridcell")).toHaveText([
      "Notes.txt",
    ]);
    await expect(fileRow(page, "Notes.txt")).toHaveAttribute(
      "aria-selected",
      "true",
    );
    await fileRow(page, "Trip.key").click();
    await expect(page.getByTestId("files-status")).toContainText(
      "Selected: Trip.key",
    );
    await page.setViewportSize({ width: 1024, height: 768 });
    await expect(grid.getByRole("columnheader")).toHaveText([
      "Name",
      "Kind",
      "Size",
    ]);
    await expect(fileRow(page, "Trip.key").getByRole("gridcell")).toHaveCount(
      3,
    );
  });

  test("column widths follow width", async ({ page }) => {
    await page.setViewportSize({ width: 1024, height: 768 });
    await openTables(page);
    const width = async (table: string, name: string): Promise<number> =>
      page
        .getByTestId(table)
        .getByRole("columnheader", { name })
        .evaluate((cell) => cell.getBoundingClientRect().width);
    expect(await width("files", "Size")).toBeCloseTo(80, 0);
    expect(await width("files", "Name")).toBeGreaterThanOrEqual(160);
    expect(await width("cities", "City")).toBeGreaterThanOrEqual(120);
    expect(await width("cities", "Population")).toBeLessThanOrEqual(90);
  });

  test("hostile widths are ignored", async ({ page }) => {
    await openTables(page);
    const headers = page.getByTestId("hostile").getByRole("columnheader");
    await expect(headers).toHaveCount(7);
    const styles = await headers.evaluateAll((cells) =>
      cells.map((cell) => ({
        style: cell.getAttribute("style") ?? "",
        background: getComputedStyle(cell).backgroundColor,
        color: getComputedStyle(cell).color,
      })),
    );
    for (const { style, background, color } of styles) {
      expect(style).toBe("");
      expect(background).not.toBe("rgb(255, 0, 0)");
      expect(color).not.toBe("rgb(255, 0, 0)");
    }
  });

  test("a disabled table ignores clicks and keeps the keyboard out", async ({
    page,
  }) => {
    await openTables(page);
    const locked = page.getByTestId("locked");
    await expect(locked).toHaveAttribute("aria-disabled", "true");
    await locked.getByRole("row", { name: "One" }).click({ force: true });
    await expect(locked.getByRole("row", { name: "One" })).toHaveAttribute(
      "aria-selected",
      "false",
    );
    await expect(locked.locator("table")).toHaveAttribute("tabindex", "-1");
  });
});

test("a column without an id keeps its position after an earlier column returns", async ({
  page,
}) => {
  await openTables(page);
  const table = page.getByTestId("columns");
  await page.getByTestId("toggle-size").click();
  await page.getByTestId("toggle-size").click();
  await table.getByRole("button", { name: "Kind" }).click();
  await expect(page.getByTestId("columns-sort")).toHaveText("2 forward");
  await expect(
    table.getByRole("columnheader", { name: "Kind" }),
  ).toHaveAttribute("aria-sort", "ascending");
  await table.getByRole("button", { name: "Size" }).click();
  await expect(page.getByTestId("columns-sort")).toHaveText("1 forward");
});

test("columns without an id follow document order after a keyed each reorders them", async ({
  page,
}) => {
  await openTables(page);
  const table = page.getByTestId("reordered");
  const header = (name: string) =>
    table.getByRole("columnheader", { name, exact: true });
  await table.getByRole("button", { name: "Alpha" }).click();
  await expect(page.getByTestId("reordered-sort")).toHaveText("0 forward");
  await expect(header("Alpha")).toHaveAttribute("aria-sort", "ascending");
  await page.getByTestId("reverse-headings").click();
  await expect(table.getByRole("columnheader")).toHaveText([
    "Gamma",
    "Beta",
    "Alpha",
  ]);
  await expect(header("Gamma")).toHaveAttribute("aria-sort", "ascending");
  await expect(header("Alpha")).not.toHaveAttribute("aria-sort", /.*/);
  await table.getByRole("button", { name: "Alpha" }).click();
  await expect(page.getByTestId("reordered-sort")).toHaveText("2 forward");
  await expect(header("Alpha")).toHaveAttribute("aria-sort", "ascending");
  await expect(header("Gamma")).not.toHaveAttribute("aria-sort", /.*/);
  await table.getByRole("button", { name: "Beta" }).click();
  await expect(page.getByTestId("reordered-sort")).toHaveText("1 forward");
});
