import type { Locator, Page } from "playwright/test";
import { expect, test } from "playwright/test";

type Handle = "page" | "list" | "search";

declare global {
  var handles: Record<Handle, HTMLElement | undefined> & {
    rows: Array<HTMLElement | undefined>;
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
