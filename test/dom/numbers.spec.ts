import type { Locator, Page } from "playwright/test";
import { expect, test } from "playwright/test";

async function open(page: Page): Promise<void> {
  await page.goto("/numbers");
  await page.locator("html[data-hydrated]").waitFor({ state: "attached" });
}

async function commit(field: Locator, text: string): Promise<void> {
  await field.fill(text);
  await field.blur();
}

test.describe("input type=number with format", () => {
  test.use({ locale: "en-US" });

  test("shows the number in its format and commits it when the field loses focus", async ({
    page,
  }) => {
    await open(page);
    const price = page.getByRole("textbox", { name: "Price" });
    await expect(price).toHaveValue("$9.99");
    await expect(price).toHaveAttribute("placeholder", "Price");
    await expect(price).toHaveAttribute("inputmode", "decimal");
    await price.fill("$12.50");
    await expect(page.getByTestId("price")).toHaveText("Price: 9.99");
    await price.blur();
    await expect(price).toHaveValue("$12.50");
    await expect(page.getByTestId("price")).toHaveText("Price: 12.5");
    await expect(page.getByTestId("events")).toHaveText(
      "focus, input 12.5 12.5, change 12.5, blur",
    );
    await commit(price, "12.5");
    await expect(page.getByTestId("events")).toHaveText(
      "focus, input 12.5 12.5, change 12.5, blur, focus, blur",
    );
    await commit(price, " ");
    await expect(price).toHaveValue("");
    await expect(page.getByTestId("price")).toHaveText("Price: empty");
    await expect(page.getByTestId("events")).toContainText(
      "focus, input  NaN, change , blur",
    );
  });

  test("text that doesn't parse sets validity.badInput and blocks the submit", async ({
    page,
  }) => {
    await open(page);
    const price = page.getByRole("textbox", { name: "Price" });
    for (const text of ["abc", "12abc", "1e5", "$"]) {
      await commit(price, text);
      await expect(price).toHaveValue(text);
      await expect(price).toHaveAttribute("aria-invalid", "true");
      await expect(page.getByTestId("price")).toHaveText("Price: 9.99");
    }
    await expect(page.getByTestId("events")).not.toContainText("input");
    const real = page.getByTestId("amount");
    expect(
      await real.evaluate((element: HTMLInputElement) => [
        element.validity.badInput,
        element.validity.valid,
        element.value,
        element.validationMessage,
      ]),
    ).toEqual([true, false, "9.99", "Enter a number."]);
    await page.getByRole("button", { name: "Check price" }).click();
    await expect(page.getByTestId("status")).toHaveText("Enter a number. true");
    await expect(page.getByTestId("submitted")).toHaveText("");
    await expect(price).toBeFocused();
    await commit(price, "1,250.5");
    await expect(price).not.toHaveAttribute("aria-invalid");
    await expect(price).toHaveValue("$1,250.50");
    await expect(page.getByTestId("price")).toHaveText("Price: 1250.5");
    expect(
      await real.evaluate((element: HTMLInputElement) => [
        element.validity.badInput,
        element.validity.valid,
      ]),
    ).toEqual([false, true]);
    await page.getByRole("button", { name: "Check price" }).click();
    await expect(page.getByTestId("status")).toHaveText("Submitted");
    expect(
      JSON.parse(await page.getByTestId("submitted").innerText()),
    ).toMatchObject({ price: "1250.5", share: "0.25", amount: "1234.5" });
  });

  test("a value set from state shows in the format and clears bad input", async ({
    page,
  }) => {
    await open(page);
    const price = page.getByRole("textbox", { name: "Price" });
    await commit(price, "abc");
    await page.getByRole("button", { name: "Set 42" }).click();
    await expect(price).toHaveValue("$42.00");
    await expect(price).not.toHaveAttribute("aria-invalid");
    expect(
      await page
        .getByTestId("amount")
        .evaluate((element: HTMLInputElement) => element.validity.badInput),
    ).toBe(false);
  });

  test("format changes after mount", async ({ page }) => {
    await open(page);
    const price = page.getByRole("textbox", { name: "Price" });
    await page.getByRole("button", { name: "Use percent" }).click();
    await expect(price).toHaveValue("999%");
    await commit(price, "40%");
    await expect(page.getByTestId("price")).toHaveText("Price: 0.4");
    await expect(price).toHaveValue("40%");
  });

  test("bind:value round-trips a percent", async ({ page }) => {
    await open(page);
    const share = page.getByRole("textbox", { name: "Share" });
    await expect(share).toHaveValue("25%");
    await commit(share, "40%");
    await expect(page.getByTestId("share")).toHaveText("Share: 0.4");
    await commit(share, "15");
    await expect(page.getByTestId("share")).toHaveText("Share: 0.15");
    await expect(share).toHaveValue("15%");
  });

  test("Return commits the number and submits the form", async ({ page }) => {
    await open(page);
    const price = page.getByRole("textbox", { name: "Price" });
    await price.fill("7");
    await price.press("Enter");
    await expect(page.getByTestId("price")).toHaveText("Price: 7");
    await expect(page.getByTestId("status")).toHaveText("Submitted");
    await expect(price).toHaveValue("$7.00");
  });

  test("the label focuses the field and the arrow keys step it", async ({
    page,
  }) => {
    await open(page);
    await page.getByText("Amount", { exact: true }).click();
    const amount = page.getByRole("textbox", { name: "Amount" });
    await expect(amount).toBeFocused();
    await page.keyboard.press("ArrowUp");
    await expect(page.getByTestId("amount-value")).toHaveText("Amount: 1235.5");
    await expect(amount).toHaveValue("1,235.5");
  });

  test("ignores a format that isn't an object and a currency that isn't a code", async ({
    page,
  }) => {
    await open(page);
    await expect(page.getByRole("spinbutton", { name: "Plain" })).toBeVisible();
    await expect(
      page.getByRole("textbox", { name: "Odd currency" }),
    ).toHaveValue("3");
  });

  test("the server renders the number input without its format", async ({
    page,
  }) => {
    const response = await page.request.get("/numbers");
    const html = await response.text();
    expect(html).toContain('name="price" type="number"');
    expect(html).not.toContain("format=");
  });
});

const locales = [
  {
    locale: "en-US",
    shown: "1,234.5",
    typed: "2,345.25",
    price: "$9.99",
    share: "25%",
  },
  {
    locale: "de-DE",
    shown: "1.234,5",
    typed: "2.345,25",
    price: "9,99\u{A0}$",
    share: "25\u{A0}%",
  },
];

for (const { locale, shown, typed, price, share } of locales) {
  test.describe(`number format in ${locale}`, () => {
    test.use({ locale });

    test("formats and parses with the locale's separators", async ({
      page,
    }) => {
      await open(page);
      const amount = page.getByRole("textbox", { name: "Amount" });
      await expect(amount).toHaveValue(shown);
      await expect(page.getByRole("textbox", { name: "Price" })).toHaveValue(
        price,
      );
      await expect(page.getByRole("textbox", { name: "Share" })).toHaveValue(
        share,
      );
      await commit(amount, typed);
      await expect(page.getByTestId("amount-value")).toHaveText(
        "Amount: 2345.25",
      );
      await expect(amount).toHaveValue(typed);
      await commit(amount, locale === "de-DE" ? "12,75" : "12.75");
      await expect(page.getByTestId("amount-value")).toHaveText(
        "Amount: 12.75",
      );
    });
  });
}
