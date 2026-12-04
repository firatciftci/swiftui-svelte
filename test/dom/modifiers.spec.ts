import type { Page } from "playwright/test";
import { expect, test } from "playwright/test";

type Styles = Record<string, string>;

async function stylesOf(
  page: Page,
  testID: string,
  properties: Array<string>,
): Promise<Styles> {
  return page.getByTestId(testID).evaluate((element, names) => {
    const computed = getComputedStyle(element);
    return Object.fromEntries(
      names.map((name) => [name, computed.getPropertyValue(name)]),
    );
  }, properties);
}

async function expectStyles(
  page: Page,
  testID: string,
  expected: Styles,
): Promise<void> {
  await expect
    .poll(async () => stylesOf(page, testID, Object.keys(expected)))
    .toEqual(expected);
}

async function expectShadow(
  page: Page,
  testID: string,
  blur: string | null,
): Promise<void> {
  await expect
    .poll(async () => {
      const styles = await stylesOf(page, testID, ["filter"]);
      return styles.filter;
    })
    .toMatch(
      blur == null
        ? /^none$/
        : new RegExp(String.raw`^drop-shadow\(.*\b${blur}\b.*\)$`),
    );
}

test.describe("static modifiers without JavaScript", () => {
  test.use({ javaScriptEnabled: false });

  test("the server renders each family as a style", async ({ page }) => {
    await page.goto("/modifiers");
    await expectStyles(page, "static-padding", {
      "padding-top": "16px",
      "padding-left": "16px",
      "padding-bottom": "16px",
      "padding-right": "16px",
    });
    await expectStyles(page, "static-frame", {
      width: "120px",
      height: "40px",
    });
    await expectStyles(page, "static-colors", {
      color: "rgb(255, 59, 48)",
      "background-color": "rgb(242, 242, 247)",
    });
    await expectStyles(page, "static-opacity", { opacity: "0.5" });
    await expectStyles(page, "static-radius", {
      "border-top-left-radius": "12px",
      "background-color": "rgb(0, 122, 255)",
    });
    await expectShadow(page, "static-shadow", "6px");
    await expectStyles(page, "static-offset", {
      transform: "matrix(1, 0, 0, 1, 10, 5)",
    });
    await expectStyles(page, "static-hidden", { visibility: "hidden" });
    await expectStyles(page, "static-disabled", { "pointer-events": "none" });
    await expect(page.getByTestId("static-disabled")).toHaveAttribute(
      "aria-disabled",
      "true",
    );
    await expect(page.getByTestId("disabled-link")).toHaveAttribute(
      "aria-disabled",
      "true",
    );
  });

  test("the server renders dynamic values from their first state", async ({
    page,
  }) => {
    await page.goto("/modifiers");
    await expectStyles(page, "dynamic-padding", { "padding-top": "8px" });
    await expectStyles(page, "dynamic-frame", { width: "100px" });
    await expectStyles(page, "dynamic-colors", { color: "rgb(52, 199, 89)" });
    await expectStyles(page, "dynamic-opacity", { opacity: "1" });
    await expectStyles(page, "dynamic-radius", {
      "border-top-left-radius": "4px",
    });
    await expectShadow(page, "dynamic-shadow", null);
    await expectStyles(page, "dynamic-offset", {
      transform: "matrix(1, 0, 0, 1, 0, 0)",
    });
    await expectStyles(page, "dynamic-hidden", { visibility: "visible" });
    await expectStyles(page, "dynamic-disabled", { "pointer-events": "auto" });
    await expect(page.getByTestId("dynamic-disabled")).not.toHaveAttribute(
      "aria-disabled",
    );
  });
});

test("dynamic modifiers follow state", async ({ page }) => {
  await page.goto("/modifiers");
  await page.locator("html[data-hydrated]").waitFor({ state: "attached" });
  await page.getByTestId("toggle").click();
  await expectStyles(page, "dynamic-padding", { "padding-top": "24px" });
  await expectStyles(page, "dynamic-frame", { width: "200px" });
  await expectStyles(page, "dynamic-colors", { color: "rgb(0, 122, 255)" });
  await expectStyles(page, "dynamic-opacity", { opacity: "0.25" });
  await expectStyles(page, "dynamic-radius", {
    "border-top-left-radius": "20px",
  });
  await expectShadow(page, "dynamic-shadow", "10px");
  await expectStyles(page, "dynamic-offset", {
    transform: "matrix(1, 0, 0, 1, 30, 0)",
  });
  await expectStyles(page, "dynamic-hidden", { visibility: "hidden" });
  await expectStyles(page, "dynamic-disabled", { "pointer-events": "none" });
  await expect(page.getByTestId("dynamic-disabled")).toHaveAttribute(
    "aria-disabled",
    "true",
  );
});

test("named colors follow dark mode", async ({ page }) => {
  await page.emulateMedia({ colorScheme: "dark" });
  await page.goto("/modifiers");
  await expectStyles(page, "static-colors", {
    color: "rgb(255, 69, 58)",
    "background-color": "rgb(28, 28, 30)",
  });
});

test("a disabled link ignores Enter and says it's disabled", async ({
  page,
}) => {
  await page.goto("/modifiers");
  await page.locator("html[data-hydrated]").waitFor({ state: "attached" });
  const link = page.getByTestId("disabled-link");
  await expect(link).toHaveAttribute("aria-disabled", "true");
  await expect(link).toHaveJSProperty("disabled", true);
  await link.focus();
  await page.keyboard.press("Enter");
  await link.dispatchEvent("click");
  await expect(page.getByTestId("follows")).toHaveText("Follows: 0");
});

test("a disabled container keeps the keyboard out until it's enabled again", async ({
  page,
}) => {
  await page.goto("/modifiers");
  await page.locator("html[data-hydrated]").waitFor({ state: "attached" });
  const before = page.getByTestId("before-locked");
  const after = page.getByTestId("after-locked");
  const button = page.getByTestId("locked-button");
  const link = page.getByTestId("locked-link");
  const boxLink = page.getByTestId("locked-box-link");

  for (const name of ["locked-stack", "locked-box"])
    await expect(page.getByTestId(name)).toHaveAttribute(
      "aria-disabled",
      "true",
    );
  for (const control of ["locked-input", "locked-box-input", "locked-button"])
    await expect(page.getByTestId(control)).toHaveJSProperty("disabled", true);
  for (const locked of [link, boxLink]) {
    await expect(locked).toHaveAttribute("aria-disabled", "true");
    await expect(locked).toHaveAttribute("tabindex", "-1");
  }
  await before.focus();
  await page.keyboard.press("Tab");
  await expect(after).toBeFocused();
  await link.dispatchEvent("click");
  await button.dispatchEvent("click");
  await expect(page).toHaveURL(/\/modifiers$/);
  await expect(page.getByTestId("presses")).toHaveText("Presses: 0");

  await page.getByTestId("lock").click();
  await expect(button).toBeEnabled();
  await expect(button).toHaveJSProperty("disabled", false);
  await expect(link).not.toHaveAttribute("aria-disabled");
  await expect(link).not.toHaveAttribute("tabindex");
  await expect(boxLink).not.toHaveAttribute("aria-disabled");
  await expect(boxLink).toHaveAttribute("tabindex", "0");
  await before.focus();
  await page.keyboard.press("Tab");
  await expect(page.getByTestId("locked-input")).toBeFocused();
  await button.focus();
  await page.keyboard.press("Enter");
  await expect(page.getByTestId("presses")).toHaveText("Presses: 1");

  await page.getByTestId("lock").click();
  await expect(button).toHaveJSProperty("disabled", true);
  await before.focus();
  await page.keyboard.press("Tab");
  await expect(after).toBeFocused();
});
