import type { Locator, Page } from "playwright/test";
import { expect, test } from "playwright/test";

type Entry = {
  where: string;
  name: string;
  type: string;
  isCustom: boolean;
  detail: string;
  isRoot: boolean;
  isCurrent: boolean;
};

declare global {
  var eventLog: Array<Entry>;
}

async function open(page: Page): Promise<Array<Error>> {
  const errors: Array<Error> = [];
  page.on("pageerror", (error) => {
    errors.push(error);
  });
  await page.goto("/events");
  await page.locator("html[data-hydrated]").waitFor({ state: "attached" });
  return errors;
}

async function entries(page: Page, name: string): Promise<Array<Entry>> {
  return page.evaluate(
    (key) => globalThis.eventLog.filter((entry) => entry.name === key),
    name,
  );
}

async function custom(
  page: Page,
  name: string,
  type: string,
): Promise<Array<Entry>> {
  const found = await entries(page, name);
  return found.filter((entry) => entry.isCustom && entry.type === type);
}

async function seenAt(
  page: Page,
  name: string,
  where: string,
  type: string,
): Promise<Array<Entry>> {
  const found = await entries(page, name);
  return found.filter((entry) => entry.where === where && entry.type === type);
}

async function expectDelivered(
  page: Page,
  name: string,
  type: string,
  detail: string,
): Promise<void> {
  const delivered = { name, type, isCustom: true, detail, isRoot: true };
  await expect
    .poll(async () => custom(page, name, type))
    .toEqual([
      { ...delivered, where: "capture", isCurrent: false },
      { ...delivered, where: "handler", isCurrent: true },
    ]);
}

async function swipe(
  page: Page,
  target: Locator,
  distance: number,
): Promise<void> {
  const box = await target.boundingBox();
  if (box == null) throw new Error("The row isn't laid out.");
  const y = box.y + box.height / 2;
  const x = box.x + box.width - 20;
  await page.mouse.move(x, y);
  await page.mouse.down();
  for (let step = 1; step <= 8; step += 1)
    await page.mouse.move(x + (distance * step) / 8, y);
  await page.mouse.up();
}

test.describe("sn- events are CustomEvents on the root that don't bubble", () => {
  test("sn-search submit", async ({ page }) => {
    const errors = await open(page);
    await page.getByRole("searchbox").fill("ada");
    await page.getByRole("searchbox").press("Enter");
    await expectDelivered(page, "search", "submit", "null");
    await expect(page.getByRole("searchbox")).toHaveCount(0);
    expect(errors).toEqual([]);
  });

  test("sn-tabs selection change stays off the document, and a throwing handler leaves other listeners", async ({
    page,
  }) => {
    const errors = await open(page);
    await page.getByRole("tab", { name: "Second" }).click();
    await expectDelivered(page, "tabs", "selectionchange", '"second"');
    expect(await seenAt(page, "tabs", "document", "selectionchange")).toEqual(
      [],
    );
    expect(await seenAt(page, "tabs", "window", "selectionchange")).toEqual([]);
    expect(errors.map((error) => error.message)).toEqual(["handler failed"]);
  });

  test("sn-menu primary action", async ({ page }) => {
    const errors = await open(page);
    await page.getByTestId("menu").getByRole("button").first().click();
    await expectDelivered(page, "menu", "primaryaction", "null");
    expect(errors).toEqual([]);
  });

  test("sn-split visibility change stays off the document", async ({
    page,
  }) => {
    const errors = await open(page);
    await page.getByRole("button", { name: "Hide Sidebar" }).click();
    await expectDelivered(page, "split", "visibilitychange", '"doubleColumn"');
    expect(await seenAt(page, "split", "document", "visibilitychange")).toEqual(
      [],
    );
    expect(await seenAt(page, "split", "window", "visibilitychange")).toEqual(
      [],
    );
    expect(errors).toEqual([]);
  });

  test("sn-table sort change", async ({ page }) => {
    const errors = await open(page);
    await page
      .getByTestId("table")
      .getByRole("columnheader", { name: "Name" })
      .getByRole("button")
      .click();
    await expectDelivered(
      page,
      "table",
      "sortchange",
      '{"column":"name","order":"forward"}',
    );
    expect(errors).toEqual([]);
  });

  test("sn-link click runs its handler once and reaches an ancestor once", async ({
    page,
  }) => {
    const errors = await open(page);
    await page.getByTestId("link").click();
    await expectDelivered(page, "link", "click", "null");
    expect(await seenAt(page, "link", "ancestor", "click")).toMatchObject([
      { isCustom: false },
    ]);
    expect(errors).toEqual([]);
  });

  test("sn-search input reaches an ancestor once per change", async ({
    page,
  }) => {
    const errors = await open(page);
    await page.getByRole("searchbox").pressSequentially("ab");
    await expect
      .poll(async () => seenAt(page, "search", "handler", "input"))
      .toMatchObject([{ detail: '"a"' }, { detail: '"ab"' }]);
    expect(await seenAt(page, "search", "ancestor", "input")).toMatchObject([
      { isCustom: false },
      { isCustom: false },
    ]);
    expect(errors).toEqual([]);
  });

  test("sn-date-picker change reaches an ancestor only while capturing", async ({
    page,
  }) => {
    const errors = await open(page);
    await page.getByTestId("picker").getByRole("gridcell").nth(10).click();
    await expect
      .poll(async () => custom(page, "picker", "change"))
      .toMatchObject([{ where: "capture" }, { where: "handler" }]);
    expect(await seenAt(page, "picker", "ancestor", "change")).toEqual([]);
    expect(errors).toEqual([]);
  });

  test("sn-list delete", async ({ page }) => {
    const errors = await open(page);
    const row = page
      .locator("li.sn-row")
      .filter({ has: page.getByTestId("note-Trim") });
    await row.scrollIntoViewIfNeeded();
    await swipe(page, row, -120);
    await row.getByRole("button", { name: "Delete" }).click();
    await expectDelivered(page, "list", "delete", "[1]");
    await expect(page.getByTestId("note-Trim")).toHaveCount(0);
    expect(errors).toEqual([]);
  });
});
