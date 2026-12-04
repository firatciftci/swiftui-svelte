import type { Locator, Page } from "playwright/test";
import { expect, test } from "playwright/test";

declare global {
  var dialogs: {
    setSheet: (isOpen: boolean) => void;
    setDirty: (isDirty: boolean) => void;
  };
}

const wide = { width: 1024, height: 768 };
const narrow = { width: 390, height: 844 };

async function open(page: Page, path = "/dialogs"): Promise<Array<Error>> {
  const errors: Array<Error> = [];
  page.on("pageerror", (error) => {
    errors.push(error);
  });
  await page.goto(path);
  await page.locator("html[data-hydrated]").waitFor({ state: "attached" });
  return errors;
}

async function expectModal(dialog: Locator, isModal = true): Promise<void> {
  await expect
    .poll(async () => dialog.evaluate((element) => element.matches(":modal")))
    .toBe(isModal);
}

async function boxOf(locator: Locator) {
  const box = await locator.boundingBox();
  if (box == null) throw new Error("The element isn't laid out.");
  return box;
}

async function press(page: Page, testid: string): Promise<void> {
  await page.getByTestId(testid).focus();
  await page.keyboard.press("Enter");
}

async function heightOf(locator: Locator): Promise<number> {
  const box = await boxOf(locator);
  return box.height;
}

function log(page: Page): Locator {
  return page.getByTestId("log");
}

async function sheetLog(page: Page, entries: Array<string>): Promise<void> {
  return expect(log(page)).toHaveText(entries.join(","));
}

test.describe("dialog", () => {
  test.use({ viewport: wide });

  test("opens with bind:open as a modal sheet, moves focus in, and gives it back on close", async ({
    page,
    browserName,
  }) => {
    const tab = browserName === "webkit" ? "Alt+Tab" : "Tab";
    const errors = await open(page);
    await press(page, "open-sheet");
    const sheet = page.getByTestId("sheet");
    await expect(sheet).toBeVisible();
    await expectModal(sheet);
    await expect(page.getByTestId("state")).toContainText("sheet");
    await expect(page.getByTestId("sheet-first")).toBeFocused();
    await page.keyboard.press(tab);
    await expect(page.getByTestId("open-inner")).toBeFocused();
    await page.keyboard.press(tab);
    await expect(page.getByTestId("open-alert")).toBeFocused();
    await page.getByTestId("sheet-done").click();
    await expect(sheet).toBeHidden();
    await expect(page.getByTestId("open-sheet")).toBeFocused();
    await sheetLog(page, ["sheet:close"]);
    expect(errors).toEqual([]);
  });

  test("Escape and a click on the backdrop fire cancel and then close", async ({
    page,
  }) => {
    await open(page);
    const sheet = page.getByTestId("sheet");
    await press(page, "open-sheet");
    await expect(sheet).toBeVisible();
    await page.keyboard.press("Escape");
    await expect(sheet).toBeHidden();
    await sheetLog(page, ["sheet:cancel", "sheet:close"]);
    await expect(page.getByTestId("state")).not.toContainText("sheet");
    await expect(page.getByTestId("open-sheet")).toBeFocused();

    await press(page, "open-sheet");
    await expect(sheet).toBeVisible();
    await page.getByTestId("sheet").getByRole("heading").click();
    await page.keyboard.press("Escape");
    await expect(sheet).toBeHidden();
    await sheetLog(page, [
      "sheet:cancel",
      "sheet:close",
      "sheet:cancel",
      "sheet:close",
    ]);

    await press(page, "open-sheet");
    await expect(sheet).toBeVisible();
    await expect
      .poll(async () =>
        sheet.evaluate((element) => getComputedStyle(element).translate),
      )
      .toBe("none");
    const box = await boxOf(sheet);
    await page.mouse.click(box.x / 2, box.y + box.height / 2);
    await expect(sheet).toBeHidden();
    await expect(page.getByTestId("state")).toHaveText(/ 0$/);
    await expect(log(page)).toHaveText(/sheet:cancel,sheet:close$/);
  });

  test("opens with showModal() on its handle and closes with a return value", async ({
    page,
  }) => {
    await open(page);
    const handled = page.getByTestId("handled");
    await press(page, "show-modal");
    await expect(handled).toBeVisible();
    await expectModal(handled);
    await expect(page.getByTestId("state")).toContainText("handled");
    await expect(page.getByTestId("handled-first")).toBeFocused();
    await page.getByTestId("handled-close").click();
    await expect(handled).toBeHidden();
    await expect(page.getByTestId("state")).not.toContainText("handled");
    await sheetLog(page, ["handled:close:done"]);
    await expect(page.getByTestId("show-modal")).toBeFocused();
  });

  test("follows open when it's set again while the dialog is closing", async ({
    page,
  }) => {
    const errors = await open(page);
    const sheet = page.getByTestId("sheet");
    await page.evaluate(() => {
      globalThis.dialogs.setSheet(true);
    });
    await expect(sheet).toBeVisible();
    await page.evaluate(async () => {
      globalThis.dialogs.setSheet(false);
      await new Promise((resolve) => setTimeout(resolve, 50));
      globalThis.dialogs.setSheet(true);
    });
    await expect(sheet).toBeVisible();
    await expectModal(sheet);
    await page.evaluate(() => {
      globalThis.dialogs.setSheet(false);
      globalThis.dialogs.setSheet(true);
    });
    await page.waitForTimeout(400);
    await expect(sheet).toBeVisible();
    await expectModal(sheet);
    await expect(page.locator("dialog[open]")).toHaveCount(1);
    await expect(page.getByTestId("state")).toContainText("sheet");
    await page.evaluate(() => {
      globalThis.dialogs.setSheet(false);
    });
    await expect(sheet).toBeHidden();
    await expect(page.locator("dialog[open]")).toHaveCount(0);
    expect(errors).toEqual([]);
  });

  test("restores focus at each level of nested dialogs", async ({ page }) => {
    await open(page);
    await press(page, "open-sheet");
    await press(page, "open-inner");
    const inner = page.getByTestId("inner");
    await expect(inner).toBeVisible();
    await expectModal(inner);
    await expect(page.getByTestId("inner-done")).toBeFocused();
    await page.keyboard.press("Escape");
    await expect(inner).toBeHidden();
    await expect(page.getByTestId("sheet")).toBeVisible();
    await expect(page.getByTestId("open-inner")).toBeFocused();

    await press(page, "open-alert");
    const alert = page.getByRole("alertdialog");
    await expect(alert).toBeVisible();
    await expect(alert).toHaveAttribute("data-testid", "alert");
    await expect(page.getByTestId("alert-cancel")).toBeFocused();
    await page.getByTestId("alert-delete").click();
    await expect(alert).toBeHidden();
    await expect(log(page)).toHaveText("inner:close,delete,alert:close");
    await expect(page.getByTestId("open-alert")).toBeFocused();
    await page.keyboard.press("Escape");
    await expect(page.getByTestId("sheet")).toBeHidden();
    await expect(page.getByTestId("open-sheet")).toBeFocused();
  });

  test("lays out an alert's two actions side by side with Cancel first", async ({
    page,
  }) => {
    await open(page);
    await press(page, "open-sheet");
    await press(page, "open-alert");
    const cancel = await boxOf(page.getByTestId("alert-cancel"));
    const destructive = await boxOf(page.getByTestId("alert-delete"));
    expect(cancel.y).toBeCloseTo(destructive.y, 0);
    expect(cancel.x).toBeLessThan(destructive.x);
    await page.getByTestId("alert-cancel").click();
    await expect(page.getByTestId("alert")).toBeHidden();
    await expect(page.getByTestId("sheet")).toBeVisible();
  });

  test("closing a dialog closes the dialogs it presents", async ({ page }) => {
    await open(page);
    await press(page, "open-sheet");
    await press(page, "open-alert");
    await expect(page.getByTestId("alert")).toBeVisible();
    await page.evaluate(() => {
      globalThis.dialogs.setSheet(false);
    });
    await expect(page.getByTestId("sheet")).toBeHidden();
    await expect(page.getByTestId("alert")).toBeHidden();
    await expect
      .poll(async () => page.evaluate(() => document.querySelector(":modal")))
      .toBeNull();
    await page.getByTestId("tally").click();
    await expect(page.getByTestId("state")).toHaveText(/ 1$/);
  });

  test("confirmdismiss asks first, including after it changes while open", async ({
    page,
  }) => {
    await open(page);
    const draft = page.getByTestId("draft");
    await press(page, "open-draft");
    await page.keyboard.press("Escape");
    await expect(draft).toBeHidden();
    await sheetLog(page, ["draft:cancel:false", "draft:close"]);

    await press(page, "open-draft");
    await page.getByTestId("dirty").click();
    await expect(page.getByTestId("dirty")).toHaveText("Dirty");
    await page.keyboard.press("Escape");
    const asking = page.getByTestId("asking");
    await expect(asking).toBeVisible();
    await expect(draft).toBeVisible();
    await expect(log(page)).toHaveText(
      "draft:cancel:false,draft:close,draft:cancel:true",
    );
    await page.getByTestId("keep").click();
    await expect(asking).toBeHidden();
    await expect(draft).toBeVisible();
    await expectModal(draft);

    await page.mouse.click(5, 5);
    await expect(asking).toBeVisible();
    await expect(draft).toBeVisible();
    await page.getByTestId("discard").click();
    await expect(draft).toBeHidden();
    await expect(asking).toBeHidden();
    await expect(log(page)).toHaveText(
      "draft:cancel:false,draft:close,draft:cancel:true,draft:cancel:true,draft:close",
    );

    await press(page, "open-draft");
    await page.evaluate(() => {
      globalThis.dialogs.setDirty(true);
      globalThis.dialogs.setDirty(false);
    });
    await page.keyboard.press("Escape");
    await expect(draft).toBeHidden();
    await expect(log(page)).toHaveText(/draft:cancel:false,draft:close$/);
  });

  test("a full-screen cover fills the window and keeps closedby none from Escape", async ({
    page,
  }) => {
    await page.emulateMedia({ reducedMotion: "reduce" });
    await open(page);
    const cover = page.getByTestId("cover");
    await page.getByTestId("open-cover").click();
    await expect(cover).toBeVisible();
    expect(await boxOf(cover)).toEqual({
      x: 0,
      y: 0,
      width: wide.width,
      height: wide.height,
    });
    await page.keyboard.press("Escape");
    await page.mouse.click(wide.width - 5, wide.height - 5);
    await expect(cover).toBeVisible();
    await page.getByTestId("cover-close").click();
    await expect(cover).toBeHidden();
  });

  test("a popover sits under its button and closes on a click outside it", async ({
    page,
  }) => {
    await page.emulateMedia({ reducedMotion: "reduce" });
    await open(page);
    const popover = page.getByTestId("popover");
    await press(page, "open-popover");
    await expect(popover).toBeVisible();
    await expectModal(popover);
    const button = await boxOf(page.getByTestId("open-popover"));
    const box = await boxOf(popover);
    expect(box.y).toBeGreaterThanOrEqual(button.y + button.height);
    expect(box.y).toBeLessThan(button.y + button.height + 16);
    expect(box.x).toBeLessThan(button.x + button.width);
    expect(box.x + box.width).toBeGreaterThan(button.x);
    await page.mouse.click(wide.width - 10, wide.height - 10);
    await expect(popover).toBeHidden();
    await expect(page.getByTestId("state")).not.toContainText("popover");
    await expect(log(page)).toHaveText("popover:close");

    await press(page, "open-popover");
    await expect(popover).toBeVisible();
    await page.keyboard.press("Escape");
    await expect(popover).toBeHidden();
    await expect(page.getByTestId("open-popover")).toBeFocused();
  });

  test("an action sheet anchors to its button and closes after an action", async ({
    page,
  }) => {
    await page.emulateMedia({ reducedMotion: "reduce" });
    await open(page);
    const actions = page.getByTestId("actions");
    await press(page, "open-actions");
    await expect(actions).toBeVisible();
    await expect(page.getByTestId("actions-cancel")).toBeHidden();
    const button = await boxOf(page.getByTestId("open-actions"));
    const box = await boxOf(actions);
    expect(box.y).toBeGreaterThanOrEqual(button.y + button.height);
    await page.getByTestId("take").click();
    await expect(actions).toBeHidden();
    await expect(log(page)).toHaveText("take");
    await expect(page.getByTestId("open-actions")).toBeFocused();
  });

  test("Escape closes a context menu inside a sheet before the sheet", async ({
    page,
  }) => {
    await page.emulateMedia({ reducedMotion: "reduce" });
    await open(page);
    const sheet = page.getByTestId("sheet");
    await press(page, "open-sheet");
    await expect(sheet).toBeVisible();
    const copy = page.getByTestId("sheet-copy");
    await page.getByTestId("sheet-hold").dispatchEvent("contextmenu");
    await expect(copy).toBeVisible();
    await page.keyboard.press("Escape");
    await expect(copy).toBeHidden();
    await expect(sheet).toBeVisible();
    await expect(page.getByTestId("state")).toContainText("sheet");
    await page.keyboard.press("Escape");
    await expect(sheet).toBeHidden();
    await expect(log(page)).toHaveText("sheet:cancel,sheet:close");
  });

  test("a click inside a popover in its button reaches neither the button nor its form", async ({
    page,
  }) => {
    await page.emulateMedia({ reducedMotion: "reduce" });
    await open(page);
    const popover = page.getByTestId("nested");
    await press(page, "open-nested");
    await expect(popover).toBeVisible();
    await expect(log(page)).toHaveText("submit");
    await page.getByTestId("nested-text").click();
    await expect(popover).toBeVisible();
    await expect(log(page)).toHaveText("submit");
    await page.getByTestId("nested-count").click();
    await expect(log(page)).toHaveText("submit,count");
    await expect(popover).toBeVisible();
    await expectModal(popover);
  });

  test("returns focus to the opener when an open dialog is destroyed", async ({
    page,
  }) => {
    await page.emulateMedia({ reducedMotion: "reduce" });
    await open(page);
    await press(page, "open-doomed");
    await expect(page.getByTestId("doomed")).toBeVisible();
    await page.getByTestId("doomed-remove").click();
    await expect(page.getByTestId("doomed")).toHaveCount(0);
    await expect(page.getByTestId("open-doomed")).toBeFocused();
    await expect
      .poll(async () => page.evaluate(() => document.querySelector(":modal")))
      .toBeNull();
  });

  test("closedby none reaches the dialog and holds against Escape and the backdrop", async ({
    page,
  }) => {
    await page.emulateMedia({ reducedMotion: "reduce" });
    await open(page);
    const pinned = page.getByTestId("pinned");
    await expect(pinned).toHaveAttribute("closedby", "none");
    await press(page, "open-pinned");
    await expect(pinned).toBeVisible();
    await page.keyboard.press("Escape");
    await page.mouse.click(5, 5);
    await expect(pinned).toBeVisible();
    await expectModal(pinned);
    await page.getByTestId("pinned-close").click();
    await expect(pinned).toBeHidden();
  });

  test("a click inside a dialog still reaches a control in a shadow root", async ({
    page,
  }) => {
    await page.emulateMedia({ reducedMotion: "reduce" });
    await open(page);
    await press(page, "open-pinned");
    const remember = page.getByTestId("pinned-remember").getByRole("checkbox");
    await remember.click();
    await expect(remember).toBeChecked();
  });
});

test.describe("dialog on a phone", () => {
  test.use({ viewport: narrow });

  test.beforeEach(async ({ page }) => {
    await page.emulateMedia({ reducedMotion: "reduce" });
  });

  test("a sheet with background interaction leaves the page usable", async ({
    page,
  }) => {
    await open(page);
    const behind = page.getByTestId("behind");
    await page.getByTestId("open-behind").click();
    await expect(behind).toBeVisible();
    await expectModal(behind, false);
    await page.getByTestId("tally").click();
    await expect(page.getByTestId("state")).toHaveText(/ 1$/);
    await page.keyboard.press("Escape");
    await expect(behind).toBeVisible();
    await page.getByTestId("behind-close").click();
    await expect(behind).toBeHidden();
  });

  test("rests a sheet at its smallest detent and moves through them with the grabber", async ({
    page,
  }) => {
    await open(page);
    const sheet = page.getByTestId("sheet");
    const medium = (narrow.height - 48) / 2;
    const large = narrow.height - 48;
    await press(page, "open-sheet");
    await expect(sheet).toBeVisible();
    const grabber = sheet.getByRole("button", { name: "Sheet Grabber" });
    await expect(grabber).toBeFocused();
    let box = await boxOf(sheet);
    expect(box.height).toBeCloseTo(medium, 0);
    expect(box.y + box.height).toBeCloseTo(narrow.height, 0);
    expect(box.width).toBe(narrow.width);

    await grabber.click();
    await expect.poll(async () => heightOf(sheet)).toBeCloseTo(large, 0);
    await grabber.press("Enter");
    await expect.poll(async () => heightOf(sheet)).toBeCloseTo(medium, 0);

    const handle = await boxOf(grabber);
    const x = handle.x + handle.width / 2;
    const y = handle.y + handle.height / 2;
    await page.mouse.move(x, y);
    await page.mouse.down();
    await page.mouse.move(x, y - 150, { steps: 5 });
    await page.mouse.move(x, y - 300, { steps: 5 });
    await page.mouse.up();
    await expect.poll(async () => heightOf(sheet)).toBeCloseTo(large, 0);
    await expect(sheet).toBeVisible();

    box = await boxOf(grabber);
    await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
    await page.mouse.down();
    await page.mouse.move(box.x + box.width / 2, narrow.height - 20, {
      steps: 10,
    });
    await page.mouse.up();
    await expect(sheet).toBeHidden();
    await sheetLog(page, ["sheet:cancel", "sheet:close"]);
  });

  test("drops detents, corner radii, and backgrounds that aren't whole values", async ({
    page,
  }) => {
    const errors = await open(page);
    const hostile = page.getByTestId("hostile");
    await page.getByTestId("open-hostile").click();
    await expect(hostile).toBeVisible();
    expect(await heightOf(hostile)).toBeCloseTo(200, 0);
    const style = await hostile.getAttribute("style");
    expect(style).not.toContain("red");
    expect(style).not.toContain("300px");
    const computed = await hostile.evaluate((element) => {
      const css = getComputedStyle(element);
      return {
        radius: css.borderTopLeftRadius,
        color: css.color,
        display: css.display,
      };
    });
    expect(computed.radius).toBe("12px");
    expect(computed.color).not.toBe("rgb(255, 0, 0)");
    expect(computed.display).toBe("flex");
    expect(errors).toEqual([]);
  });

  test("a popover opens as a sheet, and an action sheet sits at the bottom with Cancel", async ({
    page,
  }) => {
    await open(page);
    const popover = page.getByTestId("popover");
    await press(page, "open-popover");
    await expect(popover).toBeVisible();
    let box = await boxOf(popover);
    expect(box.y + box.height).toBeCloseTo(narrow.height, 0);
    expect(box.width).toBe(narrow.width);
    await page.keyboard.press("Escape");
    await expect(popover).toBeHidden();

    const actions = page.getByTestId("actions");
    await press(page, "open-actions");
    await expect(actions).toBeVisible();
    box = await boxOf(actions);
    expect(box.y + box.height).toBeCloseTo(narrow.height - 8, 0);
    const cancel = page.getByTestId("actions-cancel");
    await expect(cancel).toBeVisible();
    const cancelBox = await boxOf(cancel);
    const takeBox = await boxOf(page.getByTestId("take"));
    expect(cancelBox.y).toBeGreaterThan(takeBox.y);
    await cancel.click();
    await expect(actions).toBeHidden();
    await expect(log(page)).toHaveText("popover:close");
  });
});

test.describe("dialog navigation", () => {
  test("Back while a sheet is open takes the sheet away with its screen", async ({
    page,
  }) => {
    const errors = await open(page, "/");
    await page.evaluate(async () => globalThis.appGoto("/dialogs"));
    await expect(
      page.getByRole("heading", { level: 1, name: "Dialogs" }),
    ).toBeVisible();
    await press(page, "open-sheet");
    await expect(page.getByTestId("sheet")).toBeVisible();
    await page.goBack();
    await expect(page).toHaveURL(/\/$/);
    await expect(page.locator("dialog[open]")).toHaveCount(0);
    await expect
      .poll(async () => page.evaluate(() => document.querySelector(":modal")))
      .toBeNull();
    await page.getByRole("tab", { name: "Settings" }).click();
    await expect(page).toHaveURL(/\/settings$/);
    expect(errors).toEqual([]);
  });

  test("Back closes an open sheet as its screen starts to leave", async ({
    page,
  }) => {
    await open(page, "/");
    await page.evaluate(async () => globalThis.appGoto("/dialogs"));
    await press(page, "open-sheet");
    await expect(page.getByTestId("sheet")).toBeVisible();
    await page.goBack();
    await expect(page.locator("dialog[open]")).toHaveCount(0, { timeout: 200 });
  });

  test("a screen pushed over an open sheet is usable", async ({ page }) => {
    await page.emulateMedia({ reducedMotion: "reduce" });
    const errors = await open(page, "/");
    await page.evaluate(async () => globalThis.appGoto("/dialogs"));
    await press(page, "open-sheet");
    await expect(page.getByTestId("sheet")).toBeVisible();
    await page.evaluate(async () => globalThis.appGoto("/stack"));
    await page.getByTestId("push").click();
    await expect(
      page.getByRole("heading", { level: 1, name: "Level 1" }),
    ).toBeVisible();
    await expect
      .poll(async () => page.evaluate(() => document.querySelector(":modal")))
      .toBeNull();
    expect(errors).toEqual([]);
  });

  test("a route presented as a sheet is a modal dialog that Escape dismisses", async ({
    page,
  }) => {
    await open(page, "/");
    await page.evaluate(async () => globalThis.appGoto("/compose"));
    const body = page.getByTestId("compose-body");
    await expect(body).toBeVisible();
    await expect
      .poll(async () =>
        body.evaluate((element) => element.closest("dialog:modal") != null),
      )
      .toBe(true);
    await page.keyboard.press("Escape");
    await expect(body).toBeHidden();
    await expect(page).toHaveURL(/\/$/);
  });
});

test.describe("dialog from the server", () => {
  test("hydrates an open dialog into a modal one", async ({ page }) => {
    await open(page, "/dialogs/server");
    const sheet = page.getByTestId("server-sheet");
    await expect(sheet).toBeVisible();
    await expectModal(sheet);
    await expect(page.getByTestId("server-state")).toHaveText("open");
    await page.keyboard.press("Escape");
    await expect(sheet).toBeHidden();
    await expect(page.getByTestId("server-state")).toHaveText("closed");
  });
});

test.describe("dialog without JavaScript", () => {
  test.use({ javaScriptEnabled: false });

  test("shows an open dialog's content and leaves a closed one's out", async ({
    page,
  }) => {
    await page.goto("/dialogs/server");
    await expect(page.getByTestId("server-content")).toBeVisible();
    await expect(page.getByTestId("server-sheet")).toHaveAttribute("open", "");
    await expect(page.getByText("Never rendered")).toHaveCount(0);
  });
});

test.describe("sn-inspector", () => {
  test("is a trailing column at 1024 points", async ({ page }) => {
    await page.setViewportSize(wide);
    const errors = await open(page, "/inspector");
    const inspector = page.getByTestId("inspector");
    await expect(inspector).toBeVisible();
    await expect(page.getByTestId("inspector-content")).toBeVisible();
    expect(await inspector.evaluate((element) => element.localName)).toBe(
      "aside",
    );
    const box = await boxOf(inspector);
    expect(box.width).toBeCloseTo(300, 0);
    expect(box.x + box.width).toBeCloseTo(wide.width, 0);
    const toggle = await boxOf(page.getByTestId("toggle-inspector"));
    expect(toggle.x + toggle.width).toBeLessThanOrEqual(box.x);
    await expect
      .poll(async () => page.evaluate(() => document.querySelector(":modal")))
      .toBeNull();
    await page.getByTestId("toggle-inspector").click();
    await expect(inspector).toBeHidden();
    expect(errors).toEqual([]);
  });

  test("is a sheet at 390 points that reports its dismissal", async ({
    page,
  }) => {
    await page.setViewportSize(narrow);
    await page.emulateMedia({ reducedMotion: "reduce" });
    await open(page, "/inspector");
    const inspector = page.getByTestId("inspector");
    await expect(inspector).toBeVisible();
    await expectModal(inspector);
    const box = await boxOf(inspector);
    expect(box.height).toBeCloseTo((narrow.height - 48) / 2, 0);
    await expect(
      inspector.getByRole("button", { name: "Sheet Grabber" }),
    ).toBeFocused();
    await page.keyboard.press("Escape");
    await expect(inspector).toBeHidden();
    await expect(page.getByTestId("inspector-events")).toHaveText(
      "presented:false",
    );
  });

  test("moves between the column and the sheet as the window resizes", async ({
    page,
  }) => {
    await page.setViewportSize(wide);
    await page.emulateMedia({ reducedMotion: "reduce" });
    const errors = await open(page, "/inspector");
    const inspector = page.getByTestId("inspector");
    await expect(inspector).toBeVisible();
    await page.setViewportSize(narrow);
    await expectModal(inspector);
    await expect(page.getByTestId("inspector-content")).toBeVisible();
    await page.setViewportSize(wide);
    await expect
      .poll(async () => inspector.evaluate((element) => element.localName))
      .toBe("aside");
    await expect(inspector).toBeVisible();
    await expect
      .poll(async () => page.evaluate(() => document.querySelector(":modal")))
      .toBeNull();
    await page.getByTestId("toggle-inspector").click();
    await expect(inspector).toBeHidden();
    await expect(page.getByTestId("inspector-events")).toHaveText("");
    expect(errors).toEqual([]);
  });
});

test.describe("sn-inspector without JavaScript", () => {
  test.use({ javaScriptEnabled: false, viewport: wide });

  test("renders its column on the server", async ({ page }) => {
    await page.goto("/inspector");
    await expect(page.getByTestId("inspector-content")).toBeVisible();
    const box = await boxOf(page.getByTestId("inspector"));
    expect(box.x + box.width).toBeCloseTo(wide.width, 0);
  });
});
