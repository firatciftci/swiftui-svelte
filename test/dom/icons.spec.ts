import type { Locator, Page } from "playwright/test";
import { expect, test } from "playwright/test";
import { lucide } from "../../src/icons/sets.ts";

async function open(page: Page, path: string): Promise<void> {
  await page.goto(path);
  await page.locator("html[data-hydrated]").waitFor({ state: "attached" });
}

function pathsOf(name: string): Array<string> {
  const resolved = lucide().resolve(name);
  if (resolved?.kind !== "vector") throw new Error(`No lucide:${name}`);
  return resolved.icon.shapes.map((shape) => shape.d);
}

async function attributesOf(
  locator: Locator,
  name: string,
): Promise<Array<string | null>> {
  return locator.evaluateAll(
    (elements, attribute) =>
      elements.map((element) => element.getAttribute(attribute)),
    name,
  );
}

async function sizeOf(locator: Locator): Promise<[number, number]> {
  const box = await locator.boundingBox();
  if (box == null) throw new Error("The icon isn't laid out.");
  return [Math.round(box.width), Math.round(box.height)];
}

test.describe("icons", () => {
  test("a Lucide icon draws at its size, color, and stroke width with a name", async ({
    page,
  }) => {
    await open(page, "/icons");
    const icon = page.getByRole("img", { name: "Favorite" });
    await expect(icon).toHaveAttribute("data-testid", "lucide");
    expect(await sizeOf(icon)).toEqual([32, 32]);
    await expect(icon).toHaveCSS("color", "rgb(255, 45, 85)");
    const paths = icon.locator("path");
    expect(await attributesOf(paths, "d")).toEqual(pathsOf("heart"));
    expect(await attributesOf(paths, "stroke-width")).toEqual(["1"]);
    await expect(paths.first()).toHaveCSS("stroke", "rgb(255, 45, 85)");
    await expect(paths.first()).toHaveCSS("fill", "none");
  });

  test("a Hugeicons icon draws at its size and stays out of the accessibility tree", async ({
    page,
  }) => {
    await open(page, "/icons");
    const icon = page.getByTestId("hugeicons");
    await expect(icon).toHaveAttribute("aria-hidden", "true");
    expect(await sizeOf(icon)).toEqual([24, 24]);
    expect(await icon.locator("path").count()).toBeGreaterThan(0);
    const named = page.getByRole("img");
    await expect(named).toHaveCount(3);
    for (const [index, name] of ["Favorite", "Verified", "Hostile"].entries())
      await expect(named.nth(index)).toHaveAccessibleName(name);
  });

  test("an app SVG keeps its own colors and strokes", async ({ page }) => {
    await open(page, "/icons");
    const icon = page.getByRole("img", { name: "Verified" });
    expect(await sizeOf(icon)).toEqual([40, 40]);
    await expect(icon).toHaveAttribute("viewBox", "0 0 16 16");
    const paths = icon.locator("path");
    expect(await attributesOf(paths, "fill")).toEqual(["#0a84ff", "none"]);
    expect(await attributesOf(paths, "stroke")).toEqual([
      "none",
      "currentColor",
    ]);
    expect(await attributesOf(paths, "stroke-width")).toEqual(["1.5", "1.5"]);
    expect(await attributesOf(paths, "stroke-linecap")).toEqual([
      "butt",
      "round",
    ]);
  });

  test("the web override and an alias of an sf: name pick the web icon", async ({
    page,
  }) => {
    await open(page, "/icons");
    expect(
      await attributesOf(page.getByTestId("override").locator("path"), "d"),
    ).toEqual(pathsOf("star"));
    expect(
      await attributesOf(page.getByTestId("alias").locator("path"), "d"),
    ).toEqual(pathsOf("settings"));
  });

  test("an app SVG's handlers and paint URLs don't reach the page", async ({
    page,
  }) => {
    await open(page, "/icons");
    const icon = page.getByRole("img", { name: "Hostile" });
    const attributes = await icon.evaluate((svg) =>
      [svg, ...svg.querySelectorAll("*")].flatMap((element) =>
        element.getAttributeNames(),
      ),
    );
    expect(attributes.filter((name) => name.startsWith("on"))).toEqual([]);
    expect(await attributesOf(icon.locator("path"), "fill")).toEqual([
      "currentColor",
    ]);
    expect(await attributesOf(icon.locator("path"), "stroke")).toEqual([
      "currentColor",
    ]);
    await expect(icon.locator(":not(path)")).toHaveCount(0);
  });

  test("an unknown name from app data draws nothing and adds no markup", async ({
    page,
  }) => {
    const dialogs: Array<string> = [];
    page.on("dialog", (dialog) => {
      dialogs.push(dialog.message());
      void dialog.dismiss();
    });
    await open(page, "/icons/unknown");
    const icon = page.getByTestId("unknown");
    await expect(icon).toBeAttached();
    await expect(icon).toBeEmpty();
    await expect(page.locator("img")).toHaveCount(0);
    expect(dialogs).toEqual([]);
  });
});

test.describe("icons without JavaScript", () => {
  test.use({ javaScriptEnabled: false });

  test("the server renders each icon's paths", async ({ page }) => {
    await page.goto("/icons");
    const icon = page.getByRole("img", { name: "Favorite" });
    expect(await attributesOf(icon.locator("path"), "d")).toEqual(
      pathsOf("heart"),
    );
    expect(await sizeOf(icon)).toEqual([32, 32]);
  });
});
