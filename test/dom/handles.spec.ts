import type { Locator, Page } from "playwright/test";
import { expect, test } from "playwright/test";

type Handle = "page" | "list" | "search";

declare global {
  var handles: Record<Handle, HTMLElement | undefined> & {
    rows: Array<HTMLElement | undefined>;
  };
  var rowHandles: {
    rows: Array<HTMLElement | null | undefined>;
    plain: Array<HTMLElement | null | undefined>;
    search: HTMLElement | null | undefined;
    clicks: Array<{ name: string; target: EventTarget | null }>;
    inputs: Array<EventTarget | null>;
    farewells: Array<string | undefined>;
  };
}

const names = ["Ada", "Grace", "Edsger"];

async function openHandles(page: Page): Promise<void> {
  await page.goto("/handles");
  await page.locator("html[data-hydrated]").waitFor({ state: "attached" });
}

function roots(page: Page): Array<[Handle, Locator]> {
  const screen = page.getByTestId("handles-screen");
  return [
    ["page", screen],
    ["list", page.getByTestId("handles-list")],
    ["search", screen.locator("search.sn-search")],
  ];
}

test.describe("bind:this on native elements", () => {
  test("binds each element to its root HTMLElement", async ({ page }) => {
    await openHandles(page);
    for (const [name, root] of roots(page)) {
      const isRoot = await root.evaluate((element, key) => {
        const { handles } = globalThis;
        const handle = handles[key];
        return handle instanceof HTMLElement && handle === element;
      }, name);
      expect(isRoot, name).toBe(true);
    }
    for (const [index, name] of names.entries()) {
      const isRow = await page
        .getByTestId(`row-${name}`)
        .evaluate((element, at) => {
          const { handles } = globalThis;
          return handles.rows[at] === element;
        }, index);
      expect(isRow, name).toBe(true);
    }
  });

  test("the handles focus, scroll into view, and measure", async ({ page }) => {
    await openHandles(page);
    for (const [name, root] of roots(page)) {
      await page.evaluate((key) => {
        const { handles } = globalThis;
        const handle = handles[key];
        if (handle == null) return;
        handle.tabIndex = -1;
        handle.focus({ preventScroll: true });
      }, name);
      await expect(root, name).toBeFocused();
    }

    const list = page.getByTestId("handles-list");
    await expect(list).not.toBeInViewport();
    await page.evaluate(() => {
      const { handles } = globalThis;
      handles.list?.scrollIntoView();
    });
    await expect(list).toBeInViewport();

    const rect = await page.evaluate(() => {
      const { handles } = globalThis;
      const bounds = handles.list?.getBoundingClientRect();
      return bounds == null
        ? null
        : {
            x: bounds.x,
            y: bounds.y,
            width: bounds.width,
            height: bounds.height,
          };
    });
    const box = await list.boundingBox();
    if (rect == null || box == null)
      throw new Error("The list isn't laid out.");
    expect(rect.height).toBeGreaterThan(0);
    for (const key of ["x", "y", "width", "height"] as const)
      expect(rect[key], key).toBeCloseTo(box[key], 0);
  });

  test("bind:this works beside bind:value", async ({ page }) => {
    await openHandles(page);
    await page.getByRole("searchbox", { name: "Find people" }).fill("ada");
    await expect(page.getByTestId("query")).toHaveText("Query: ada");
  });
});

test.describe("bind:this without JavaScript", () => {
  test.use({ javaScriptEnabled: false });

  test("the server renders the bound elements", async ({ page }) => {
    await page.goto("/handles");
    for (const [name, root] of roots(page))
      await expect(root, name).toBeAttached();
    await expect(
      page.getByTestId("handles-list").getByRole("listitem"),
    ).toHaveText(names);
  });
});

type Slot = string | null | undefined;

async function slotsOf(page: Page): Promise<Array<Array<Slot>>> {
  return page.evaluate(() => {
    const { rows, plain } = globalThis.rowHandles;
    return [rows, plain].map((handles) =>
      Array.from(handles, (element) =>
        element == null ? element : element.textContent.trim(),
      ),
    );
  });
}

async function expectSlots(page: Page): Promise<void> {
  const shown = await page
    .getByTestId("rows")
    .locator(".sn-link")
    .allTextContents();
  const names = shown.map((name) => name.trim());
  const [rows = [], plain] = await slotsOf(page);
  expect(rows).toEqual(plain);
  expect(rows.slice(0, names.length)).toEqual(names);
  expect(rows.slice(names.length).every((row) => row === null)).toBe(true);
}

async function expectOwnClicks(page: Page): Promise<void> {
  const links = page.getByTestId("rows").locator(".sn-link");
  const all = await links.all();
  for (const link of all) {
    const text = await link.textContent();
    const name = text?.trim() ?? "";
    await link.click();
    const isOwn = await link.evaluate((element, own) => {
      const last = globalThis.rowHandles.clicks.at(-1);
      return last?.name === own && last.target === element;
    }, name);
    expect(isOwn, name).toBe(true);
  }
}

test.describe("bind:this on native elements in a keyed each", () => {
  test("the handles follow their rows like bind:this on HTML elements", async ({
    page,
  }) => {
    await page.goto("/handles/rows");
    await page.locator("html[data-hydrated]").waitFor({ state: "attached" });
    await expectSlots(page);
    await page.getByTestId("remove-first").click();
    await expect(page.getByTestId("rows").locator(".sn-link")).toHaveText([
      "Grace",
      "Edsger",
    ]);
    await expectSlots(page);
    await page.getByTestId("reverse").click();
    await expect(page.getByTestId("rows").locator(".sn-link")).toHaveText([
      "Edsger",
      "Grace",
    ]);
    await expectSlots(page);
    await page.getByTestId("toggle").click();
    await expect(page.getByTestId("rows")).toHaveCount(0);
    await expectSlots(page);
  });

  test("each row's events reach its own handler and element", async ({
    page,
  }) => {
    await page.goto("/handles/rows");
    await page.locator("html[data-hydrated]").waitFor({ state: "attached" });
    await expectOwnClicks(page);
    await page.getByTestId("remove-first").click();
    await expectOwnClicks(page);
    await page.getByTestId("reverse").click();
    await expectOwnClicks(page);
  });

  test("sn-search events don't go through the bound handle", async ({
    page,
  }) => {
    await page.goto("/handles/rows");
    await page.locator("html[data-hydrated]").waitFor({ state: "attached" });
    await page.getByTestId("forget-search").click();
    await page.getByRole("searchbox", { name: "Find people" }).fill("ada");
    const result = await page
      .locator("search.sn-search")
      .evaluate((element) => {
        const { rowHandles } = globalThis;
        return {
          search: rowHandles.search,
          isOwn: rowHandles.inputs.at(-1) === element,
        };
      });
    expect(result).toEqual({ search: null, isOwn: true });
  });

  test("onDestroy still reads the bound element, as with HTML elements", async ({
    page,
  }) => {
    await page.goto("/handles/rows");
    await page.locator("html[data-hydrated]").waitFor({ state: "attached" });
    await page.getByTestId("toggle-farewell").click();
    await expect(page.getByTestId("farewell")).toHaveCount(0);
    const farewells = await page.evaluate(
      () => globalThis.rowHandles.farewells,
    );
    expect(farewells).toEqual(["Farewell"]);
  });
});
