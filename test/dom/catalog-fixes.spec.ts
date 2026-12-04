import { expect, test } from "playwright/test";

test("a hidden tab hides its screen's toolbar", async ({ page }) => {
  await page.goto("/tabs");
  await expect(page.getByTestId("first-action")).toBeVisible();
  await expect(async () => {
    await page.getByRole("tab", { name: "Second" }).click();
    await expect(page.getByTestId("second")).toBeVisible({ timeout: 1000 });
  }).toPass();
  await expect(page.getByTestId("first-action")).toBeHidden();
});

test("ModeWatcher sets the page's color scheme", async ({ page }) => {
  await page.goto("/mode");
  const html = page.locator("html");
  await expect(async () => {
    await page.getByTestId("dark").click();
    await expect(html).toHaveClass(/\bdark\b/, { timeout: 1000 });
  }).toPass();
  await expect(page.getByTestId("mode")).toHaveText("dark");
  expect(
    await html.evaluate((element) => getComputedStyle(element).colorScheme),
  ).toBe("dark");
  await page.getByTestId("light").click();
  await expect(html).toHaveClass(/\blight\b/);
  await expect(html).not.toHaveClass(/\bdark\b/);
});

test("the server renders a page whose modules read localStorage", async ({
  request,
}) => {
  const response = await request.get("/mode");
  expect(response.status()).toBe(200);
  expect(await response.text()).toContain('data-testid="dark"');
});

test("bind:selection on a textarea follows the caret both ways", async ({
  page,
}) => {
  await page.goto("/selection");
  const notes = page.getByTestId("notes");
  const range = page.getByTestId("range");
  await expect(async () => {
    await page.getByTestId("select-world").click();
    await expect(range).toHaveText("6-11", { timeout: 1000 });
  }).toPass();
  expect(
    await notes.evaluate((element: HTMLTextAreaElement) => [
      element.selectionStart,
      element.selectionEnd,
    ]),
  ).toEqual([6, 11]);
  await notes.click();
  await notes.press("End");
  await expect(range).toHaveText("11-11");
  await notes.press("Shift+ArrowLeft");
  await expect(range).toHaveText("10-11");
});

test("hairlineWidth() and platformColor() become CSS", async ({ page }) => {
  await page.goto("/selection");
  const style = await page.getByTestId("hairline").evaluate((element) => {
    const computed = getComputedStyle(element);
    return {
      border: computed.borderTopStyle,
      width: Number(computed.borderTopWidth.slice(0, -2)),
      color: computed.color,
    };
  });
  expect(style.border).toBe("solid");
  expect(style.width).toBeGreaterThan(0);
  expect(style.width).toBeLessThanOrEqual(1);
  expect(style.color).toBe("rgb(142, 142, 147)");
});
