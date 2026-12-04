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

async function count(page: Page, name: string): Promise<number> {
  const found = await entries(page, name);
  return found.length;
}

async function expectDelivered(
  page: Page,
  name: string,
  type: string,
  detail: string,
): Promise<void> {
  await expect.poll(async () => count(page, name)).toBe(2);
  const [handled, seen] = await entries(page, name);
  expect(handled).toEqual({
    where: "handler",
    name,
    type,
    isCustom: true,
    detail,
    isRoot: true,
    isCurrent: true,
  });
  expect(seen).toMatchObject({
    where: "ancestor",
    type,
    isCustom: true,
    detail,
    isRoot: true,
  });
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

test.describe("sn- events are bubbling CustomEvents on the root", () => {
  test("sn-search submit", async ({ page }) => {
    const errors = await open(page);
    await page.getByRole("searchbox").fill("ada");
    await page.getByRole("searchbox").press("Enter");
    await expectDelivered(page, "search", "submit", "null");
    await expect(page.getByRole("searchbox")).toHaveCount(0);
    expect(errors).toEqual([]);
  });

  test("sn-tabs selection change, and a throwing handler leaves other listeners", async ({
    page,
  }) => {
    const errors = await open(page);
    await page.getByRole("tab", { name: "Second" }).click();
    await expectDelivered(page, "tabs", "selectionchange", '"second"');
    expect(errors.map((error) => error.message)).toEqual(["handler failed"]);
  });

  test("sn-menu primary action", async ({ page }) => {
    const errors = await open(page);
    await page.getByTestId("menu").getByRole("button").first().click();
    await expectDelivered(page, "menu", "primaryaction", "null");
    expect(errors).toEqual([]);
  });

  test("sn-split visibility change", async ({ page }) => {
    const errors = await open(page);
    await page.getByRole("button", { name: "Hide Sidebar" }).click();
    await expectDelivered(page, "split", "visibilitychange", '"doubleColumn"');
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

  test("sn-link click runs its handler once", async ({ page }) => {
    const errors = await open(page);
    await page.getByTestId("link").click();
    await expect.poll(async () => count(page, "link")).toBe(2);
    const [handled, seen] = await entries(page, "link");
    expect(handled).toMatchObject({
      where: "handler",
      isCustom: true,
      detail: "null",
      isRoot: true,
      isCurrent: true,
    });
    expect(seen).toMatchObject({ where: "ancestor", isCustom: true });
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
