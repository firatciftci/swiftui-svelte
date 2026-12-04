import type { Page } from "playwright/test";
import { expect, test } from "playwright/test";

async function open(page: Page): Promise<void> {
  await page.goto("/switches");
  await page.locator("html[data-hydrated]").waitFor({ state: "attached" });
}

test.describe("input type=checkbox switch", () => {
  test("draws a switch that keeps its checkbox semantics", async ({ page }) => {
    await open(page);
    const wifi = page.getByRole("switch", { name: "Wi-Fi" });
    await expect(wifi).toBeChecked();
    await expect(wifi).toHaveAttribute("switch", "");
    await expect(
      page.getByRole("checkbox", { name: "Accept the terms" }),
    ).not.toBeChecked();
    const drawn = await wifi.evaluate((element) => ({
      native: CSS.supports("selector(::thumb)"),
      appearance: getComputedStyle(element).appearance,
      width: element.getBoundingClientRect().width,
    }));
    if (drawn.native) {
      return;
    }

    expect(drawn.appearance).toBe("none");
    expect(drawn.width).toBeCloseTo(51, 0);
  });

  test("the server renders the switch role", async ({ page }) => {
    const response = await page.request.get("/switches");
    const html = await response.text();
    expect(html).toMatch(/<input type="checkbox" switch(?:="")? role="switch"/);
  });

  test("handlers get the DOM's change event with the new value", async ({
    page,
  }) => {
    await open(page);
    const wifi = page.getByRole("switch", { name: "Wi-Fi" });
    await wifi.click();
    await expect(wifi).not.toBeChecked();
    await expect(page.getByTestId("events")).toHaveText("change false");
    await wifi.focus();
    await page.keyboard.press("Space");
    await expect(wifi).toBeChecked();
    await expect(page.getByTestId("events")).toHaveText(
      "change false, change true",
    );
    await page.getByText("Wi-Fi", { exact: true }).click();
    await expect(wifi).not.toBeChecked();
  });

  test("bind:checked follows state both ways while switch changes after mount", async ({
    page,
  }) => {
    await open(page);
    const state = page.getByTestId("state");
    const bold = page.getByRole("switch", { name: "Bold" });
    await bold.click();
    await expect(state).toContainText("bold true");
    await page.getByRole("button", { name: "Toggle bold" }).click();
    await expect(bold).not.toBeChecked();
    await page.getByRole("button", { name: "Toggle style" }).click();
    const box = page.getByRole("checkbox", { name: "Bold" });
    await expect(box).not.toHaveAttribute("switch");
    await expect(page.getByRole("switch", { name: "Bold" })).toHaveCount(0);
    await box.click();
    await expect(state).toContainText("bold true");
    await page.getByRole("button", { name: "Toggle style" }).click();
    await expect(page.getByRole("switch", { name: "Bold" })).toBeChecked();
  });

  test("bind:group collects the switches that are on", async ({ page }) => {
    await open(page);
    const state = page.getByTestId("state");
    await expect(state).toContainText("toppings cheese");
    await page.getByRole("switch", { name: "Olives" }).click();
    await expect(state).toContainText("toppings cheese olives");
    await page.getByRole("switch", { name: "Cheese" }).click();
    await expect(state).toContainText("toppings olives");
  });

  test("checks one radio of a group", async ({ page }) => {
    await open(page);
    const state = page.getByTestId("state");
    await expect(state).toContainText("size m");
    await page.getByText("Large", { exact: true }).click();
    await expect(state).toContainText("size l");
    await expect(page.getByRole("radio", { name: "Medium" })).not.toBeChecked();
  });
});
