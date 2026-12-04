import type { Locator, Page } from "playwright/test";
import { expect, test } from "playwright/test";

function shown(page: Page, name: string): Locator {
  return page
    .locator(".sn-screen:not([inert])")
    .getByRole("heading", { level: 1, name });
}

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
    await expect(shown(page, "Compiler draft")).toBeVisible();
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
    await expect(shown(page, "Engine notes")).toBeVisible();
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
    for (const tab of [inbox, settings])
      await expect(tab.locator("svg.sn-icon")).toHaveAttribute(
        "aria-hidden",
        "true",
      );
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

  test("Forward after Back moves through history without adding to it", async ({
    page,
  }) => {
    await open(page, "/");
    const before = await page.evaluate(() => history.length);
    await page.getByTestId("message-2").click();
    await expect(page).toHaveURL("/messages/2");
    await page.goBack();
    await expect(page).toHaveURL("/");
    await page.goForward();
    await expect(page).toHaveURL("/messages/2");
    await expect(shown(page, "Compiler draft")).toBeVisible();
    await page.goBack();
    await expect(page).toHaveURL("/");
    await expect(
      page.getByRole("heading", { level: 1, name: "Inbox" }),
    ).toBeVisible();
    expect(await page.evaluate(() => history.length)).toBe(before + 1);
  });

  test("a cold deep link puts its target on top, with focus", async ({
    page,
  }) => {
    await open(page, "/messages/2");
    const target = page.getByRole("region", { name: "Compiler draft" });
    await expect(target).toBeVisible();
    await expect(target).not.toHaveAttribute("inert");
    await expect(
      page.getByRole("heading", { level: 1, name: "Inbox" }),
    ).toBeHidden();
    const reply = target.getByTestId("reply");
    await reply.focus();
    await expect(reply).toBeFocused();
  });

  test("a screen inserted under the top keeps the top screen on top", async ({
    page,
  }) => {
    await open(page, "/stack");
    await page.getByTestId("push").click();
    await page.getByTestId("push-1").click();
    await expect(
      page.getByRole("heading", { level: 1, name: "Level 2" }),
    ).toBeFocused();
    await page.getByTestId("insert-2").click();
    const top = page.getByRole("region", { name: "Level 2" });
    await expect(top).toBeVisible();
    await expect(top).not.toHaveAttribute("inert");
    await expect(
      page.getByRole("heading", { level: 1, name: "Level 0.5" }),
    ).toBeHidden();
    await expect(
      top
        .getByRole("link", { name: "Back to Level 1" })
        .or(top.getByRole("button", { name: "Back to Level 1" })),
    ).toBeVisible();
  });

  test("opening a tab before its root loads gives one root screen", async ({
    page,
  }) => {
    await page.addInitScript(() => {
      Object.assign(globalThis, { settingsGate: true });
    });
    await open(page, "/");
    await page.getByRole("tab", { name: "Settings" }).click();
    await page.getByRole("tab", { name: "Inbox" }).click();
    await page.getByRole("link", { name: "Settings" }).click();
    await expect(page).toHaveURL("/settings");
    await page.evaluate(() => dispatchEvent(new Event("open-settings")));
    await expect(page).toHaveURL("/settings");
    await expect(
      page.getByRole("heading", { level: 1, name: "Settings" }),
    ).toBeVisible();
    await expect(
      page.locator(".sn-screen", {
        has: page.getByRole("heading", { level: 1, name: "Settings" }),
      }),
    ).toHaveCount(1);
  });

  test("a link to a file outside the routes loads the file", async ({
    page,
  }) => {
    await open(page, "/");
    const request = page.waitForRequest(
      (candidate) =>
        candidate.url().endsWith("/terms.pdf") &&
        candidate.isNavigationRequest(),
    );
    await Promise.all([
      request,
      page.getByRole("link", { name: "Terms" }).click(),
    ]);
  });

  test("a hash link keeps the URL and the screens in step", async ({
    page,
  }) => {
    await open(page, "/");
    await page.getByTestId("message-2").click();
    await page.getByRole("link", { name: "Jump to Body" }).click();
    await expect(page).toHaveURL("/messages/2#body");
    await page.getByRole("link", { name: "Show Thread" }).click();
    await expect(page).toHaveURL("/messages/2/thread");
    await page.goBack();
    await expect(page).toHaveURL("/messages/2#body");
    await expect(
      page.getByRole("heading", { level: 1, name: "Compiler draft" }),
    ).toBeVisible();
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
  });

  test("Back and Forward follow an unrouted stack", async ({ page }) => {
    await open(page, "/stack");
    await page.getByTestId("push").click();
    await expect(
      page.getByRole("heading", { level: 1, name: "Level 1" }),
    ).toBeVisible();
    await page.getByTestId("push-1").click();
    await expect(
      page.getByRole("heading", { level: 1, name: "Level 2" }),
    ).toBeVisible();
    await page.goBack();
    await expect(
      page.getByRole("heading", { level: 1, name: "Level 1" }),
    ).toBeVisible();
    await expect(
      page.getByRole("heading", { level: 1, name: "Level 2" }),
    ).toHaveCount(0);
    await page.goForward();
    await expect(shown(page, "Level 2")).toBeVisible();
    await page.goBack();
    await page.goBack();
    await expect(
      page.getByRole("heading", { level: 1, name: "Level 0" }),
    ).toBeVisible();
    await expect(page).toHaveURL("/stack");
  });
});
