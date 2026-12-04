import type { Page } from "playwright/test";
import { expect, test } from "playwright/test";

async function open(page: Page): Promise<void> {
  await page.goto("/selects");
  await page.locator("html[data-hydrated]").waitFor({ state: "attached" });
}

test.describe("select", () => {
  test("picks options and skips disabled ones", async ({ page }) => {
    await open(page);
    const summary = page.getByTestId("summary");
    await expect(summary).toHaveText("apple, m, name");
    const sort = page.getByRole("radiogroup", { name: "Sort" });
    await sort.getByRole("radio", { name: "Date" }).click();
    await expect(summary).toHaveText("apple, m, date");
    const fruit = page.getByRole("combobox", { name: "Fruit" });
    await expect(
      fruit.getByRole("option", { name: "Plum (out of season)" }),
    ).toBeDisabled();
    await fruit.selectOption("pear");
    await expect(summary).toHaveText("pear, m, date");
    const sizes = page.getByRole("listbox", { name: "Sizes" });
    await expect(sizes).toHaveAttribute("size", "3");
    await sizes.selectOption(["m", "l"]);
    await expect(summary).toHaveText("pear, m, l, date");
  });

  test("a segmented select is a radio group that drives the select", async ({
    page,
  }) => {
    await open(page);
    const group = page.getByRole("radiogroup", { name: "Shape" });
    await expect(group.getByRole("radio")).toHaveText([
      "circle",
      "square",
      "star",
    ]);
    await expect(page.getByTestId("shape")).toBeHidden();
    const circle = group.getByRole("radio", { name: "circle" });
    const square = group.getByRole("radio", { name: "square" });
    const star = group.getByRole("radio", { name: "star" });
    await expect(circle).toHaveAttribute("aria-checked", "true");
    await expect(star).toHaveAttribute("aria-disabled", "true");
    await square.click();
    await expect(page.getByTestId("shape-value")).toHaveText("square");
    await expect(page.getByTestId("changes")).toHaveText(
      "input square, change square",
    );
    await expect(square).toHaveAttribute("aria-checked", "true");
    await expect(square).toBeFocused();
    await star.click({ force: true });
    await expect(page.getByTestId("shape-value")).toHaveText("square");
    await square.click();
    await expect(page.getByTestId("changes")).toHaveText(
      "input square, change square",
    );
  });

  test("the arrow keys move the choice and skip disabled options", async ({
    page,
  }) => {
    await open(page);
    const group = page.getByRole("radiogroup", { name: "Shape" });
    const circle = group.getByRole("radio", { name: "circle" });
    await expect(circle).toHaveAttribute("tabindex", "0");
    await circle.focus();
    await page.keyboard.press("ArrowRight");
    const square = group.getByRole("radio", { name: "square" });
    await expect(square).toBeFocused();
    await expect(page.getByTestId("shape-value")).toHaveText("square");
    await page.keyboard.press("ArrowRight");
    await expect(circle).toBeFocused();
    await expect(page.getByTestId("shape-value")).toHaveText("circle");
    await page.keyboard.press("ArrowUp");
    await expect(square).toBeFocused();
    await expect(page.getByTestId("shape-value")).toHaveText("square");
  });

  test("follows state, new options, and disabled after mount", async ({
    page,
  }) => {
    await open(page);
    const group = page.getByRole("radiogroup", { name: "Shape" });
    await page.getByRole("button", { name: "Pick square" }).click();
    await expect(group.getByRole("radio", { name: "square" })).toHaveAttribute(
      "aria-checked",
      "true",
    );
    await page.getByRole("button", { name: "Add heart" }).click();
    const heart = group.getByRole("radio", { name: "heart" });
    await heart.click();
    await expect(page.getByTestId("shape-value")).toHaveText("heart");
    await page.getByRole("button", { name: "Lock" }).click();
    await expect(group).toHaveAttribute("aria-disabled", "true");
    await group.getByRole("radio", { name: "circle" }).click({ force: true });
    await expect(page.getByTestId("shape-value")).toHaveText("heart");
    await page.getByRole("button", { name: "Lock" }).click();
    await group.getByRole("radio", { name: "circle" }).click();
    await expect(page.getByTestId("shape-value")).toHaveText("circle");
  });

  test("variant changes after mount and ignores unknown names", async ({
    page,
  }) => {
    await open(page);
    const use = async (name: string): Promise<void> => {
      await page.getByRole("button", { name: `Use ${name}` }).click();
    };
    const shape = page.getByTestId("shape");
    await use("inline");
    await expect(page.getByRole("radiogroup", { name: "Shape" })).toHaveCount(
      0,
    );
    await expect(shape).toBeVisible();
    await expect(shape).toHaveAttribute("size", "3");
    await expect(page.getByRole("listbox", { name: "Shape" })).toBeVisible();
    await page.getByRole("listbox", { name: "Shape" }).selectOption("square");
    await expect(page.getByTestId("shape-value")).toHaveText("square");
    await page.getByRole("button", { name: "Add heart" }).click();
    await expect(shape).toHaveAttribute("size", "4");
    await use("wheel");
    await expect(shape).toHaveAttribute("size", "4");
    for (const name of ["menu", "navigation", "automatic", "toString"]) {
      await use(name);
      await expect(shape).not.toHaveAttribute("size");
      await expect(page.getByRole("combobox", { name: "Shape" })).toHaveValue(
        "square",
      );
    }
    await use("segmented");
    await expect(
      page
        .getByRole("radiogroup", { name: "Shape" })
        .getByRole("radio", { name: "square" }),
    ).toHaveAttribute("aria-checked", "true");
  });
});
