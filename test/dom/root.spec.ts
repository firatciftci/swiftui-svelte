import type { Page } from "playwright/test";
import { expect, test } from "playwright/test";

async function openSettings(page: Page): Promise<void> {
  await page.goto("/settings");
  await page.locator("html[data-hydrated]").waitFor({ state: "attached" });
  await page.evaluate(() => {
    document.documentElement.dataset.document = "kept";
  });
}

async function go(page: Page, path: string): Promise<void> {
  await page.evaluate(async (target) => globalThis.appGoto(target), path);
}

test.describe("root load without JavaScript", () => {
  test.use({ javaScriptEnabled: false });

  test("a redirect from the root layout answers with its status and location", async ({
    page,
    request,
  }) => {
    const response = await request.get("/?guard=redirect", { maxRedirects: 0 });
    expect(response.status()).toBe(303);
    expect(response.headers().location).toBe("/login");
    await page.goto("/settings?guard=redirect");
    await expect(page).toHaveURL("/login");
    await expect(page.getByTestId("login")).toBeVisible();
    await expect(page.getByTestId("root-layout")).toHaveCount(1);
  });

  test("an error from the root layout answers with its status and the error screen", async ({
    page,
  }) => {
    const response = await page.goto("/settings?guard=error");
    expect(response?.status()).toBe(401);
    await expect(page.getByText("Sign in to continue")).toBeVisible();
    await expect(page.getByTestId("name")).toHaveCount(0);
    await expect(page.getByTestId("root-layout")).toHaveCount(0);
  });
});

test.describe("root load", () => {
  test("a redirect from the root layout lands on its target", async ({
    page,
  }) => {
    await page.goto("/?guard=redirect");
    await page.locator("html[data-hydrated]").waitFor({ state: "attached" });
    await expect(page).toHaveURL("/login");
    await expect(page.getByTestId("login")).toBeVisible();
  });

  test("a client navigation follows a redirect from the root layout", async ({
    page,
  }) => {
    await openSettings(page);
    await go(page, "/loads/2?guard=redirect");
    await expect(page).toHaveURL("/login");
    await expect(page.getByTestId("login")).toBeVisible();
    await expect(page.locator("html")).toHaveAttribute("data-document", "kept");
  });

  test("a client navigation shows the error from the root layout", async ({
    page,
  }) => {
    await openSettings(page);
    await go(page, "/loads/2?guard=error");
    await expect(page.getByText("Sign in to continue")).toBeVisible();
    await expect(page.getByTestId("loaded")).toHaveCount(0);
    await expect(page.getByTestId("root-layout")).toHaveCount(0);
    await expect(page.locator("html")).toHaveAttribute("data-document", "kept");
  });

  test("a tab that the root layout guards runs the guard when it's opened and gets its root after sign-in", async ({
    page,
  }) => {
    await page.addInitScript(() => {
      Object.assign(globalThis, { settingsGuard: true });
    });
    await page.goto("/");
    await page.locator("html[data-hydrated]").waitFor({ state: "attached" });
    const settings = page.getByRole("heading", { level: 1, name: "Settings" });
    await expect(page.getByRole("tab", { name: "Inbox" })).toHaveAttribute(
      "aria-selected",
      "true",
    );
    await page.getByRole("tab", { name: "Settings" }).click();
    await expect(page).toHaveURL("/login");
    await expect(page.getByTestId("login")).toBeVisible();
    await expect(settings).toHaveCount(0);
    await page.evaluate(async () => {
      Reflect.deleteProperty(globalThis, "settingsGuard");
      await globalThis.appGoto("/", { invalidateAll: true });
    });
    await expect(page).toHaveURL("/");
    await page.getByRole("tab", { name: "Settings" }).click();
    await expect(page).toHaveURL("/settings");
    await expect(settings).toBeVisible();
    await expect(page.getByTestId("login")).toHaveCount(0);
  });
});
