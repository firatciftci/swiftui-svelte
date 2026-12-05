import type { Locator, Page } from "playwright/test";
import { expect, test } from "playwright/test";

async function open(page: Page, path: string): Promise<Array<Error>> {
  const errors: Array<Error> = [];
  page.on("pageerror", (error) => {
    errors.push(error);
  });
  await page.goto(path);
  await page.locator("html[data-hydrated]").waitFor({ state: "attached" });
  return errors;
}

function rowOf(page: Page, testid: string): Locator {
  return page.locator("li.sn-row").filter({ has: page.getByTestId(testid) });
}

async function swipe(
  page: Page,
  target: Locator,
  distance: number,
  steps = 8,
): Promise<void> {
  await target.scrollIntoViewIfNeeded();
  const box = await target.boundingBox();
  if (box == null) throw new Error("The row isn't laid out.");
  const y = box.y + box.height / 2;
  const x = distance < 0 ? box.x + box.width - 20 : box.x + 20;
  await page.mouse.move(x, y);
  await page.mouse.down();
  for (let step = 1; step <= steps; step += 1)
    await page.mouse.move(x + (distance * step) / steps, y);
  await page.mouse.up();
}

async function trayWidth(row: Locator, edge: string): Promise<number> {
  return row
    .locator(`.sn-swipe[data-edge="${edge}"]`)
    .evaluate((tray) => tray.getBoundingClientRect().width);
}

async function settledTrayWidth(row: Locator, edge: string): Promise<void> {
  let last = -1;
  await expect
    .poll(async () => {
      const width = await trayWidth(row, edge);
      const isSettled = width === last;
      last = width;
      return isSettled ? width : -1;
    })
    .toBeGreaterThan(100);
}

function events(page: Page): Locator {
  return page.getByTestId("events");
}

test.describe("sn-swipe-actions", () => {
  test("a short swipe reveals the trailing actions without running them", async ({
    page,
  }) => {
    const errors = await open(page, "/swipes");
    const row = rowOf(page, "row-Lunch");
    await swipe(page, row, -120);
    const trailing = row.locator('.sn-swipe[data-edge="trailing"]');
    await expect(
      trailing.getByRole("button", { name: "Delete" }),
    ).toBeVisible();
    await expect(
      trailing.getByRole("button", { name: "Archive" }),
    ).toBeVisible();
    await expect
      .poll(async () => trayWidth(row, "trailing"))
      .toBeGreaterThan(100);
    const [deleteBox, archiveBox] = await Promise.all([
      trailing.getByRole("button", { name: "Delete" }).boundingBox(),
      trailing.getByRole("button", { name: "Archive" }).boundingBox(),
    ]);
    expect(deleteBox?.x ?? 0).toBeGreaterThan(archiveBox?.x ?? 0);
    await expect(events(page)).toHaveText("");
    await trailing.getByRole("button", { name: "Archive" }).click();
    await expect(events(page)).toHaveText("archive Lunch");
    await expect.poll(async () => trayWidth(row, "trailing")).toBe(0);
    expect(errors).toEqual([]);
  });

  test("a swipe toward the trailing edge reveals the leading actions", async ({
    page,
  }) => {
    await open(page, "/swipes");
    const row = rowOf(page, "row-Invoice");
    await swipe(page, row, 90);
    const flag = row
      .locator('.sn-swipe[data-edge="leading"]')
      .getByRole("button", { name: "Flag" });
    await expect(flag).toBeVisible();
    await flag.click();
    await expect(events(page)).toHaveText("flag Invoice");
    await expect(page.getByTestId("open-Invoice")).toHaveText(
      "Invoice flagged",
    );
  });

  test("a long swipe runs the first action", async ({ page }) => {
    await open(page, "/swipes");
    const row = rowOf(page, "row-Photos");
    const box = await row.boundingBox();
    await swipe(page, row, -((box?.width ?? 400) - 40), 12);
    await expect(events(page)).toHaveText("delete Photos");
    await expect(page.getByTestId("row-Photos")).toHaveCount(0);
  });

  test("a long leading swipe runs the first leading action", async ({
    page,
  }) => {
    await open(page, "/swipes");
    const row = rowOf(page, "row-Lunch");
    const box = await row.boundingBox();
    await swipe(page, row, (box?.width ?? 400) - 40, 12);
    await expect(events(page)).toHaveText("flag Lunch");
  });

  test("with fullswipe set to false, a long swipe only reveals", async ({
    page,
  }) => {
    await open(page, "/swipes");
    for (const testid of ["reveal-only", "hostile"]) {
      const row = rowOf(page, testid);
      const box = await row.boundingBox();
      await swipe(page, row, -((box?.width ?? 400) - 40), 12);
      await expect
        .poll(async () => trayWidth(row, "trailing"))
        .toBeGreaterThan(40);
    }
    await expect(events(page)).toHaveText("");
  });

  test("follows fullswipe when it changes after mount", async ({ page }) => {
    await open(page, "/swipes");
    await page.getByTestId("full-pin").click();
    const row = rowOf(page, "reveal-only");
    const box = await row.boundingBox();
    await swipe(page, row, -((box?.width ?? 400) - 40), 12);
    await expect(events(page)).toHaveText("pin");
  });

  test("an unknown edge falls back to trailing", async ({ page }) => {
    await open(page, "/swipes");
    const row = rowOf(page, "hostile");
    await expect(row.locator(".sn-swipe")).toHaveAttribute(
      "data-edge",
      "trailing",
    );
    await swipe(page, row, 120);
    await expect.poll(async () => trayWidth(row, "trailing")).toBe(0);
  });

  test("the row's own click doesn't fire when a swipe ends", async ({
    page,
  }) => {
    await open(page, "/swipes");
    const button = page.getByTestId("open-Lunch");
    const box = await button.boundingBox();
    if (box == null) throw new Error("The button isn't laid out.");
    await page.mouse.move(box.x + box.width - 4, box.y + box.height / 2);
    await page.mouse.down();
    await page.mouse.move(box.x + box.width - 40, box.y + box.height / 2, {
      steps: 4,
    });
    await page.mouse.move(box.x + box.width - 30, box.y + box.height / 2, {
      steps: 2,
    });
    await page.mouse.up();
    await expect
      .poll(async () => trayWidth(rowOf(page, "row-Lunch"), "trailing"))
      .toBe(0);
    await expect(events(page)).toHaveText("");
    await button.click();
    await expect(events(page)).toHaveText("open Lunch");
  });

  test("a tap on an open row closes it without activating the row", async ({
    page,
  }) => {
    await open(page, "/swipes");
    const row = rowOf(page, "row-Lunch");
    await swipe(page, row, -120);
    await settledTrayWidth(row, "trailing");
    await row.click({ position: { x: 20, y: 10 } });
    await expect.poll(async () => trayWidth(row, "trailing")).toBe(0);
    await expect(events(page)).toHaveText("");
  });

  test("opening one row closes another", async ({ page }) => {
    await open(page, "/swipes");
    const lunch = rowOf(page, "row-Lunch");
    const invoice = rowOf(page, "row-Invoice");
    await swipe(page, lunch, -120);
    await expect
      .poll(async () => trayWidth(lunch, "trailing"))
      .toBeGreaterThan(100);
    await swipe(page, invoice, -120);
    await expect
      .poll(async () => trayWidth(invoice, "trailing"))
      .toBeGreaterThan(100);
    await expect.poll(async () => trayWidth(lunch, "trailing")).toBe(0);
  });

  test("a vertical drag doesn't swipe", async ({ page }) => {
    await open(page, "/swipes");
    const row = rowOf(page, "row-Invoice");
    const box = await row.boundingBox();
    if (box == null) throw new Error("The row isn't laid out.");
    await page.mouse.move(box.x + box.width - 20, box.y + 4);
    await page.mouse.down();
    await page.mouse.move(box.x + box.width - 30, box.y + 60, { steps: 6 });
    await page.mouse.up();
    await expect.poll(async () => trayWidth(row, "trailing")).toBe(0);
  });

  test("the keyboard reaches the actions and reveals them", async ({
    page,
    browserName,
  }) => {
    const tab = browserName === "webkit" ? "Alt+Tab" : "Tab";
    await open(page, "/swipes");
    const row = rowOf(page, "row-Lunch");
    await page.getByTestId("open-Lunch").focus();
    await page.keyboard.press(tab);
    await expect(row.getByRole("button", { name: "Flag" })).toBeFocused();
    await expect
      .poll(async () => trayWidth(row, "leading"))
      .toBeGreaterThan(40);
    await page.keyboard.press(tab);
    await expect(row.getByRole("button", { name: "Delete" })).toBeFocused();
    await expect.poll(async () => trayWidth(row, "leading")).toBe(0);
    await expect
      .poll(async () => trayWidth(row, "trailing"))
      .toBeGreaterThan(100);
    await page.keyboard.press(tab);
    await page.keyboard.press("Enter");
    await expect(events(page)).toHaveText("archive Lunch");
    await page.keyboard.press(tab);
    await expect.poll(async () => trayWidth(row, "trailing")).toBe(0);
  });

  test("follows rows added and removed while a row is open", async ({
    page,
  }) => {
    await open(page, "/swipes");
    const row = rowOf(page, "row-Photos");
    await swipe(page, row, -120);
    await expect
      .poll(async () => trayWidth(row, "trailing"))
      .toBeGreaterThan(100);
    await page.evaluate(() => {
      document
        .querySelector<HTMLElement>('[data-testid="add-message"]')
        ?.click();
      document
        .querySelector<HTMLElement>('[data-testid="remove-invoice"]')
        ?.click();
    });
    await expect(page.getByTestId("row-Invoice")).toHaveCount(0);
    await expect(page.getByTestId("row-Note 4")).toHaveCount(1);
    await expect
      .poll(async () => trayWidth(row, "trailing"))
      .toBeGreaterThan(100);
    await row.getByRole("button", { name: "Delete" }).click();
    await expect(events(page)).toHaveText("delete Photos");
    await expect(page.getByTestId("messages").locator("li.sn-row")).toHaveCount(
      2,
    );
  });

  test("swipes by logical direction from right to left", async ({ page }) => {
    await open(page, "/swipes");
    const row = rowOf(page, "rtl-row");
    await swipe(page, row, 90);
    await expect
      .poll(async () => trayWidth(row, "trailing"))
      .toBeGreaterThan(40);
    const [rowBox, trayBox] = await Promise.all([
      row.boundingBox(),
      row.locator('.sn-swipe[data-edge="trailing"]').boundingBox(),
    ]);
    expect(trayBox?.x).toBeCloseTo(rowBox?.x ?? 0, 0);
    await row.getByRole("button", { name: "End" }).click();
    await expect(events(page)).toHaveText("rtl trailing");
    await swipe(page, row, -90);
    await expect
      .poll(async () => trayWidth(row, "leading"))
      .toBeGreaterThan(40);
  });

  test("a list with ondelete swipes to delete a row by its position", async ({
    page,
  }) => {
    await open(page, "/swipes");
    const row = rowOf(page, "note-Trim");
    await swipe(page, row, -120);
    await row.getByRole("button", { name: "Delete" }).click();
    await expect(events(page)).toHaveText("notes delete 1");
    await expect(page.getByTestId("note-Trim")).toHaveCount(0);
    const sort = rowOf(page, "note-Sort");
    const box = await sort.boundingBox();
    await swipe(page, sort, -((box?.width ?? 400) - 40), 12);
    await expect(events(page)).toHaveText("notes delete 1,notes delete 1");
  });
});

test.describe("sn-control-group", () => {
  test("reads as one group named by its title or label", async ({ page }) => {
    await open(page, "/swipes");
    const zoom = page.getByRole("group", { name: "Zoom" });
    await expect(zoom).toHaveAttribute("data-testid", "zoom");
    await expect(zoom.getByRole("button")).toHaveText(["Zoom out", "Zoom in"]);
    await zoom.getByRole("button", { name: "Zoom in" }).click();
    await expect(page.getByTestId("zoom-value")).toHaveText("110%");
    await expect(
      page.getByRole("group", { name: "Text size" }),
    ).toHaveAttribute("data-testid", "labeled");
    const hostile = page.getByTestId("hostile-group");
    await expect(hostile).toHaveAttribute("aria-label", "<b>Bold</b>");
    await expect(hostile.locator("b")).toHaveCount(0);
    await expect(hostile.getByRole("button")).toBeDisabled();
    const boxes = await zoom
      .getByRole("button")
      .evaluateAll((buttons) =>
        buttons.map((button) => button.getBoundingClientRect()),
      );
    expect(boxes[1]?.left).toBeCloseTo(boxes[0]?.right ?? 0, 0);
    expect(
      await page.evaluate(
        () =>
          (globalThis as { zoomGroup?: HTMLElement }).zoomGroup?.dataset.testid,
      ),
    ).toBe("zoom");
  });
});

test.describe("sn-section-actions", () => {
  test("renders its buttons after the section's rows", async ({ page }) => {
    await open(page, "/editing");
    const section = page.getByRole("region", { name: "Poems" });
    const items = section.getByRole("listitem");
    await expect(items).toHaveCount(3);
    await expect(items.last()).toHaveText("Add a poem");
    await expect(section.locator("li.sn-row > p")).toHaveText(["Ode", "Elegy"]);
    await items.last().getByRole("button", { name: "Add a poem" }).click();
    await expect(items).toHaveCount(4);
    await expect(items.last()).toHaveText("Add a poem");
    await expect(section.locator("li.sn-row > p")).toHaveText([
      "Ode",
      "Elegy",
      "Poem 3",
    ]);
  });
});

function books(page: Page): Locator {
  return page.getByTestId("books").locator("> li.sn-row");
}

test.describe("edit mode", () => {
  test("sn-edit-button toggles edit mode for every list on the screen", async ({
    page,
  }) => {
    const errors = await open(page, "/editing");
    const edit = page.getByTestId("edit");
    await expect(edit).toHaveText("Edit");
    await expect(page.getByTestId("locked-edit")).toBeDisabled();
    await expect(page.getByRole("button", { name: /^Delete / })).toHaveCount(0);
    await edit.click();
    await expect(edit).toHaveText("Done");
    await expect(page.getByTestId("status")).toHaveText("Editing");
    await expect(
      page.getByRole("button", { name: "Delete Iliad" }),
    ).toBeVisible();
    await expect(
      page.getByRole("button", { name: "Reorder Iliad" }),
    ).toBeVisible();
    await expect(
      page.getByRole("button", { name: "Delete Ode" }),
    ).toBeVisible();
    await expect(page.getByRole("button", { name: "Reorder Ode" })).toHaveCount(
      0,
    );
    await expect(page.getByTestId("events")).toHaveText("poems true");
    await edit.click();
    await expect(edit).toHaveText("Edit");
    await expect(page.getByTestId("status")).toHaveText("Not editing");
    await expect(page.getByRole("button", { name: /^Reorder / })).toHaveCount(
      0,
    );
    await expect(page.getByTestId("events")).toHaveText(
      "poems true,poems false",
    );
    expect(errors).toEqual([]);
  });

  test("bind:editing turns edit mode on and off from outside", async ({
    page,
  }) => {
    await open(page, "/editing");
    await page.getByTestId("toggle").click();
    await expect(page.getByTestId("edit")).toHaveText("Done");
    await expect(
      page.getByRole("button", { name: "Delete Ode" }),
    ).toBeVisible();
    await page.getByTestId("toggle").click();
    await expect(page.getByTestId("edit")).toHaveText("Edit");
    await expect(page.getByRole("button", { name: "Delete Ode" })).toHaveCount(
      0,
    );
  });

  test("the delete control asks before it deletes", async ({ page }) => {
    await open(page, "/editing");
    await page.getByTestId("edit").click();
    const control = page.getByRole("button", { name: "Delete Odyssey" });
    await control.click();
    await expect(control).toHaveAttribute("aria-expanded", "true");
    const confirm = books(page)
      .nth(1)
      .locator(".sn-swipe")
      .getByRole("button", { name: "Delete" });
    await expect(confirm).toBeFocused();
    await expect(page.getByTestId("events")).toHaveText("poems true");
    await page.keyboard.press("Escape");
    await expect(control).toBeFocused();
    await expect(control).toHaveAttribute("aria-expanded", "false");
    await page.keyboard.press("Enter");
    await expect(confirm).toBeFocused();
    await page.keyboard.press("Enter");
    await expect(page.getByTestId("events")).toHaveText("poems true,delete 1");
    await expect(books(page)).toHaveText(["Iliad", "Aeneid", "Argonautica"]);
    await expect(
      page.getByRole("button", { name: "Delete Aeneid" }),
    ).toBeFocused();
  });

  test("the keyboard reorders rows with the arrow keys", async ({ page }) => {
    await open(page, "/editing");
    await page.getByTestId("toggle").click();
    const handle = page.getByRole("button", { name: "Reorder Iliad" });
    await handle.focus();
    await page.keyboard.press("ArrowDown");
    await expect(books(page)).toHaveText([
      "Odyssey",
      "Iliad",
      "Aeneid",
      "Argonautica",
    ]);
    await expect(handle).toBeFocused();
    await page.keyboard.press("ArrowDown");
    await page.keyboard.press("ArrowUp");
    await page.keyboard.press("ArrowUp");
    await page.keyboard.press("ArrowUp");
    await expect(books(page)).toHaveText([
      "Iliad",
      "Odyssey",
      "Aeneid",
      "Argonautica",
    ]);
    await expect(page.getByTestId("events")).toHaveText(
      "poems true,move 0 2,move 1 3,move 2 1,move 1 0",
    );
    await expect(page.locator(".sn-visually-hidden[aria-live]")).toHaveText(
      "Moved to row 1 of 4",
    );
  });

  test("a pointer drag on the handle reorders, then delete follows the new order", async ({
    page,
  }) => {
    await open(page, "/editing");
    await page.getByTestId("edit").click();
    const handle = page.getByRole("button", { name: "Reorder Iliad" });
    const target = page.getByRole("button", { name: "Reorder Aeneid" });
    const from = await handle.boundingBox();
    const to = await target.boundingBox();
    if (from == null || to == null) throw new Error("No handles.");
    await page.mouse.move(from.x + from.width / 2, from.y + from.height / 2);
    await page.mouse.down();
    await page.mouse.move(to.x + to.width / 2, to.y + to.height / 2 + 4, {
      steps: 10,
    });
    await page.mouse.up();
    await expect(books(page)).toHaveText([
      "Odyssey",
      "Aeneid",
      "Iliad",
      "Argonautica",
    ]);
    await expect(page.getByTestId("events")).toHaveText("poems true,move 0 3");
    await page.getByRole("button", { name: "Delete Iliad" }).click();
    await books(page)
      .nth(2)
      .locator(".sn-swipe")
      .getByRole("button", { name: "Delete" })
      .click();
    await expect(page.getByTestId("events")).toHaveText(
      "poems true,move 0 3,delete 2",
    );
    await expect(books(page)).toHaveText(["Odyssey", "Aeneid", "Argonautica"]);
  });

  test("rows added and removed in edit mode get their controls", async ({
    page,
  }) => {
    await open(page, "/editing");
    await page.getByTestId("edit").click();
    await page.getByTestId("add-book").click();
    await expect(
      page.getByRole("button", { name: "Delete Book 5" }),
    ).toBeVisible();
    await page.getByTestId("remove-first").click();
    await expect(books(page)).toHaveText([
      "Odyssey",
      "Aeneid",
      "Argonautica",
      "Book 5",
    ]);
    await page.getByRole("button", { name: "Delete Book 5" }).click();
    await books(page)
      .nth(3)
      .locator(".sn-swipe")
      .getByRole("button", { name: "Delete" })
      .click();
    await expect(page.getByTestId("events")).toHaveText("poems true,delete 3");
    await expect(page.getByTestId("status")).toHaveText("Editing");
  });

  test("swipe actions stay closed in edit mode", async ({ page }) => {
    await open(page, "/editing");
    await page.getByTestId("edit").click();
    const row = books(page).first();
    await swipe(page, row, -120);
    await expect(row.locator(".sn-swipe")).toHaveCount(0);
    await expect(page.getByTestId("events")).toHaveText("poems true");
  });
});

test.describe("list actions without JavaScript", () => {
  test.use({ javaScriptEnabled: false });

  test("the server renders the rows, section actions, and group", async ({
    page,
  }) => {
    await page.goto("/editing");
    await expect(page.getByTestId("edit")).toHaveText("Edit");
    const section = page.getByRole("region", { name: "Poems" });
    await expect(section.getByRole("listitem").last()).toHaveText("Add a poem");
    await expect(section.locator("li.sn-row > p")).toHaveText(["Ode", "Elegy"]);
    await page.goto("/swipes");
    await expect(page.getByRole("group", { name: "Zoom" })).toBeVisible();
    await expect(page.getByTestId("open-Lunch")).toBeVisible();
  });
});

async function expectBlankRowsHidden(page: Page): Promise<void> {
  await expect(
    page.getByTestId("blank-list").locator(":scope > li.sn-row:visible"),
  ).toHaveCount(2);
  await expect(
    page
      .getByRole("region", { name: "Blank" })
      .locator(".sn-section-rows > li.sn-row:visible"),
  ).toHaveCount(2);
  const before = await rowOf(page, "before").boundingBox();
  const after = await rowOf(page, "after").boundingBox();
  if (before == null || after == null) throw new Error("No rows.");
  expect(after.y - (before.y + before.height)).toBeLessThan(2);
}

test.describe("rows", () => {
  test("a row that renders nothing leaves no row", async ({ page }) => {
    const errors = await open(page, "/rows");
    await expectBlankRowsHidden(page);
    expect(errors).toEqual([]);
  });

  test("a range input in a row of a list with ondelete keeps its drag", async ({
    page,
  }) => {
    await open(page, "/rows");
    const slider = page.getByTestId("slider");
    const box = await slider.boundingBox();
    if (box == null) throw new Error("The slider isn't laid out.");
    const x = box.x + box.width * 0.1;
    const y = box.y + box.height / 2;
    await page.mouse.move(x, y);
    await page.mouse.down();
    await page.mouse.move(x + 200, y, { steps: 10 });
    await page.mouse.up();
    await expect(page.getByTestId("level")).toHaveText("100");
    const row = rowOf(page, "slider-row");
    expect(await trayWidth(row, "trailing")).toBe(0);
    expect(await row.evaluate((item) => item.dataset.swiping)).toBeUndefined();
    const keep = rowOf(page, "item-Keep");
    await swipe(page, keep, -120);
    await expect
      .poll(async () => trayWidth(keep, "trailing"))
      .toBeGreaterThan(40);
  });

  test("presses don't leave window listeners behind", async ({ page }) => {
    await page.addInitScript(() => {
      const held = new Set<unknown>();
      const { prototype } = EventTarget;
      for (const name of ["addEventListener", "removeEventListener"]) {
        const original: unknown = Reflect.get(prototype, name);
        if (typeof original !== "function") continue;
        Object.defineProperty(prototype, name, {
          configurable: true,
          writable: true,
          value: new Proxy(original, {
            apply(target, self: unknown, parameters: Array<unknown>): unknown {
              if (self === globalThis && parameters[0] === "pointercancel") {
                if (name === "addEventListener") held.add(parameters[1]);
                else held.delete(parameters[1]);
              }
              return Reflect.apply(target, self, parameters);
            },
          }),
        });
      }
      Object.assign(globalThis, { heldCancels: held });
    });
    await open(page, "/rows");
    const count = async (): Promise<number> =>
      page.evaluate(() => {
        const held: unknown = Reflect.get(globalThis, "heldCancels");
        return held instanceof Set ? held.size : -1;
      });
    const baseline = await count();
    const box = await rowOf(page, "item-Keep").boundingBox();
    if (box == null) throw new Error("The row isn't laid out.");
    for (let press = 0; press < 20; press += 1) {
      await page.mouse.move(box.x + 20, box.y + box.height / 2);
      await page.mouse.down();
      await page.mouse.up();
    }
    expect(await count()).toBe(baseline);
    await page.mouse.down();
    await page.getByTestId("unmount").press("Enter");
    await expect(page.getByTestId("deletes")).toHaveCount(0);
    expect(await count()).toBe(baseline);
    await page.mouse.up();
  });

  test("an edit button before a list in edit mode reads Done", async ({
    page,
  }) => {
    const problems: Array<string> = [];
    page.on("console", (message) => {
      if (message.type() === "error" || message.type() === "warning")
        problems.push(message.text());
    });
    const errors = await open(page, "/edited");
    await expect(page.getByTestId("edit")).toHaveText("Done");
    await expect(page.locator(".sn-row-delete")).toHaveCount(1);
    await page.getByTestId("edit").click();
    await expect(page.getByTestId("edit")).toHaveText("Edit");
    await expect(page.locator(".sn-row-delete")).toHaveCount(0);
    expect(errors).toEqual([]);
    expect(problems).toEqual([]);
  });
});

test.describe("rows without JavaScript", () => {
  test.use({ javaScriptEnabled: false });

  test("a row that renders nothing leaves no row", async ({ page }) => {
    await page.goto("/rows");
    await expectBlankRowsHidden(page);
  });

  test("an edit button before a list in edit mode reads Done", async ({
    page,
  }) => {
    await page.goto("/edited");
    await expect(page.getByTestId("edit")).toHaveText("Done");
    await expect(page.locator(".sn-row-delete")).toHaveCount(1);
  });
});
