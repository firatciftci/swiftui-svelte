import { expect, test } from "playwright/test";

test.describe("tabs", () => {
  test("show one tab at a time and report changes from mouse and keyboard", async ({
    page,
  }) => {
    await page.goto("/");
    await page.evaluate(() => {
      document.querySelector("sn-tabs")?.addEventListener("change", (event) => {
        const value =
          event.currentTarget instanceof Element
            ? event.currentTarget.getAttribute("value")
            : null;
        document.body.dataset.changes =
          `${document.body.dataset.changes ?? ""} ${value ?? ""}`.trim();
      });
    });
    await expect(page.getByRole("tab", { name: "Mail" })).toHaveAttribute(
      "aria-selected",
      "true",
    );
    await expect(page.locator("sn-tab[value=notes]")).toBeHidden();
    await page.getByRole("tab", { name: "Notes" }).click();
    await expect(page.locator("sn-tab[value=notes]")).toBeVisible();
    await expect(page.locator("sn-tab[value=mail]")).toBeHidden();
    await page.getByRole("tab", { name: "Notes" }).focus();
    await page.keyboard.press("ArrowRight");
    await expect(page.getByRole("tab", { name: "More" })).toHaveAttribute(
      "aria-selected",
      "true",
    );
    await expect(page.getByRole("tab", { name: "More" })).toBeFocused();
    await expect(page.locator("body")).toHaveAttribute(
      "data-changes",
      "notes more",
    );
  });

  test("render the tab icons from the default lucide set", async ({ page }) => {
    await page.goto("/");
    await expect(
      page.getByRole("tab", { name: "Mail" }).locator("svg"),
    ).toHaveAttribute("viewBox", "0 0 24 24");
  });
});

test.describe("stacks", () => {
  test("a link pushes a screen and the back button pops it", async ({
    page,
  }) => {
    await page.goto("/");
    await page.getByTestId("mail-row").first().click();
    await expect(page).toHaveURL(/#mail-1$/);
    await expect(page.locator("sn-screen#mail-1")).toBeVisible();
    await expect(page.locator("sn-screen#mail")).toBeHidden();
    await page.getByRole("button", { name: "Back" }).click();
    await expect(page.locator("sn-screen#mail")).toBeVisible();
    expect(await page.evaluate(() => location.hash)).toBe("");
  });

  test("browser back and forward follow the stack", async ({ page }) => {
    await page.goto("/");
    await page.getByTestId("mail-row").first().click();
    await page.goBack();
    await expect(page.locator("sn-screen#mail")).toBeVisible();
    await page.goForward();
    await expect(page.locator("sn-screen#mail-1")).toBeVisible();
  });

  test("a deep link opens its screen on top of the root", async ({ page }) => {
    await page.goto("/#mail-2");
    await expect(page.locator("sn-screen#mail-2")).toBeVisible();
    await expect(page.locator("sn-screen#mail")).toBeHidden();
    await expect(page.getByRole("button", { name: "Back" })).toBeVisible();
  });

  test("the back button in a deep-linked screen returns to the root", async ({
    page,
  }) => {
    await page.goto("/");
    await page.goto("/#mail-2");
    await page.getByRole("button", { name: "Back" }).click();
    await expect(page.locator("sn-screen#mail")).toBeVisible();
  });

  test("Enter on a focused row pushes the screen", async ({ page }) => {
    await page.goto("/");
    await page.getByTestId("mail-row").first().focus();
    await page.keyboard.press("Enter");
    await expect(page).toHaveURL(/#mail-1$/);
  });

  test("pushing a screen moves focus into it", async ({ page }) => {
    await page.goto("/");
    await page.getByTestId("mail-row").first().click();
    expect(await page.evaluate(() => document.activeElement?.id)).toBe(
      "mail-1",
    );
  });

  test("reduced motion changes screens without waiting for an animation", async ({
    browser,
  }) => {
    const context = await browser.newContext({ reducedMotion: "reduce" });
    const page = await context.newPage();
    await page.goto("/");
    await page.getByTestId("mail-row").first().click();
    expect(
      await page
        .locator("sn-screen#mail")
        .evaluate(
          (element) => element instanceof HTMLElement && element.hidden,
        ),
    ).toBe(true);
    await context.close();
  });
});

test.describe("search and lists", () => {
  test("search filters the rows and shows the empty state", async ({
    page,
  }) => {
    await page.goto("/");
    await page.getByRole("searchbox", { name: "Search mail" }).fill("zzz");
    await expect(page.getByTestId("mail-row")).toHaveCount(0);
    await expect(page.getByText("No results")).toBeVisible();
    await page.getByRole("searchbox", { name: "Search mail" }).fill("inv");
    await expect(page.getByTestId("mail-row")).toHaveCount(1);
  });

  test("section headers and rows render", async ({ page }) => {
    await page.goto("/");
    await expect(page.locator("sn-section[header=Today]")).toBeVisible();
    await expect(page.getByText("Two messages")).toBeVisible();
  });

  test("the row height follows the root font size", async ({ page }) => {
    await page.goto("/");
    const row = page.getByTestId("mail-row").first();
    const before = await row.evaluate(
      (element) => element.getBoundingClientRect().height,
    );
    await page.evaluate(() => {
      document.documentElement.style.fontSize = "32px";
    });
    const after = await row.evaluate(
      (element) => element.getBoundingClientRect().height,
    );
    expect(after).toBeGreaterThan(before);
  });
});

test.describe("menus, labels, and empty states", () => {
  test("a menu opens as a popover with its items", async ({ page }) => {
    await page.goto("/");
    await expect(page.getByRole("button", { name: "Archive" })).toBeHidden();
    await page.getByRole("button", { name: "More" }).click();
    await expect(page.getByRole("button", { name: "Archive" })).toBeVisible();
  });

  test("a label draws its icon before its text", async ({ page }) => {
    await page.goto("/#mail-1");
    await expect(
      page.locator("sn-screen#mail-1 sn-label").getByText("Starred"),
    ).toBeVisible();
    await expect(page.locator("sn-screen#mail-1 sn-label svg")).toHaveCount(1);
  });

  test("an unknown icon name draws nothing", async ({ page }) => {
    await page.goto("/");
    await expect(page.locator("sn-icon[name='no-such-icon']")).toBeAttached();
    await expect(page.locator("sn-icon[name='no-such-icon'] svg")).toHaveCount(
      0,
    );
  });
});

test.describe("presentations", () => {
  test("a sheet presents modally, closes with Escape, and reopens", async ({
    page,
  }) => {
    await page.goto("/");
    await page.getByTestId("mail-row").first().click();
    await page.locator("sn-screen#mail-1").getByTestId("share").click();
    const sheet = page.getByTestId("sheet");
    await expect(sheet).toBeVisible();
    expect(
      await sheet.evaluate(
        (element) =>
          element instanceof HTMLDialogElement && element.matches(":modal"),
      ),
    ).toBe(true);
    await page.keyboard.press("Escape");
    await expect(sheet).toBeHidden();
    await page.locator("sn-screen#mail-1").getByTestId("share").click();
    await expect(sheet).toBeVisible();
    await page.getByRole("button", { name: "Done" }).click();
    await expect(sheet).toBeHidden();
  });

  test("an alert dialog is modal and closes on Cancel", async ({ page }) => {
    await page.goto("/");
    await page.getByTestId("mail-row").first().click();
    await page.locator("sn-screen#mail-1").getByTestId("delete").click();
    await expect(page.getByRole("alertdialog")).toBeVisible();
    await page.getByRole("button", { name: "Cancel" }).click();
    await expect(page.getByRole("alertdialog")).toBeHidden();
  });
});

test.describe("controls and styles", () => {
  test("HTML controls and Tailwind utilities render natively", async ({
    page,
  }) => {
    await page.goto("/");
    await page.getByRole("tab", { name: "Notes" }).click();
    await expect(page.getByRole("slider", { name: "Volume" })).toBeVisible();
    await expect(page.getByRole("spinbutton", { name: "Count" })).toBeVisible();
    await expect(page.getByRole("progressbar")).toBeVisible();
    await expect(page.getByTestId("padded")).toHaveCSS("padding-left", "16px");
    await expect(page.getByTestId("tailwind")).not.toHaveCSS(
      "color",
      "rgb(0, 0, 0)",
    );
  });
});

test.describe("dark appearance", () => {
  test.use({ colorScheme: "dark" });

  test("uses the dark system colors", async ({ page }) => {
    await page.goto("/");
    await expect(page.locator("body")).toHaveCSS(
      "background-color",
      "rgb(0, 0, 0)",
    );
    await expect(page.locator("body")).toHaveCSS("color", "rgb(255, 255, 255)");
    await expect(page.locator("sn-screen#mail")).toHaveCSS(
      "color",
      "rgb(255, 255, 255)",
    );
  });
});

test.describe("light appearance", () => {
  test.use({ colorScheme: "light" });

  test("uses the light system colors", async ({ page }) => {
    await page.goto("/");
    await expect(page.locator("body")).toHaveCSS(
      "background-color",
      "rgb(242, 242, 247)",
    );
    await expect(page.locator("sn-screen#mail")).toHaveCSS(
      "color",
      "rgb(0, 0, 0)",
    );
  });
});
