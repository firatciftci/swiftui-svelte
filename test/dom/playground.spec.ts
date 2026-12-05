import type { Page } from "playwright/test";
import process from "node:process";
import { expect, test } from "playwright/test";

test.use({ baseURL: process.env.SN_CATALOG_URL });

async function openScrollIntoView(page: Page): Promise<void> {
  await page.goto("/");
  const section = page.getByText("Navigation", { exact: true });
  await expect(async () => {
    await page.getByRole("tab", { name: "Playground" }).click();
    await expect(section).toBeVisible({ timeout: 1000 });
  }).toPass();
  await section.click();
  await page
    .getByRole("button", { name: "Open a list that scrolls to new rows" })
    .click();
  await expect(
    page.getByTestId("new-rows").getByText("Row 1", { exact: true }),
  ).toBeVisible();
}

for (const kind of ["List", "Scrolling div"]) {
  for (const button of [
    "Add 20 rows and scroll",
    "Add 20 rows and scroll a frame later",
  ]) {
    test(`the scroll into view screen reaches a new row: ${kind}, ${button}`, async ({
      page,
    }) => {
      await openScrollIntoView(page);
      await page.getByRole("radio", { name: kind }).click();
      for (let round = 1; round <= 5; round += 1) {
        const last = 30 + 20 * round;
        await page.getByRole("button", { name: button, exact: true }).click();
        await expect(page.getByTestId("scroll-target")).toHaveText(
          `Scrolled to row ${String(last)}`,
        );
        await expect(
          page
            .getByTestId("new-rows")
            .getByText(`Row ${String(last)}`, { exact: true }),
        ).toBeInViewport();
      }
    });
  }
}
