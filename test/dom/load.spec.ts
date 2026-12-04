import type { Locator, Page, Response } from "playwright/test";
import { expect, test } from "playwright/test";

function screen(page: Page, n: number): Locator {
  return page.getByRole("region", { name: `Load ${String(n)}` });
}

function loaded(page: Page, n: number): Locator {
  return screen(page, n).getByTestId("loaded");
}

async function open(page: Page, path: string): Promise<Response | null> {
  const response = await page.goto(path);
  await page.locator("html[data-hydrated]").waitFor({ state: "attached" });
  return response;
}

async function mark(page: Page): Promise<void> {
  await page.evaluate(() => {
    document.documentElement.dataset.document = "kept";
  });
}

async function expectSameDocument(page: Page): Promise<void> {
  await expect(page.locator("html")).toHaveAttribute("data-document", "kept");
}

test.describe("load without JavaScript", () => {
  test.use({ javaScriptEnabled: false });

  test("the server runs load and renders its data", async ({ page }) => {
    const response = await page.goto("/loads/4");
    expect(response?.status()).toBe(200);
    await expect(page).toHaveTitle("Load 4");
    await expect(page.getByTestId("loaded")).toHaveText(
      /^Load 4, run \d+ in the server$/,
    );
  });

  test("a failed load answers with the thrown status and the error screen", async ({
    page,
  }) => {
    const missing = await page.goto("/messages/99");
    expect(missing?.status()).toBe(404);
    await expect(
      page.getByText("There's no message with that ID."),
    ).toBeVisible();
    const broken = await page.goto("/broken");
    expect(broken?.status()).toBe(500);
    await expect(page.getByText("Internal Error")).toBeVisible();
    await expect(page.getByTestId("broken")).toHaveCount(0);
  });

  test("a custom redirect status reaches the response", async ({ request }) => {
    const response = await request.get("/moved", { maxRedirects: 0 });
    expect(response.status()).toBe(301);
    expect(response.headers().location).toBe("/messages/3");
  });

  test("a custom error status reaches the response", async ({ page }) => {
    const response = await page.goto("/teapot");
    expect(response?.status()).toBe(418);
    await expect(page.getByText("Short and stout.")).toBeVisible();
  });

  test("an unknown path answers 404 with the not-found screen", async ({
    page,
  }) => {
    const response = await page.goto("/nowhere");
    expect(response?.status()).toBe(404);
    await expect(page.getByText("Not Found")).toBeVisible();
  });

  test("a redirect from load answers with its status and location", async ({
    page,
    request,
  }) => {
    const response = await request.get("/latest", { maxRedirects: 0 });
    expect(response.status()).toBe(302);
    expect(response.headers().location).toBe("/messages/3");
    await page.goto("/latest");
    await expect(page).toHaveURL("/messages/3");
    await expect(
      page.getByRole("heading", { level: 1, name: "On structure" }),
    ).toBeVisible();
  });
});

test.describe("load", () => {
  test("hydration reruns load in the browser", async ({ page }) => {
    await open(page, "/loads/1");
    await expect(loaded(page, 1)).toHaveText("Load 1, run 1 in the browser");
  });

  test("client navigation runs the next screen's load", async ({ page }) => {
    await open(page, "/loads/1");
    await mark(page);
    await screen(page, 1).getByRole("link", { name: "Next" }).click();
    await expect(page).toHaveURL("/loads/2");
    await expect(loaded(page, 2)).toHaveText("Load 2, run 1 in the browser");
    await page.goBack();
    await expect(page).toHaveURL("/loads/1");
    await expect(screen(page, 2)).toHaveCount(0);
    await screen(page, 1).getByRole("link", { name: "Next" }).click();
    await expect(loaded(page, 2)).toHaveText("Load 2, run 2 in the browser");
    await expectSameDocument(page);
  });

  test("invalidate and invalidateAll rerun load", async ({ page }) => {
    await open(page, "/loads/1");
    await page.getByTestId("invalidate").click();
    await expect(loaded(page, 1)).toHaveText("Load 1, run 2 in the browser");
    await page.getByTestId("invalidate-all").click();
    await expect(loaded(page, 1)).toHaveText("Load 1, run 3 in the browser");
  });

  test("preloadData runs load once for the navigation that follows", async ({
    page,
  }) => {
    await open(page, "/loads/1");
    await page.getByTestId("preload").click();
    await expect(page.getByTestId("preloaded")).toHaveText("200: 2");
    await screen(page, 1).getByRole("link", { name: "Next" }).click();
    await expect(page).toHaveURL("/loads/2");
    await expect(loaded(page, 2)).toHaveText("Load 2, run 1 in the browser");
  });

  test("a failed load hydrates its error screen and leaves through the back link", async ({
    page,
  }) => {
    const response = await open(page, "/broken");
    expect(response?.status()).toBe(500);
    await expect(page.getByText("Internal Error")).toBeVisible();
    await page.getByRole("link", { name: "Back to Inbox" }).click();
    await expect(page).toHaveURL("/");
    await expect(
      page.getByRole("heading", { level: 1, name: "Inbox" }),
    ).toBeVisible();
  });

  test("a client navigation to a failing load shows the error screen", async ({
    page,
  }) => {
    await open(page, "/loads/1");
    await mark(page);
    await screen(page, 1).getByRole("link", { name: "Broken" }).click();
    await expect(page).toHaveURL("/broken");
    await expect(page.getByText("Internal Error")).toBeVisible();
    await expect(
      page.getByRole("link", { name: "Back to Load 1" }),
    ).toBeVisible();
    await expectSameDocument(page);
  });

  test("a redirect from load sends the client navigation to its target", async ({
    page,
  }) => {
    await open(page, "/loads/1");
    await mark(page);
    await screen(page, 1).getByRole("link", { name: "Latest" }).click();
    await expect(page).toHaveURL("/messages/3");
    await expect(
      page.getByRole("heading", { level: 1, name: "On structure" }),
    ).toBeVisible();
    await expect(
      page.getByRole("link", { name: "Back to Load 1" }),
    ).toBeVisible();
    await expectSameDocument(page);
    await page.goBack();
    await expect(page).toHaveURL("/loads/1");
    await expect(loaded(page, 1)).toBeVisible();
  });
});
