import type { Page } from "playwright/test";
import { expect, test } from "playwright/test";

const wide = { width: 1024, height: 768 };
const narrow = { width: 390, height: 844 };

async function open(page: Page, path = "/split"): Promise<Array<Error>> {
  const errors: Array<Error> = [];
  page.on("pageerror", (error) => {
    errors.push(error);
  });
  await page.goto(path);
  await page.locator("html[data-hydrated]").waitFor({ state: "attached" });
  return errors;
}

function column(page: Page, name: string) {
  return page.getByTestId("split").getByTestId(name);
}

function landmark(page: Page, role: "navigation" | "main") {
  return page.getByTestId("split").locator(`[role="${role}"]`);
}

async function expectColumns(
  page: Page,
  shown: Array<"sidebar" | "content" | "detail">,
): Promise<void> {
  for (const name of ["sidebar", "content", "detail"] as const) {
    if (shown.includes(name)) await expect(column(page, name)).toBeVisible();
    else await expect(column(page, name)).toBeHidden();
  }
}

async function boxOf(page: Page, name: "sidebar" | "content" | "detail") {
  const box = await column(page, name).boundingBox();
  if (box == null) throw new Error(`The ${name} column isn't laid out.`);
  return box;
}

test.describe("sn-split when wide", () => {
  test.use({ viewport: wide });

  test("lays out the sidebar, content, and detail side by side", async ({
    page,
  }) => {
    await open(page);
    await expectColumns(page, ["sidebar", "content", "detail"]);
    const sidebar = await boxOf(page, "sidebar");
    const content = await boxOf(page, "content");
    const detail = await boxOf(page, "detail");
    expect(sidebar.width).toBeCloseTo(240, 0);
    expect(content.x).toBeCloseTo(sidebar.x + sidebar.width, 0);
    expect(detail.x).toBeCloseTo(content.x + content.width, 0);
    expect(detail.x + detail.width).toBeCloseTo(wide.width, 0);
    expect(content.y).toBe(sidebar.y);
    expect(detail.y).toBe(sidebar.y);
    await expect(page.getByRole("button", { name: /^Back to/ })).toHaveCount(0);
    await expect(
      page.getByRole("button", { name: "Hide Sidebar" }),
    ).toBeVisible();
  });

  test("a link in the sidebar replaces the detail column's content", async ({
    page,
  }) => {
    await open(page);
    await page.getByTestId("folder-inbox").click();
    await expect(column(page, "content")).toContainText("Compiler draft");
    await page.getByTestId("item-2").click();
    await expect(page.getByTestId("body")).toHaveText(
      "The first draft of the compiler is ready for review.",
    );
    await expectColumns(page, ["sidebar", "content", "detail"]);
    await expect(page.getByTestId("split-state")).toHaveText("all detail");
  });

  test("visibility changes from outside, including an unknown value", async ({
    page,
  }) => {
    const errors = await open(page);
    await page.getByTestId("set-double").click();
    await expectColumns(page, ["content", "detail"]);
    await expect(
      page.getByRole("button", { name: "Show Sidebar" }),
    ).toBeVisible();
    const toggle = await page
      .getByRole("button", { name: "Show Sidebar" })
      .boundingBox();
    const content = await boxOf(page, "content");
    expect(toggle?.x).toBeGreaterThanOrEqual(content.x);
    await page.getByTestId("set-detail-only").click();
    await expectColumns(page, ["detail"]);
    const detail = await boxOf(page, "detail");
    expect(detail.width).toBeCloseTo(wide.width, 0);
    await page.getByTestId("set-unknown").click();
    await expect(page.getByTestId("split-state")).toHaveText(
      "sideways sidebar",
    );
    await expectColumns(page, ["sidebar", "content", "detail"]);
    await page.getByTestId("set-all").click();
    await expectColumns(page, ["sidebar", "content", "detail"]);
    await expect(page.getByTestId("split-events")).toHaveText("");
    expect(errors).toEqual([]);
  });

  test("the sidebar button changes visibility and binds it back", async ({
    page,
  }) => {
    await open(page);
    await page.getByRole("button", { name: "Hide Sidebar" }).click();
    await expectColumns(page, ["content", "detail"]);
    await expect(page.getByTestId("split-state")).toHaveText(
      "doubleColumn sidebar",
    );
    await page.getByRole("button", { name: "Show Sidebar" }).click();
    await expectColumns(page, ["sidebar", "content", "detail"]);
    await expect(page.getByTestId("split-state")).toHaveText("all sidebar");
    await expect(page.getByTestId("split-events")).toHaveText(
      "visibility:doubleColumn:split,visibility:all:split",
    );
    await page.getByTestId("set-unknown").click();
    await page.getByRole("button", { name: "Hide Sidebar" }).click();
    await expect(page.getByTestId("split-state")).toHaveText(
      "doubleColumn sidebar",
    );
  });
});

test.describe("sn-split when narrow", () => {
  test.use({ viewport: narrow });

  test("shows one column with a back control, and Back returns to the sidebar", async ({
    page,
  }) => {
    await open(page);
    await expectColumns(page, ["sidebar"]);
    await expect(
      page.getByRole("button", { name: "Hide Sidebar" }),
    ).toBeHidden();
    const sidebar = await boxOf(page, "sidebar");
    expect(sidebar.width).toBeCloseTo(narrow.width, 0);
    await page.getByTestId("folder-inbox").click();
    await expectColumns(page, ["content"]);
    await expect(
      page.getByRole("heading", { level: 1, name: "Inbox" }),
    ).toBeFocused();
    await expect(page.getByTestId("split-state")).toHaveText("all content");
    await page.getByTestId("item-1").click();
    await expectColumns(page, ["detail"]);
    await expect(page.getByTestId("body")).toBeVisible();
    await page.getByRole("button", { name: "Back to Inbox" }).click();
    await expectColumns(page, ["content"]);
    await page.getByRole("button", { name: "Back to Folders" }).click();
    await expectColumns(page, ["sidebar"]);
    await expect(page.getByTestId("split-state")).toHaveText("all sidebar");
    await expect(page.getByTestId("split-events")).toHaveText(
      [
        "column:content:split",
        "column:detail:split",
        "column:content:split",
        "column:sidebar:split",
      ].join(","),
    );
  });

  test("browser Back and Forward move between the columns", async ({
    page,
  }) => {
    await open(page);
    const start = await page.evaluate(() => history.length);
    await page.getByTestId("folder-archive").click();
    await page.getByTestId("item-3").click();
    await expectColumns(page, ["detail"]);
    expect(await page.evaluate(() => history.length)).toBe(start + 2);
    await page.goBack();
    await expectColumns(page, ["content"]);
    await page.goBack();
    await expectColumns(page, ["sidebar"]);
    await expect(page.getByTestId("split-state")).toHaveText("all sidebar");
    await page.goForward();
    await expectColumns(page, ["content"]);
    await page.getByRole("button", { name: "Back to Folders" }).click();
    await expectColumns(page, ["sidebar"]);
    expect(await page.evaluate(() => history.length)).toBe(start + 2);
  });

  test("compactcolumn changes from outside", async ({ page }) => {
    await open(page);
    await page.getByTestId("set-content").click();
    await expectColumns(page, ["content"]);
    await expect(
      page.getByRole("button", { name: "Back to Folders" }),
    ).toBeVisible();
    await page.getByTestId("set-detail-only").click();
    await expectColumns(page, ["content"]);
    await expect(page.getByTestId("split-events")).toHaveText("");
  });
});

test("resizing across the breakpoint keeps the selected detail", async ({
  page,
}) => {
  await page.setViewportSize(wide);
  await open(page);
  await page.getByTestId("folder-inbox").click();
  await page.getByTestId("item-2").click();
  await expect(page.getByTestId("split-state")).toHaveText("all detail");
  await page.setViewportSize(narrow);
  await expectColumns(page, ["detail"]);
  await expect(page.getByTestId("body")).toBeVisible();
  await page.getByRole("button", { name: "Back to Inbox" }).click();
  await expectColumns(page, ["content"]);
  await page.setViewportSize(wide);
  await expectColumns(page, ["sidebar", "content", "detail"]);
  await expect(page.getByTestId("body")).toHaveText(
    "The first draft of the compiler is ready for review.",
  );
  await expect(page.getByRole("button", { name: /^Back to/ })).toHaveCount(0);
  await page.setViewportSize(narrow);
  await expectColumns(page, ["content"]);
  await page.getByRole("button", { name: "Back to Folders" }).click();
  await expectColumns(page, ["sidebar"]);
});

test.describe("sn-split without JavaScript", () => {
  test.use({ javaScriptEnabled: false });

  test("renders the columns and their landmarks on the server", async ({
    page,
  }) => {
    await page.setViewportSize(wide);
    await page.goto("/split");
    await expectColumns(page, ["sidebar", "content", "detail"]);
    await expect(
      page.getByRole("navigation", { name: "Folders" }),
    ).toHaveAttribute("data-testid", "sidebar");
    await expect(page.getByRole("main")).toHaveAttribute(
      "data-testid",
      "detail",
    );
    await page.setViewportSize(narrow);
    await expectColumns(page, ["sidebar"]);
    await page.goto("/split/stack");
    await expect(
      page.getByRole("navigation", { name: "People" }),
    ).toBeVisible();
    await page.setViewportSize(wide);
    await expect(page.getByRole("main")).toHaveAttribute(
      "data-testid",
      "detail",
    );
  });
});

test.describe("sn-split with a stack column", () => {
  test("goes back from the stack's root to the sidebar when narrow", async ({
    page,
  }) => {
    await page.setViewportSize(narrow);
    await open(page, "/split/stack");
    await page.getByTestId("person-Ada").click();
    await expect(page.getByTestId("detail-root")).toBeVisible();
    await expect(page.getByTestId("sidebar")).toBeHidden();
    await expect(page.getByTestId("stack-state")).toHaveText("detail");
    await page.getByTestId("about").click();
    await expect(page.getByTestId("about-text")).toHaveText("About Ada.");
    await page.getByRole("button", { name: "Back to Ada" }).click();
    await expect(page.getByTestId("detail-root")).toBeVisible();
    await page.getByRole("button", { name: "Back to People" }).click();
    await expect(page.getByTestId("sidebar")).toBeVisible();
    await expect(page.getByTestId("stack-state")).toHaveText("sidebar");
  });

  test("shows the stack beside the sidebar when wide", async ({ page }) => {
    await page.setViewportSize(wide);
    await open(page, "/split/stack");
    await page.getByTestId("person-Grace").click();
    await expect(page.getByTestId("sidebar")).toBeVisible();
    await expect(page.getByTestId("detail-root")).toBeVisible();
    await expect(
      page.getByRole("button", { name: "Back to People" }),
    ).toBeHidden();
    await page.getByTestId("about").click();
    await expect(
      page.getByRole("button", { name: "Back to Grace" }),
    ).toBeVisible();
    await expect(page.getByTestId("sidebar")).toBeVisible();
  });
});

test.describe("sn-split with columns that aren't screens", () => {
  test("a link in the sidebar shows a plain detail column when narrow", async ({
    page,
  }) => {
    await page.setViewportSize(narrow);
    const errors = await open(page, "/split/columns");
    await expect(column(page, "sidebar")).toBeVisible();
    await expect(column(page, "detail")).toBeHidden();
    await page.getByTestId("place-paris").click();
    await expect(page.getByTestId("columns-state")).toHaveText("detail");
    await expect(column(page, "detail")).toBeVisible();
    await expect(column(page, "sidebar")).toBeHidden();
    await expect(page.getByTestId("place")).toHaveText("Paris");
    expect(errors).toEqual([]);
  });

  test("compactcolumn set from outside adds a history entry that Back undoes", async ({
    page,
  }) => {
    await page.setViewportSize(narrow);
    await open(page, "/split/columns");
    const start = await page.evaluate(() => history.length);
    await page.getByTestId("set-detail").click();
    await expect(column(page, "detail")).toBeVisible();
    expect(await page.evaluate(() => history.length)).toBe(start + 1);
    await page.goBack();
    await expect(column(page, "sidebar")).toBeVisible();
    await expect(column(page, "detail")).toBeHidden();
    await expect(page.getByTestId("columns-state")).toHaveText("sidebar");
  });

  for (const [name, viewport] of [
    ["wide", wide],
    ["narrow", narrow],
  ] as const) {
    test.describe(`when ${name}`, () => {
      test.use({ viewport });

      test("the sidebar stays a navigation landmark after hydration", async ({
        page,
      }) => {
        await open(page, "/split/columns");
        await expect(
          page.getByRole("navigation", { name: "Places" }),
        ).toHaveAttribute("data-testid", "sidebar");
        await expect(landmark(page, "main")).toHaveCount(0);
      });

      test("a stack in a dialog opened from a column isn't a column", async ({
        page,
      }) => {
        await open(page, "/split/columns");
        await page.getByTestId("set-detail").click();
        await page.getByTestId("open-sheet").click();
        await expect(page.getByTestId("sheet-text")).toBeVisible();
        await expect(page.getByTestId("sheet-stack")).not.toHaveAttribute(
          "role",
          /.*/,
        );
        await expect(
          page.getByTestId("sheet").getByRole("button", { name: /^Back/ }),
        ).toHaveCount(0);
        await expect(page.getByTestId("sidebar")).toHaveAttribute(
          "role",
          "navigation",
        );
        await expect(page.getByTestId("columns-state")).toHaveText("detail");
      });

      test("a column added or removed after mount updates the count and landmarks", async ({
        page,
      }) => {
        await open(page, "/split/columns");
        await page.getByTestId("toggle-notes").click();
        await expect(landmark(page, "main")).toHaveAttribute(
          "data-testid",
          "notes",
        );
        await expect(landmark(page, "navigation")).toHaveAttribute(
          "data-testid",
          "sidebar",
        );
        await page.getByTestId("set-detail").click();
        await expect(column(page, "notes")).toBeVisible();
        if (name === "narrow")
          await expect(column(page, "detail")).toBeHidden();
        await page.getByTestId("toggle-notes").click();
        await expect(column(page, "notes")).toHaveCount(0);
        await expect(landmark(page, "main")).toHaveCount(0);
        await expect(column(page, "detail")).toBeVisible();
        await expect(landmark(page, "navigation")).toHaveAttribute(
          "data-testid",
          "sidebar",
        );

        await open(page, "/split/flipped");
        await expect(landmark(page, "main")).toHaveAttribute(
          "data-testid",
          "detail",
        );
        await expect(landmark(page, "navigation")).toHaveCount(0);
        await expect(column(page, "content")).not.toHaveAttribute("role", /.*/);
        await page.getByTestId("toggle-wide").click();
        await expect(column(page, "content")).toHaveCount(0);
        await expect(landmark(page, "main")).toHaveAttribute(
          "data-testid",
          "detail",
        );
      });
    });
  }
});

test.describe("sn-split with columns that aren't screens, without JavaScript", () => {
  test.use({ javaScriptEnabled: false, viewport: wide });

  test("marks the same landmarks on the server", async ({ page }) => {
    await page.goto("/split/columns");
    await expect(
      page.getByRole("navigation", { name: "Places" }),
    ).toHaveAttribute("data-testid", "sidebar");
    await expect(page.getByRole("main")).toHaveCount(0);
    await page.goto("/split/flipped");
    await expect(page.getByRole("main")).toHaveAttribute(
      "data-testid",
      "detail",
    );
    await expect(page.getByRole("navigation")).toHaveCount(0);
    await expect(column(page, "content")).not.toHaveAttribute("role", /.*/);
  });
});

test.describe("sn-split with a dialog and a search beside its columns", () => {
  for (const [name, viewport] of [
    ["wide", wide],
    ["narrow", narrow],
  ] as const) {
    test.describe(`when ${name}`, () => {
      test.use({ viewport });

      test("counts only the two screens as columns", async ({ page }) => {
        const errors = await open(page, "/split/attachments");
        await expect(landmark(page, "main")).toHaveAttribute(
          "data-testid",
          "detail",
        );
        await expect(
          page.getByRole("navigation", { name: "Mailboxes" }),
        ).toHaveAttribute("data-testid", "sidebar");
        if (name === "wide") {
          await expectColumns(page, ["sidebar", "detail"]);
          const sidebar = await boxOf(page, "sidebar");
          const detail = await boxOf(page, "detail");
          expect(detail.x).toBeCloseTo(sidebar.x + sidebar.width, 0);
          expect(detail.x + detail.width).toBeCloseTo(wide.width, 0);
        } else {
          await expectColumns(page, ["sidebar"]);
          await page.getByTestId("inbox").click();
          await expect(page.getByTestId("attachments-state")).toHaveText(
            "detail",
          );
          await expectColumns(page, ["detail"]);
          await page.getByRole("button", { name: "Back to Mailboxes" }).click();
          await expectColumns(page, ["sidebar"]);
          await page.getByTestId("inbox").click();
        }
        await page.getByTestId("compose").click();
        const dialog = page.getByRole("dialog");
        await expect(dialog).toBeVisible();
        await expect(dialog.getByTestId("composer-text")).toHaveText(
          "New message",
        );
        await expect(landmark(page, "main")).toHaveAttribute(
          "data-testid",
          "detail",
        );
        expect(errors).toEqual([]);
      });
    });
  }
});

test.describe("sn-split with a dialog and a search beside its columns, without JavaScript", () => {
  test.use({ javaScriptEnabled: false });

  test("marks the landmarks and lays out the two columns on the server", async ({
    page,
  }) => {
    await page.setViewportSize(wide);
    await page.goto("/split/attachments");
    await expect(page.getByRole("main")).toHaveAttribute(
      "data-testid",
      "detail",
    );
    await expect(
      page.getByRole("navigation", { name: "Mailboxes" }),
    ).toHaveAttribute("data-testid", "sidebar");
    await expectColumns(page, ["sidebar", "detail"]);
    const sidebar = await boxOf(page, "sidebar");
    const detail = await boxOf(page, "detail");
    expect(detail.x).toBeCloseTo(sidebar.x + sidebar.width, 0);
    await page.setViewportSize(narrow);
    await expectColumns(page, ["sidebar"]);
  });
});
