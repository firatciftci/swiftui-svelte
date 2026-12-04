import type { Page } from "playwright/test";
import { Buffer } from "node:buffer";
import { expect, test } from "playwright/test";

test.use({ locale: "en-US", timezoneId: "UTC" });

async function open(page: Page): Promise<void> {
  await page.goto("/forms");
  await page.locator("html[data-hydrated]").waitFor({ state: "attached" });
}

test.describe("form", () => {
  test("focuses the required field, then submits and resets without leaving the page", async ({
    page,
  }) => {
    await open(page);
    const url = page.url();
    const profile = page.getByTestId("profile");
    const name = page.getByPlaceholder("Name", { exact: true });
    await profile.getByRole("button", { name: "Submit" }).click();
    await expect(name).toBeFocused();
    await expect(profile.getByText("Submitted:")).toHaveText("Submitted:");
    await name.fill("Ada");
    await profile.getByRole("checkbox", { name: "Notify me" }).click();
    await name.press("Enter");
    await expect(page.getByTestId("submitted")).toContainText("{");
    const shown = await page.getByTestId("submitted").innerText();
    const submitted: unknown = JSON.parse(shown.replace("Submitted: ", ""));
    expect(submitted).toMatchObject({ name: "Ada", notify: "on" });
    expect(page.url()).toBe(url);
    await profile.getByRole("button", { name: "Reset" }).click();
    await expect(profile.getByText("Resets: 1")).toBeVisible();
    await expect(name).toHaveValue("");
    expect(page.url()).toBe(url);
  });

  test("reset leaves the values that the app didn't reset", async ({
    page,
  }) => {
    await open(page);
    const kept = page.getByPlaceholder("Kept");
    await expect(kept).toHaveValue("Ada");
    await kept.fill("Zed");
    await page.getByRole("button", { name: "Reset" }).click();
    await expect(page.getByText("Resets: 1")).toBeVisible();
    await expect(kept).toHaveValue("Zed");
    await expect(page.getByTestId("typed")).toHaveText("Typed: Zed");
    await page.getByTestId("profile").evaluate((form: HTMLFormElement) => {
      form.reset();
    });
    await expect(page.getByText("Resets: 2")).toBeVisible();
    await expect(kept).toHaveValue("Zed");
    await expect(page.getByTestId("typed")).toHaveText("Typed: Zed");
    await page.getByRole("button", { name: "Type Grace" }).click();
    await expect(kept).toHaveValue("Grace");
  });

  test("buttons in a row run only themselves", async ({ page }) => {
    await open(page);
    await page.getByRole("button", { name: "Tap" }).click();
    await expect(page.getByText("Taps: 1")).toBeVisible();
    await page.getByRole("button", { name: "Right" }).click();
    await expect(page.getByText("Pair: B")).toBeVisible();
    await expect(page.getByText("Submitted:")).toHaveText("Submitted:");
  });

  test("collects the values of named controls, with repeated names as arrays", async ({
    page,
  }) => {
    await open(page);
    await page.getByRole("button", { name: "Send entries" }).click();
    await expect(page.getByTestId("entries-data")).toContainText("{");
    expect(
      JSON.parse(await page.getByTestId("entries-data").innerText()),
    ).toEqual({
      name: "Ada",
      count: "3",
      price: "12.5",
      news: "on",
      tag: ["a", "b"],
      fruit: "pear",
    });
  });

  test("submits implicitly from its only field", async ({ page }) => {
    await open(page);
    await page.getByRole("textbox", { name: "Query" }).press("Enter");
    await expect(page.getByTestId("quick-data")).toHaveText('{"q":"figs"}');
  });

  test("submits without validating when the form says novalidate", async ({
    page,
  }) => {
    await open(page);
    await page.getByRole("button", { name: "Send unchecked" }).click();
    await expect(page.getByTestId("unchecked-data")).toHaveText('{"a":""}');
  });
});

test.describe("file input", () => {
  test("hands the picked file to change and to the submitted data", async ({
    page,
  }) => {
    await open(page);
    await page
      .getByLabel("Photo")
      .setInputFiles({
        name: "dot.png",
        mimeType: "image/png",
        buffer: Buffer.from("png"),
      });
    await expect(page.getByTestId("upload-data")).toHaveText("1");
    await page.getByRole("button", { name: "Upload" }).click();
    await expect(page.getByTestId("upload-data")).toHaveText("1 dot.png");
  });
});

test.describe("fieldset disabled", () => {
  test("disables the controls inside it but not its legend", async ({
    page,
  }) => {
    await open(page);
    const address = page.getByTestId("address");
    const city = address.getByPlaceholder("City");
    const map = address.getByRole("link", { name: "Map" });
    const region = address.getByRole("radiogroup", { name: "Region" });
    await expect(city).toBeEnabled();
    await city.fill("Paris");
    await address.getByRole("checkbox", { name: "Lock the address" }).click();
    await expect(city).toBeDisabled();
    await expect(map).toHaveAttribute("aria-disabled", "true");
    await expect(map).toHaveAttribute("tabindex", "-1");
    await expect(region).toHaveAttribute("aria-disabled", "true");
    await expect(address.getByRole("checkbox", { name: "Keep" })).toBeEnabled();
    await address.getByRole("button", { name: "Legend button" }).click();
    await expect(page.getByTestId("legend-clicks")).toHaveText(
      "Legend clicks: 1",
    );
    await map.click({ force: true });
    expect(page.url()).not.toContain("#map");
    const state = await address.evaluate((form: HTMLFormElement) => ({
      data: [...new FormData(form)],
      valid: form.checkValidity(),
    }));
    expect(state).toEqual({ data: [["kept", "on"]], valid: true });
    await address.getByRole("checkbox", { name: "Lock the address" }).click();
    await expect(city).toBeEnabled();
    await expect(city).toHaveValue("Paris");
    await expect(map).not.toHaveAttribute("aria-disabled");
    await expect(map).not.toHaveAttribute("tabindex");
    await expect(region).not.toHaveAttribute("aria-disabled");
  });
});

test.describe("label rows", () => {
  test("a label's text activates the control it names", async ({ page }) => {
    await open(page);
    await page.getByText("Nickname", { exact: true }).click();
    await expect(page.getByPlaceholder("Your nickname")).toBeFocused();
    await page.getByText("Wi-Fi", { exact: true }).click();
    await expect(page.getByTestId("wifi")).toHaveText("Wi-Fi false");
  });

  test("an output sits on the trailing side of its label's row", async ({
    page,
  }) => {
    await open(page);
    const row = page.getByTestId("width-row");
    const output = row.locator("output");
    await expect(output).toHaveText("40");
    const [rowBox, outputBox] = await Promise.all([
      row.boundingBox(),
      output.boundingBox(),
    ]);
    expect(rowBox).not.toBeNull();
    expect(outputBox).not.toBeNull();
    if (rowBox == null || outputBox == null) return;
    expect(
      rowBox.x + rowBox.width - (outputBox.x + outputBox.width),
    ).toBeLessThan(1);
    expect(outputBox.x - rowBox.x).toBeGreaterThan(rowBox.width / 2);
    await page.getByRole("button", { name: "Widen" }).click();
    await expect(output).toHaveText("50");
    await expect(page.getByTestId("version-row").locator("output")).toHaveText(
      "1.2",
    );
    await expect(page.getByText("Start December 1, 2026")).toBeVisible();
  });
});
