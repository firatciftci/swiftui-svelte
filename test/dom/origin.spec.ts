import type { Page } from "playwright/test";
import { expect, test } from "playwright/test";

declare global {
  var appGoto: (
    href: string,
    options?: { invalidateAll?: boolean },
  ) => Promise<void>;
}

const inApp = /^\/(?![/\\])/;

const targets: Array<{ href: string; goto: string | null; redirect: string }> =
  [
    {
      href: "/x/..//evil.com/phish",
      goto: "/evil.com/phish",
      redirect: "/evil.com/phish",
    },
    { href: String.raw`/\evil.com`, goto: null, redirect: "/" },
    {
      href: "/%2F%2Fevil.com",
      goto: "/%2F%2Fevil.com",
      redirect: "/%2F%2Fevil.com",
    },
    { href: "//evil.com", goto: null, redirect: "/" },
  ];

function escape(href: string): string {
  return `/escape?to=${encodeURIComponent(href)}`;
}

async function shield(page: Page): Promise<void> {
  await page.route(
    (url) => url.hostname.endsWith("evil.com"),
    async (route) => route.abort(),
  );
}

async function open(page: Page): Promise<void> {
  await shield(page);
  await page.goto("/");
  await page.locator("html[data-hydrated]").waitFor({ state: "attached" });
}

async function length(page: Page): Promise<number> {
  return page.evaluate(() => history.length);
}

async function expectInbox(page: Page): Promise<void> {
  await expect(page).toHaveURL("/");
  await expect(
    page.getByRole("heading", { level: 1, name: "Inbox" }),
  ).toBeVisible();
}

async function expectLanded(
  page: Page,
  path: string | null,
  before: number,
): Promise<void> {
  if (path == null || path === "/") {
    await expectInbox(page);
    expect(await length(page)).toBe(before);
    return;
  }
  await expect(page).toHaveURL(path);
  const back = page.getByRole("link", { name: "Back to Inbox" });
  await expect(back).toHaveAttribute("href", "/");
  const hrefs = await page
    .locator("a")
    .evaluateAll((links) => links.map((link) => link.getAttribute("href")));
  for (const href of hrefs) expect(href ?? "/").toMatch(/^(?![/\\]{2})/);
  expect(new URL(page.url()).pathname).toMatch(inApp);
  expect(await length(page)).toBe(before + 1);
  await page.goBack();
  await expectInbox(page);
}

test.describe("navigation targets stay on the app's origin", () => {
  for (const target of targets) {
    test(`goto ${target.href}`, async ({ page }) => {
      await open(page);
      const before = await length(page);
      const isRejected = await page.evaluate(async (href) => {
        try {
          await globalThis.appGoto(href);
          return false;
        } catch {
          return true;
        }
      }, target.href);
      expect(isRejected).toBe(target.goto == null);
      await expectLanded(page, target.goto, before);
    });

    test(`a client redirect to ${target.href}`, async ({ page }) => {
      await open(page);
      const before = await length(page);
      await page.evaluate(
        async (href) => globalThis.appGoto(href),
        escape(target.href),
      );
      await expectLanded(page, target.redirect, before);
    });

    test(`a server redirect to ${target.href}`, async ({ page, request }) => {
      const response = await request.get(escape(target.href), {
        maxRedirects: 0,
      });
      expect(response.status()).toBe(302);
      const location = response.headers().location ?? "";
      expect(location).toMatch(inApp);
      expect(location).toBe(target.redirect);
      await shield(page);
      await page.goto(escape(target.href));
      expect(new URL(page.url()).pathname).toMatch(inApp);
      await expect(page).toHaveURL(target.redirect);
    });
  }
});
