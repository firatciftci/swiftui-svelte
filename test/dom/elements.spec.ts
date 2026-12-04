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
