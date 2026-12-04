import type { Page } from "playwright/test";
import { expect, test } from "playwright/test";

async function open(page: Page, path: string): Promise<void> {
  await page.goto(path);
  await page.locator("html[data-hydrated]").waitFor({ state: "attached" });
}

test.describe("navigation without JavaScript", () => {
  test.use({ javaScriptEnabled: false });

  test("a deep link renders its tab root under it, with the bar and the toolbar", async ({
    page,
  }) => {
    await page.goto("/settings");
    await page.goto("/messages/2");
    await expect(page).toHaveTitle("Compiler draft");
    await expect(
      page.getByRole("heading", { level: 1, name: "Compiler draft" }),
    ).toBeVisible();
    await expect(page.getByRole("heading", { name: "Inbox" })).toBeHidden();
    await expect(page.getByRole("tab", { name: "Inbox" })).toHaveAttribute(
      "aria-selected",
      "true",
    );
    const reply = await page.getByTestId("reply").boundingBox();
    const viewport = page.viewportSize();
    if (reply == null || viewport == null)
      throw new Error("The toolbar isn't laid out.");
    expect(reply.y + reply.height).toBeLessThanOrEqual(44);
    expect(reply.x).toBeGreaterThan(viewport.width / 2);
    const back = page.getByRole("link", { name: "Back to Inbox" });
    await expect(back).toHaveAttribute("href", "/");
    await back.click();
    await expect(page).toHaveURL("/");
    await expect(
      page.getByRole("heading", { level: 1, name: "Inbox" }),
    ).toBeVisible();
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
    await expect(page).toHaveTitle("Compiler draft");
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

  test("the back control returns through history", async ({ page }) => {
    await open(page, "/");
    await page.getByTestId("message-1").click();
    await expect(page).toHaveURL("/messages/1");
    await page.getByRole("link", { name: "Back to Inbox" }).click();
    await expect(page).toHaveURL("/");
    await expect(
      page.getByRole("heading", { level: 1, name: "Inbox" }),
    ).toBeFocused();
    await page.goForward();
    await expect(page).toHaveURL("/messages/1");
    await expect(
      page.getByRole("heading", { level: 1, name: "Engine notes" }),
    ).toBeVisible();
  });

  test("a cold deep link goes back to its tab root without leaving the app", async ({
    page,
  }) => {
    await open(page, "/messages/3/thread");
    await expect(page.getByTestId("thread")).toBeVisible();
    await page.getByRole("link", { name: "Back to Inbox" }).click();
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
    await expect(
      page.getByRole("link", { name: "Back to Inbox" }),
    ).toBeVisible();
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
    await expect(settings).toHaveAttribute("tabindex", "0");
    await expect(inbox).toHaveAttribute("tabindex", "-1");
    await expect(page).toHaveURL("/settings");
    await expect(
      page.getByRole("heading", { level: 1, name: "Settings" }),
    ).toBeVisible();
    await page.keyboard.press("ArrowRight");
    await expect(inbox).toBeFocused();
    await expect(page).toHaveURL("/");
    await page.keyboard.press("End");
    await expect(settings).toBeFocused();
    await page.keyboard.press("Home");
    await expect(inbox).toBeFocused();
    await expect(page).toHaveURL("/");
    await expect(
      page.getByRole("heading", { level: 1, name: "Inbox" }),
    ).toBeVisible();
  });
});
