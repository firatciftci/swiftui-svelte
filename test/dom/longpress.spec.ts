import { expect, test } from "playwright/test";

test("the longpress attachment runs after a hold, captures the pointer, and swallows the click", async ({
  page,
}) => {
  await page.goto("/longpress");
  await page.locator("html[data-hydrated]").waitFor({ state: "attached" });
  const card = page.getByTestId("card");
  const result = page.getByTestId("result");
  await card.click();
  await expect(result).toHaveText("Clicks 1, presses 0, captured false");
  const box = await card.boundingBox();
  if (box == null) throw new Error("The card has no box.");
  const x = box.x + box.width / 2;
  const y = box.y + box.height / 2;
  await page.mouse.move(x, y);
  await page.mouse.down();
  await page.mouse.move(x + 4, y);
  await expect(result).toHaveText("Clicks 1, presses 1, captured false");
  await page.mouse.move(x + 300, y + 300, { steps: 5 });
  await page.mouse.up();
  await expect(result).toHaveText("Clicks 1, presses 1, captured true");
  await page.mouse.move(x, y);
  await page.mouse.down();
  await expect(result).toHaveText("Clicks 1, presses 2, captured true");
  await page.mouse.up();
  await card.click();
  await expect(result).toHaveText("Clicks 2, presses 2, captured true");
});

test("the longpress attachment gives up when the mouse leaves before the hold", async ({
  page,
}) => {
  await page.goto("/longpress");
  await page.locator("html[data-hydrated]").waitFor({ state: "attached" });
  const card = page.getByTestId("card");
  const result = page.getByTestId("result");
  const box = await card.boundingBox();
  if (box == null) throw new Error("The card has no box.");
  await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
  await page.mouse.down();
  await page.mouse.move(box.x + box.width / 2, box.y + box.height + 200);
  await page.mouse.up();
  await page.waitForTimeout(800);
  await card.click();
  await expect(result).toHaveText("Clicks 1, presses 0, captured false");
});
