import type { Buffer } from "node:buffer";
import type { Locator, Page } from "playwright/test";
import { readFileSync } from "node:fs";
import path from "node:path";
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

const host = path.join(import.meta.dirname, "../../example/ios/SvelteHost");
const logos = ["logo@2x.png", "logo@3x.png"].map((name) =>
  readFileSync(path.join(host, "Assets.xcassets/Logo.imageset", name)),
);
const mono = readFileSync(path.join(host, "Resources/logo-mono.png"));

async function openAssets(page: Page): Promise<void> {
  await page.goto("/images/assets");
  await page.locator("html[data-hydrated]").waitFor({ state: "attached" });
}

async function drawn(
  image: Locator,
): Promise<{ source: string; width: number; natural: number }> {
  await expect
    .poll(async () =>
      image.evaluate(
        (element: HTMLImageElement) =>
          element.complete && element.naturalWidth > 0,
      ),
    )
    .toBe(true);
  return image.evaluate((element: HTMLImageElement) => ({
    source: element.currentSrc,
    width: element.getBoundingClientRect().width,
    natural: element.naturalWidth,
  }));
}

async function drawnBytes(page: Page, image: Locator): Promise<Buffer> {
  const { source } = await drawn(image);
  return bytesOf(page, source);
}

async function bytesOf(page: Page, url: string): Promise<Buffer> {
  const response = await page.request.get(url);
  expect(response.ok()).toBe(true);
  return response.body();
}

test.describe("img assets", () => {
  test("draws an asset: name from the asset catalog at its point size", async ({
    page,
  }) => {
    await openAssets(page);
    const image = page.getByTestId("asset");
    await expect(image).toHaveAttribute("srcset", /\S+ 2x, \S+ 3x$/);
    const { source, width } = await drawn(image);
    expect(source).toMatch(/\/_app\/immutable\/assets\/logo@[23]x/);
    expect(logos).toContainEqual(await bytesOf(page, source));
    expect(width).toBeGreaterThan(53);
    expect(width).toBeLessThan(54);
  });

  test("draws a bundled image by its path in the app bundle", async ({
    page,
  }) => {
    await openAssets(page);
    const image = page.getByTestId("bundled");
    await expect(image).not.toHaveAttribute("srcset");
    const { source, natural } = await drawn(image);
    expect(natural).toBe(161);
    expect(await bytesOf(page, source)).toEqual(mono);
  });

  test("tiles an asset and labels with one", async ({ page }) => {
    await openAssets(page);
    const tile = await page
      .getByTestId("tile")
      .evaluate((element) => getComputedStyle(element).backgroundImage);
    expect(tile).toMatch(/^url\(".*\/_app\/immutable\/assets\/logo@2x/);
    const icon = page.getByTestId("label").locator("img");
    await expect(icon).toHaveAttribute("alt", "");
    expect(logos).toContainEqual(await drawnBytes(page, icon));
  });

  test("the server renders the resolved image", async ({ page }) => {
    const response = await page.request.get("/images/assets");
    const html = await response.text();
    const image = /<img[^>]*data-testid="asset"[^>]*>/.exec(html)?.[0] ?? "";
    expect(image).toMatch(
      /srcset="\/_app\/immutable\/assets\/logo@2x\.\w+\.png 2x, \/_app\/immutable\/assets\/logo@3x\.\w+\.png 3x"/,
    );
    expect(image).not.toMatch(/\ssrc=/);
    expect(html).not.toContain('src="asset:');
  });

  test("resolves a src that changes at run time and draws nothing for an unknown name", async ({
    page,
  }) => {
    await openAssets(page);
    const image = page.getByTestId("dynamic");
    expect(logos).toContainEqual(await drawnBytes(page, image));
    await page.getByRole("button", { name: "Next image" }).click();
    await expect(image).not.toHaveAttribute("srcset");
    expect(await drawnBytes(page, image)).toEqual(mono);
    await page.getByRole("button", { name: "Next image" }).click();
    await expect(image).not.toHaveAttribute("src");
    await expect(image).not.toHaveAttribute("srcset");
    await expect(image).toBeHidden();
    await page.getByRole("button", { name: "Next image" }).click();
    await expect(image).toBeVisible();
  });

  test("never turns a hostile name into a URL", async ({ page }) => {
    const requested: Array<string> = [];
    page.on("request", (request) => {
      requested.push(request.url());
    });
    await openAssets(page);
    const hostile = page.locator('[data-testid^="hostile-"]');
    await expect(hostile).toHaveCount(10);
    const images = await hostile.all();
    for (const image of images) {
      await expect(image).not.toHaveAttribute("src");
      await expect(image).not.toHaveAttribute("srcset");
      await expect(image).toBeHidden();
    }
    const origin = new URL(page.url()).origin;
    for (const url of requested) {
      expect(
        url.startsWith(`${origin}/`) ||
          url.startsWith("https://invalid.example/"),
      ).toBe(true);
      expect(url).not.toMatch(/passwd|javascript:|@fs|xcassets/);
    }
  });

  test("leaves a URL, a relative path outside the bundle, and a path that leaves it as the page wrote them", async ({
    page,
  }) => {
    await openAssets(page);
    await expect(page.getByTestId("remote")).toHaveAttribute(
      "src",
      "https://invalid.example/logo.png",
    );
    await expect(page.getByTestId("relative")).toHaveAttribute(
      "src",
      "teapot.png",
    );
    const outside = [
      "../Resources/logo-mono.png",
      "..%2fResources%2flogo-mono.png",
      "/logo-mono.png",
      "Resources/logo-mono.png",
    ];
    const positioned = outside.entries();
    for (const [position, name] of positioned)
      await expect(
        page.getByTestId(`outside-${String(position)}`),
      ).toHaveAttribute("src", name);
  });
});
