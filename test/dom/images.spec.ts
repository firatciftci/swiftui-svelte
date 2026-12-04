import type { Locator, Page } from "playwright/test";
import { expect, test } from "playwright/test";

async function open(page: Page): Promise<void> {
  await page.goto("/images");
  await page.locator("html[data-hydrated]").waitFor({ state: "attached" });
}

async function styleOf(
  image: Locator,
): Promise<Record<"fit" | "image" | "repeat" | "color" | "opacity", string>> {
  return image.evaluate((element) => {
    const style = getComputedStyle(element);
    return {
      fit: style.objectFit,
      image: style.backgroundImage,
      repeat: style.backgroundRepeat,
      color: style.backgroundColor,
      opacity: style.opacity,
    };
  });
}

async function fitOf(image: Locator): Promise<string> {
  const style = await styleOf(image);
  return style.fit;
}

test.describe("img fit", () => {
  test("scales the image as each fit does on iOS", async ({ page }) => {
    await open(page);
    const fits: Array<[string, string]> = [
      ["default", "contain"],
      ["fit", "contain"],
      ["fill", "cover"],
      ["stretch", "fill"],
      ["tile", "none"],
    ];
    for (const [id, fit] of fits) {
      const style = await styleOf(page.getByTestId(id));
      expect(style.fit, id).toBe(fit);
    }
    const tile = await styleOf(page.getByTestId("tile"));
    expect(tile.image).toMatch(/^url\("data:image\/png;base64,/);
    expect(tile.repeat).toBe("repeat");
    for (const id of ["fit", "fill", "stretch", "tile"])
      await expect(page.getByTestId(id)).not.toHaveAttribute("fit");
  });

  test("the server renders a fixed fit in the style", async ({ page }) => {
    const response = await page.request.get("/images");
    const html = await response.text();
    const fill = /<img[^>]*data-testid="fill"[^>]*>/.exec(html)?.[0] ?? "";
    expect(fill).toContain("object-fit: cover");
    expect(html).not.toMatch(/\sfit="/);
  });

  test("fit changes after mount and keeps the element's own style", async ({
    page,
  }) => {
    await open(page);
    const image = page.getByTestId("dynamic");
    expect(await styleOf(image)).toMatchObject({
      fit: "cover",
      opacity: "0.9",
    });
    await page.getByRole("button", { name: "Use stretch" }).click();
    await expect.poll(async () => fitOf(image)).toBe("fill");
    await page.getByRole("button", { name: "Use tile" }).click();
    await expect
      .poll(async () => {
        const style = await styleOf(image);
        return style.image;
      })
      .toMatch(/^url\(/);
    await page.getByRole("button", { name: "Use fit" }).click();
    await expect.poll(async () => fitOf(image)).toBe("contain");
    expect(await styleOf(image)).toMatchObject({
      image: "none",
      opacity: "0.9",
    });
  });

  test("ignores a hostile fit and keeps a hostile src inside its URL", async ({
    page,
  }) => {
    await open(page);
    const hostile = page.getByTestId("hostile");
    expect(await styleOf(hostile)).toMatchObject({
      fit: "contain",
      color: "rgba(0, 0, 0, 0)",
    });
    expect(await hostile.getAttribute("style")).toBe(
      "width: 64px; height: 32px",
    );
    const source = await styleOf(page.getByTestId("hostile-source"));
    expect(source.color).toBe("rgba(0, 0, 0, 0)");
    expect(source.repeat).toBe("repeat");
    expect(source.image).toContain("background: red");
    expect(source.image).toMatch(/^url\(".*"\)$/);
  });
});
