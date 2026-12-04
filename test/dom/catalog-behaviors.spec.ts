import process from "node:process";
import { expect, test } from "playwright/test";
import { openPage } from "./catalog-page.ts";

test.use({ baseURL: process.env.SN_CATALOG_URL });

test("the Size and visibility page shows the stack's real width", async ({
  page,
}) => {
  await openPage(page, "lifecycle");
  const text = page.getByText(/^This stack is \d+ points wide\.$/);
  await expect(text).not.toHaveText("This stack is 0 points wide.");
  const width = await text.evaluate((paragraph) =>
    Math.round(paragraph.parentElement?.getBoundingClientRect().width ?? 0),
  );
  await expect(text).toHaveText(`This stack is ${String(width)} points wide.`);
});

test("the focus page moves focus between the fields through bind:focus", async ({
  page,
}) => {
  await openPage(page, "focus");
  await page.getByRole("button", { name: "Edit email" }).dispatchEvent("click");
  await expect(page.getByTestId("email-field")).toBeFocused();
  await expect(page.getByTestId("focus-result")).toHaveText("Focused: email");
  await page.getByTestId("password-field").click();
  await expect(page.getByTestId("focus-result")).toHaveText(
    "Focused: password",
  );
  await page.getByTestId("filter-field").click();
  await expect(page.getByTestId("focus-result")).toHaveText("Focused: none");
  await expect(page.getByTestId("follow-result")).toHaveText(
    "Focus changes: 1, last: 1",
  );
});

test("the div page scrolls a row to the top through bind:scrollid", async ({
  page,
}) => {
  await openPage(page, "div");
  await page.getByRole("button", { name: "Show row 15" }).click();
  await expect(page.getByTestId("scroll-top")).toHaveText("Top row: 15");
  const offset = await page.getByTestId("rows").evaluate((rows) => {
    const row = [...rows.children].find(
      (child) => child.textContent.trim() === "Row 15",
    );
    return (
      (row?.getBoundingClientRect().top ?? NaN) -
      rows.getBoundingClientRect().top -
      rows.clientTop
    );
  });
  expect(Math.abs(offset)).toBeLessThan(1);
});
