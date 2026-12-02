import type { Page } from "playwright/test";
import { expect, test } from "playwright/test";

async function open(page: Page, path: string): Promise<void> {
  await page.goto(path);
  await page.locator("html[data-hydrated]").waitFor({ state: "attached" });
}

test.describe("server rendering without JavaScript", () => {
  test.use({ javaScriptEnabled: false });

  test("a deep link renders the stack, the chrome, and the list", async ({
    page,
  }) => {
    await page.goto("/messages/2");
    await expect(page).toHaveTitle("Compiler draft");
    await expect(
      page.getByRole("heading", { level: 1, name: "Compiler draft" }),
    ).toBeVisible();
    const back = page.getByRole("link", { name: "Back to Inbox" });
    await expect(back).toHaveAttribute("href", "/");
    await expect(page.getByRole("tab", { name: "Inbox" })).toHaveAttribute(
      "aria-selected",
      "true",
    );
    await expect(page.getByRole("tab", { name: "Settings" })).toBeAttached();
    const section = page.getByRole("region", { name: "From" });
    await expect(section.getByRole("listitem")).toHaveText("Grace");
    await back.click();
    await expect(page).toHaveURL("/");
    await expect(
      page.getByRole("heading", { level: 1, name: "Inbox" }),
    ).toBeVisible();
    await expect(page.getByRole("list").first().getByRole("link")).toHaveCount(
      3,
    );
  });

  test("the menu opens as a popover without JavaScript", async ({ page }) => {
    await page.goto("/");
    await page.getByRole("button", { name: "Sort" }).click();
    await expect(page.getByRole("menu")).toBeVisible();
  });
});

test.describe("navigation", () => {
  test("links push screens and browser Back and Forward follow them", async ({
    page,
  }) => {
    await open(page, "/");
    await page.getByTestId("message-2").click();
    await expect(page).toHaveURL("/messages/2");
    await expect(
      page.getByRole("heading", { level: 1, name: "Compiler draft" }),
    ).toBeFocused();
    await page.getByRole("link", { name: "Show Thread" }).click();
    await expect(page).toHaveURL("/messages/2/thread");
    await expect(page.getByTestId("thread")).toBeVisible();
    await page.goBack();
    await expect(page).toHaveURL("/messages/2");
    await expect(
      page.getByRole("heading", { level: 1, name: "Compiler draft" }),
    ).toBeVisible();
    await expect(page.getByTestId("thread")).toHaveCount(0);
    await page.goBack();
    await expect(page).toHaveURL("/");
    await expect(
      page.getByRole("heading", { level: 1, name: "Inbox" }),
    ).toBeVisible();
    await page.goForward();
    await expect(page).toHaveURL("/messages/2");
    await expect(
      page.getByRole("heading", { level: 1, name: "Compiler draft" }),
    ).toBeVisible();
  });

  test("the back button returns through history", async ({ page }) => {
    await open(page, "/");
    await page.getByTestId("message-1").click();
    await expect(page).toHaveURL("/messages/1");
    await page.getByRole("link", { name: "Back to Inbox" }).click();
    await expect(page).toHaveURL("/");
    await expect(
      page.getByRole("heading", { level: 1, name: "Inbox" }),
    ).toBeVisible();
    await page.goForward();
    await expect(page).toHaveURL("/messages/1");
    await expect(
      page.getByRole("heading", { level: 1, name: "Engine notes" }),
    ).toBeVisible();
  });

  test("a cold deep link goes back to its root without leaving the app", async ({
    page,
  }) => {
    await open(page, "/messages/3/thread");
    await expect(page.getByTestId("thread")).toBeVisible();
    const back = page.getByRole("link", { name: "Back to Inbox" });
    await back.click();
    await expect(page).toHaveURL("/");
    await expect(
      page.getByRole("heading", { level: 1, name: "Inbox" }),
    ).toBeVisible();
    await page.getByTestId("message-3").click();
    await expect(page).toHaveURL("/messages/3");
    await page.goBack();
    await expect(page).toHaveURL("/");
  });

  test("an unknown path shows the error screen", async ({ page }) => {
    await open(page, "/messages/99");
    await expect(
      page.getByText("There's no message with that ID."),
    ).toBeVisible();
  });
});

test.describe("keyboard and accessibility", () => {
  test("typing goes in one character at a time without losing focus", async ({
    page,
  }) => {
    await open(page, "/settings");
    const field = page.getByRole("textbox", { name: "Name" });
    await field.click();
    await field.pressSequentially("Ada Lovelace", { delay: 25 });
    await expect(field).toBeFocused();
    await expect(field).toHaveValue("Ada Lovelace");
    await expect(page.getByTestId("echo")).toHaveText("Hello, Ada Lovelace");
    await field.press("Enter");
    await expect(page.getByTestId("saved")).toHaveText("Saved: Ada Lovelace");
  });

  test("search filters as the user types", async ({ page }) => {
    await open(page, "/");
    const search = page.getByRole("searchbox", { name: "Search mail" });
    await search.click();
    await search.pressSequentially("gra", { delay: 25 });
    await expect(search).toBeFocused();
    await expect(page.getByTestId("message-2")).toBeVisible();
    await expect(page.getByTestId("message-1")).toHaveCount(0);
    await search.pressSequentially("zz", { delay: 25 });
    await expect(page.getByRole("status")).toContainText("No Results");
  });

  test("the menu follows the menu button pattern", async ({ page }) => {
    await open(page, "/");
    const trigger = page.getByRole("button", { name: "Sort" });
    await expect(trigger).toHaveAttribute("aria-haspopup", "menu");
    await expect(trigger).toHaveAttribute("aria-expanded", "false");
    await trigger.focus();
    await page.keyboard.press("ArrowDown");
    const menu = page.getByRole("menu");
    await expect(menu).toBeVisible();
    await expect(trigger).toHaveAttribute("aria-expanded", "true");
    const items = menu.getByRole("menuitem");
    await expect(items).toHaveCount(3);
    await expect(items.nth(0)).toBeFocused();
    await page.keyboard.press("ArrowDown");
    await expect(items.nth(1)).toBeFocused();
    await page.keyboard.press("End");
    await expect(items.nth(2)).toBeFocused();
    await page.keyboard.press("ArrowDown");
    await expect(items.nth(0)).toBeFocused();
    await page.keyboard.press("m");
    await expect(items.nth(2)).toBeFocused();
    await page.keyboard.press("Escape");
    await expect(menu).toBeHidden();
    await expect(trigger).toBeFocused();

    await trigger.click();
    const anchor = await trigger.boundingBox();
    const popover = await menu.boundingBox();
    expect(anchor).not.toBeNull();
    expect(popover).not.toBeNull();
    if (anchor != null && popover != null) {
      expect(Math.abs(popover.y - (anchor.y + anchor.height))).toBeLessThan(12);
      expect(popover.x + popover.width).toBeGreaterThan(anchor.x);
      expect(popover.x).toBeLessThan(anchor.x + anchor.width);
    }
    await menu.getByRole("menuitem", { name: "Oldest First" }).click();
    await expect(menu).toBeHidden();
    await expect(page.getByTestId("order")).toHaveText("Order: oldest");
  });

  test("tabs follow the tabs pattern", async ({ page }) => {
    await open(page, "/");
    const inbox = page.getByRole("tab", { name: "Inbox" });
    const settings = page.getByRole("tab", { name: "Settings" });
    await expect(page.getByRole("tablist")).toBeVisible();
    await expect(inbox).toHaveAttribute("tabindex", "0");
    await expect(settings).toHaveAttribute("tabindex", "-1");
    await inbox.focus();
    await page.keyboard.press("ArrowRight");
    await expect(settings).toBeFocused();
    await expect(settings).toHaveAttribute("aria-selected", "true");
    await expect(page).toHaveURL("/settings");
    await expect(
      page.getByRole("heading", { level: 1, name: "Settings" }),
    ).toBeVisible();
    await page.keyboard.press("Home");
    await expect(inbox).toBeFocused();
    await expect(page).toHaveURL("/");
  });
});
