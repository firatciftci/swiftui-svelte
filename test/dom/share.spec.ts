import type { Page } from "playwright/test";
import { expect, test } from "playwright/test";

type Shared = {
  title?: string;
  text?: string;
  url?: string;
  files?: Array<string>;
};

declare global {
  var shared: Array<Shared>;
  var copied: Array<string>;
  var shareElement: HTMLElement | undefined;
}

async function openShare(
  page: Page,
  options: { webShare: boolean; files: boolean; rejection?: string },
): Promise<void> {
  await page.addInitScript(({ webShare, files, rejection }) => {
    Object.assign(globalThis, { shared: [], copied: [] });
    Object.defineProperty(navigator, "clipboard", {
      configurable: true,
      value: {
        writeText: async (text: string) => {
          await Promise.resolve();
          globalThis.copied.push(text);
        },
      },
    });
    if (!webShare) {
      Reflect.deleteProperty(Navigator.prototype, "share");
      Reflect.deleteProperty(Navigator.prototype, "canShare");
      return;
    }
    Object.defineProperties(Navigator.prototype, {
      share: {
        configurable: true,
        writable: true,
        value: async ({ files: shared, ...data }: ShareData) => {
          await Promise.resolve();
          if (rejection != null) throw new DOMException("No", rejection);
          globalThis.shared.push(
            shared == null
              ? data
              : { ...data, files: shared.map((file) => file.name) },
          );
        },
      },
      canShare: {
        configurable: true,
        writable: true,
        value: (data: ShareData) => files || data.files == null,
      },
    });
  }, options);
  await page.goto("/share");
  await page.locator("html[data-hydrated]").waitFor({ state: "attached" });
}

async function shared(page: Page): Promise<Array<Shared>> {
  return page.evaluate(() => globalThis.shared);
}

async function copied(page: Page): Promise<Array<string>> {
  return page.evaluate(() => globalThis.copied);
}

test.describe("sn-share with the Web Share API", () => {
  test("shares the item with the subject and the message", async ({ page }) => {
    await openShare(page, { webShare: true, files: true });
    const button = page.getByTestId("share-link");
    await expect(button).toHaveAccessibleName("Share");
    await button.click();
    await page.getByTestId("share-text").click();
    await expect(page.getByTestId("share-text")).toHaveText("Share the list");
    expect(await shared(page)).toEqual([
      {
        title: "Svelte",
        text: "Have a look at Svelte.",
        url: "https://svelte.dev/",
      },
      { text: "Buy milk" },
    ]);
    expect(await copied(page)).toEqual([]);
    expect(
      await button.evaluate((element) => globalThis.shareElement === element),
    ).toBe(true);
  });

  test("shares files when the browser can share them", async ({ page }) => {
    await openShare(page, { webShare: true, files: true });
    await expect(page.getByTestId("share-file")).toHaveText("Send the notes");
    await page.getByTestId("share-file").click();
    await page.getByTestId("share-all").click();
    expect(await shared(page)).toEqual([
      { text: "The notes", files: ["Notes.txt"] },
      {
        url: "https://svelte.dev/",
        text: "Call Sam\nhttps://kit.svelte.dev/",
        files: ["Notes.txt"],
      },
    ]);
  });

  test("leaves files out when the browser can't share them", async ({
    page,
  }) => {
    await openShare(page, { webShare: true, files: false });
    await page.getByTestId("share-file").click();
    await page.getByTestId("share-all").click();
    expect(await shared(page)).toEqual([
      { text: "The notes" },
      { url: "https://svelte.dev/", text: "Call Sam\nhttps://kit.svelte.dev/" },
    ]);
  });

  test("never shares a script URL", async ({ page }) => {
    await openShare(page, { webShare: true, files: true });
    await expect(page.getByTestId("share-hostile")).toBeDisabled();
    await page.getByTestId("share-hostile-mixed").click();
    await page.getByTestId("change-link").click();
    await page.getByTestId("share-link").click();
    expect(await shared(page)).toEqual([
      { text: "Hello" },
      { title: "Svelte", text: "Have a look at Svelte." },
    ]);
  });

  test("disabled set after mount stops the button until it's cleared", async ({
    page,
  }) => {
    await openShare(page, { webShare: true, files: true });
    const button = page.getByTestId("share-link");
    await page.getByTestId("lock").click();
    await expect(button).toBeDisabled();
    await expect(button).toHaveAttribute("aria-disabled", "true");
    await button.dispatchEvent("click");
    expect(await shared(page)).toEqual([]);
    await page.getByTestId("lock").click();
    await expect(button).toBeEnabled();
    await button.click();
    expect(await shared(page)).toHaveLength(1);
  });
});

test.describe("sn-share when the Web Share API fails", () => {
  test("copies the item when sharing fails", async ({ page }) => {
    await openShare(page, {
      webShare: true,
      files: true,
      rejection: "NotAllowedError",
    });
    await page.getByTestId("share-text").click();
    await expect(page.getByTestId("share-text")).toHaveText("Copied");
    expect(await copied(page)).toEqual(["Buy milk"]);
  });

  test("copies nothing when the person cancels", async ({ page }) => {
    await openShare(page, {
      webShare: true,
      files: true,
      rejection: "AbortError",
    });
    await page.getByTestId("share-text").click();
    await expect(page.getByTestId("share-text")).toHaveText("Share the list");
    expect(await copied(page)).toEqual([]);
  });
});

test.describe("sn-share without the Web Share API", () => {
  test("copies the link and says so", async ({ page }) => {
    await openShare(page, { webShare: false, files: false });
    const button = page.getByTestId("share-link");
    await expect(button).toHaveText("Copy Link");
    await button.click();
    await expect(button).toHaveText("Copied");
    await expect(
      page.getByRole("status").filter({ hasText: "Copied" }),
    ).toHaveCount(1);
    expect(await copied(page)).toEqual(["https://svelte.dev/"]);
    await page.getByTestId("share-text").click();
    expect(await copied(page)).toEqual(["https://svelte.dev/", "Buy milk"]);
  });

  test("never copies a script URL", async ({ page }) => {
    await openShare(page, { webShare: false, files: false });
    await expect(page.getByTestId("share-hostile")).toBeDisabled();
    await expect(page.getByTestId("share-file")).toBeDisabled();
    await page.getByTestId("change-link").click();
    await expect(page.getByTestId("share-link")).toBeDisabled();
    await page.getByTestId("share-hostile-mixed").click();
    expect(await copied(page)).toEqual(["Hello"]);
  });

  test("stays disabled when a lock ends while nothing can be copied", async ({
    page,
  }) => {
    await openShare(page, { webShare: false, files: false });
    const button = page.getByTestId("share-link");
    await page.getByTestId("lock").click();
    await page.getByTestId("change-link").click();
    await page.getByTestId("lock").click();
    await expect(button).toBeDisabled();
  });
});
