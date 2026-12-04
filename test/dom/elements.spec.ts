import type { Locator, Page } from "playwright/test";
import { expect, test } from "playwright/test";

async function openMail(page: Page): Promise<void> {
  await page.goto("/mail");
  await page.locator("html[data-hydrated]").waitFor({ state: "attached" });
}

async function expectBelow(trigger: Locator, menu: Locator): Promise<void> {
  const anchor = await trigger.boundingBox();
  const popover = await menu.boundingBox();
  if (anchor == null || popover == null)
    throw new Error("The menu isn't laid out.");
  expect(Math.abs(popover.y - (anchor.y + anchor.height))).toBeLessThan(12);
  expect(popover.x + popover.width).toBeGreaterThan(anchor.x);
  expect(popover.x).toBeLessThan(anchor.x + anchor.width);
}

test.describe("menus and lists without JavaScript", () => {
  test.use({ javaScriptEnabled: false });

  test("the menu opens as a popover under its trigger", async ({ page }) => {
    await page.goto("/mail");
    const trigger = page.getByRole("button", { name: "Sort" });
    await expect(trigger).toHaveAttribute("aria-haspopup", "menu");
    await trigger.click();
    const menu = page.getByRole("menu", { name: "Sort" });
    await expect(menu).toBeVisible();
    await expect(
      menu.getByRole("button", { name: "Oldest First" }),
    ).toBeVisible();
    await expectBelow(trigger, menu);
  });

  test("lists and sections are lists with headers", async ({ page }) => {
    await page.goto("/mail");
    const section = page.getByRole("region", { name: "Messages" });
    await expect(section.getByRole("heading", { level: 2 })).toHaveText(
      "Messages",
    );
    await expect(section.getByRole("list")).toBeVisible();
    await expect(section.getByRole("listitem")).toHaveText([
      "Edsger: On structure",
      "Grace: Compiler draft",
      "Ada: Engine notes",
    ]);
    await expect(section.getByRole("listitem").getByRole("link")).toHaveCount(
      3,
    );
    await expect(section.getByText("Sorted by date.")).toBeVisible();
    await expect(
      page.getByTestId("heading").locator("svg.sn-icon"),
    ).toBeAttached();
  });
});

test.describe("menus, search, and lists", () => {
  test("the menu follows the menu button pattern", async ({ page }) => {
    await openMail(page);
    const trigger = page.getByRole("button", { name: "Sort" });
    await expect(trigger).toHaveAttribute("aria-expanded", "false");
    await trigger.focus();
    await page.keyboard.press("ArrowDown");
    const menu = page.getByRole("menu", { name: "Sort" });
    await expect(menu).toBeVisible();
    await expect(trigger).toHaveAttribute("aria-expanded", "true");
    const items = menu.getByRole("menuitem");
    await expect(items).toHaveCount(3);
    await expect(menu.getByRole("separator")).toBeAttached();
    await expect(items.nth(0)).toBeFocused();
    await page.keyboard.press("ArrowDown");
    await expect(items.nth(1)).toBeFocused();
    await page.keyboard.press("End");
    await expect(items.nth(2)).toBeFocused();
    await page.keyboard.press("ArrowDown");
    await expect(items.nth(0)).toBeFocused();
    await page.keyboard.press("Home");
    await expect(items.nth(0)).toBeFocused();
    await page.keyboard.press("m");
    await expect(items.nth(2)).toBeFocused();
    await page.keyboard.press("o");
    await expect(items.nth(1)).toBeFocused();
    await page.keyboard.press("Escape");
    await expect(menu).toBeHidden();
    await expect(trigger).toHaveAttribute("aria-expanded", "false");
    await expect(trigger).toBeFocused();

    await page.keyboard.press("ArrowUp");
    await expect(items.nth(2)).toBeFocused();
    await page.keyboard.press("Tab");
    await expect(menu).toBeHidden();

    await trigger.click();
    await expect(menu).toBeVisible();
    await expectBelow(trigger, menu);
    await menu.getByRole("menuitem", { name: "Oldest First" }).click();
    await expect(menu).toBeHidden();
    await expect(trigger).toBeFocused();
    await expect(page.getByTestId("order")).toHaveText("Order: oldest");
  });

  test("announce() reaches a live region", async ({ page }) => {
    await openMail(page);
    await page.getByRole("button", { name: "Sort" }).click();
    await page.getByRole("menuitem", { name: "Mark All as Read" }).click();
    await expect(page.locator('[aria-live="polite"]')).toHaveText(
      "All messages marked as read",
    );
  });

  test("search filters as the user types", async ({ page }) => {
    await openMail(page);
    const search = page.getByRole("searchbox", { name: "Search mail" });
    await search.click();
    await search.pressSequentially("gra", { delay: 25 });
    await expect(search).toBeFocused();
    await expect(page.getByTestId("mail-2")).toBeVisible();
    await expect(page.getByTestId("mail-1")).toHaveCount(0);
    await search.pressSequentially("zz", { delay: 25 });
    await expect(search).toHaveValue("grazz");
    const empty = page.getByRole("status");
    await expect(empty).toContainText("No results");
    await expect(empty).toContainText("No results for “grazz”");
    await page.getByRole("button", { name: "Cancel" }).click();
    await expect(search).toHaveValue("");
    await expect(page.getByTestId("mail-1")).toBeVisible();
  });
});

async function openMenus(page: Page): Promise<void> {
  await page.goto("/menus");
  await page.locator("html[data-hydrated]").waitFor({ state: "attached" });
}

test.describe("a nested menu without JavaScript", () => {
  test.use({ javaScriptEnabled: false });

  test("the menu and its submenu open as popovers", async ({ page }) => {
    await page.goto("/menus");
    await page.getByRole("button", { name: "Actions" }).click();
    const menu = page.getByRole("menu", { name: "Actions" });
    await expect(menu).toBeVisible();
    await menu.getByRole("button", { name: "Move To" }).click();
    const submenu = page.getByRole("menu", { name: "Move To" });
    await expect(submenu).toBeVisible();
    await expect(menu).toBeVisible();
    await expect(submenu.getByRole("button", { name: "Trash" })).toBeVisible();
  });
});

test.describe("a nested menu", () => {
  test("follows the submenu keyboard pattern", async ({ page }) => {
    await openMenus(page);
    const trigger = page.getByRole("button", { name: "Actions" });
    const menu = page.getByRole("menu", { name: "Actions" });
    const submenu = page.getByRole("menu", { name: "Move To" });
    const moveTo = menu.getByRole("menuitem", { name: "Move To" });
    await trigger.focus();
    await page.keyboard.press("ArrowDown");
    await expect(menu.getByRole("menuitem", { name: "Reply" })).toBeFocused();
    await page.keyboard.press("ArrowDown");
    await expect(moveTo).toBeFocused();
    await expect(moveTo).toHaveAttribute("aria-haspopup", "menu");
    await page.keyboard.press("ArrowDown");
    await expect(submenu).toBeHidden();
    await expect(menu.getByRole("menuitem", { name: "Forward" })).toBeFocused();
    await page.keyboard.press("ArrowUp");
    await expect(moveTo).toBeFocused();

    await page.keyboard.press("ArrowRight");
    await expect(submenu).toBeVisible();
    await expect(moveTo).toHaveAttribute("aria-expanded", "true");
    await expect(
      submenu.getByRole("menuitem", { name: "Archive" }),
    ).toBeFocused();
    await page.keyboard.press("ArrowLeft");
    await expect(submenu).toBeHidden();
    await expect(menu).toBeVisible();
    await expect(moveTo).toBeFocused();

    await page.keyboard.press("Enter");
    await expect(submenu).toBeVisible();
    await expect(
      submenu.getByRole("menuitem", { name: "Archive" }),
    ).toBeFocused();
    await page.keyboard.press("ArrowDown");
    await expect(
      submenu.getByRole("menuitem", { name: "Trash" }),
    ).toBeFocused();
    await page.keyboard.press("Escape");
    await expect(submenu).toBeHidden();
    await expect(menu).toBeVisible();
    await expect(moveTo).toBeFocused();

    await page.keyboard.press("ArrowRight");
    await expect(
      submenu.getByRole("menuitem", { name: "Archive" }),
    ).toBeFocused();
    await page.keyboard.press("Enter");
    await expect(submenu).toBeHidden();
    await expect(menu).toBeHidden();
    await expect(trigger).toBeFocused();
    await expect(page.getByTestId("chosen")).toHaveText("Chosen: Archive");
  });

  test("opens and closes with the arrows mirrored right to left", async ({
    page,
  }) => {
    await openMenus(page);
    await page.evaluate(() => {
      document.documentElement.dir = "rtl";
    });
    const menu = page.getByRole("menu", { name: "Actions" });
    const submenu = page.getByRole("menu", { name: "Move To" });
    const moveTo = menu.getByRole("menuitem", { name: "Move To" });
    await page.getByRole("button", { name: "Actions" }).focus();
    await page.keyboard.press("ArrowDown");
    await expect(menu.getByRole("menuitem", { name: "Reply" })).toBeFocused();
    await page.keyboard.press("ArrowDown");
    await expect(moveTo).toBeFocused();
    await page.keyboard.press("ArrowRight");
    await expect(submenu).toBeHidden();
    await page.keyboard.press("ArrowLeft");
    await expect(
      submenu.getByRole("menuitem", { name: "Archive" }),
    ).toBeFocused();
    await page.keyboard.press("ArrowRight");
    await expect(submenu).toBeHidden();
    await expect(moveTo).toBeFocused();
  });

  test("choosing a submenu item closes every menu", async ({ page }) => {
    await openMenus(page);
    const trigger = page.getByRole("button", { name: "Actions" });
    const menu = page.getByRole("menu", { name: "Actions" });
    const submenu = page.getByRole("menu", { name: "Move To" });
    await trigger.click();
    await menu.getByRole("menuitem", { name: "Move To" }).click();
    await submenu.getByRole("menuitem", { name: "Trash" }).click();
    await expect(submenu).toBeHidden();
    await expect(menu).toBeHidden();
    await expect(trigger).toBeFocused();
    await expect(page.getByTestId("chosen")).toHaveText("Chosen: Trash");
  });
});

test("search drops its pending text when it goes away", async ({ page }) => {
  await openMenus(page);
  await page.getByRole("searchbox", { name: "Search later" }).fill("gra");
  await page.getByRole("button", { name: "Stop Searching" }).click();
  await expect(page.getByRole("searchbox")).toHaveCount(0);
  await page.waitForTimeout(600);
  await expect(page.getByTestId("query")).toHaveText("Query:");
});
