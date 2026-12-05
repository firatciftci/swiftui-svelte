import type { Locator, Page } from "playwright/test";
import process from "node:process";
import { expect, test } from "playwright/test";
import { openPage } from "./catalog-page.ts";

const size = { width: 600, height: 400 };
const camera = { latitude: 41.0082, longitude: 28.9784, span: 4 };

function mercator(latitude: number, longitude: number): [number, number] {
  const radians = (latitude * Math.PI) / 180;
  return [
    (longitude + 180) / 360,
    (1 - Math.log(Math.tan(Math.PI / 4 + radians / 2)) / Math.PI) / 2,
  ];
}

function expectedPoint(
  latitude: number,
  longitude: number,
  center: { latitude: number; longitude: number; span: number },
): [number, number] {
  const north = mercator(center.latitude + center.span / 2, 0)[1];
  const south = mercator(center.latitude - center.span / 2, 0)[1];
  const zoom = Math.min(
    Math.log2((size.width * 360) / (center.span * 512)),
    Math.log2(size.height / ((south - north) * 512)),
  );
  const world = 512 * 2 ** zoom;
  const [cx, cy] = mercator(center.latitude, center.longitude);
  const [x, y] = mercator(latitude, longitude);
  return [
    size.width / 2 + (x - cx) * world,
    size.height / 2 + (y - cy) * world,
  ];
}

async function open(page: Page): Promise<Locator> {
  await page.goto("/maps");
  await page.locator("html[data-hydrated]").waitFor({ state: "attached" });
  const map = page.getByTestId("map");
  await expect(map).toHaveAttribute("data-ready", "");
  return map;
}

async function pointOf(map: Locator, name: string): Promise<[number, number]> {
  const marker = map
    .locator("li")
    .filter({ hasText: new RegExp(String.raw`^\s*${name}\s*$`) });
  return marker.evaluate((element) => {
    const container = element.closest(".sn-mapview")?.getBoundingClientRect();
    const box = element.getBoundingClientRect();
    return [box.x - (container?.x ?? 0), box.y - (container?.y ?? 0)];
  });
}

async function centerOf(page: Page): Promise<[number, number]> {
  const text = (await page.getByTestId("center").textContent()) ?? "";
  const [latitude = NaN, longitude = NaN] = text.split(",").map(Number);
  return [latitude, longitude];
}

async function longitudeOf(page: Page): Promise<number> {
  const [, longitude] = await centerOf(page);
  return longitude;
}

async function xOf(map: Locator, name: string): Promise<number> {
  const [x] = await pointOf(map, name);
  return x;
}

test.describe("mapview", () => {
  test("draws each marker at its projected position for the camera", async ({
    page,
  }) => {
    const map = await open(page);
    await expect(map).toHaveCSS("width", `${String(size.width)}px`);
    for (const [name, latitude, longitude] of [
      ["Istanbul", 41.0082, 28.9784],
      ["Ankara", 39.9334, 32.8597],
    ] as const) {
      const [x, y] = expectedPoint(latitude, longitude, camera);
      await expect
        .poll(async () => pointOf(map, name))
        .toEqual([expect.closeTo(x, 0), expect.closeTo(y, 0)]);
    }
  });

  test("reports the region when the person pans, and the app's center follows", async ({
    page,
  }) => {
    const map = await open(page);
    await expect(page.getByTestId("changes")).not.toHaveText("0");
    const [, before] = await centerOf(page);
    await map.scrollIntoViewIfNeeded();
    const [startX, startY] = await pointOf(map, "Istanbul");
    const box = await map.boundingBox();
    if (box == null) throw new Error("the map has no box");
    await page.mouse.move(box.x + 350, box.y + 300);
    await page.mouse.down();
    await page.mouse.move(box.x + 400, box.y + 300, { steps: 5 });
    await page.mouse.move(box.x + 450, box.y + 300, { steps: 5 });
    let last = NaN;
    await expect
      .poll(
        async () => {
          const [x] = await pointOf(map, "Istanbul");
          const shift = x - startX;
          const isStill = shift === last;
          last = shift;
          return isStill ? shift : NaN;
        },
        { intervals: [250] },
      )
      .toBeCloseTo(100, -1);
    await page.mouse.up();
    await expect.poll(async () => longitudeOf(page)).toBeLessThan(before - 0.1);
    const [movedX, movedY] = await pointOf(map, "Istanbul");
    expect(movedX - startX).toBeCloseTo(100, -1);
    expect(movedY).toBeCloseTo(startY, 0);
  });

  test("moves the camera when the app changes the center or span", async ({
    page,
  }) => {
    const map = await open(page);
    await page.getByTestId("to-ankara").click();
    await expect
      .poll(async () => pointOf(map, "Ankara"), { timeout: 10_000 })
      .toEqual([expect.closeTo(300, 0), expect.closeTo(200, 0)]);
    await expect
      .poll(async () => centerOf(page))
      .toEqual([expect.closeTo(39.9334, 3), expect.closeTo(32.8597, 3)]);
    const [x] = await pointOf(map, "Istanbul");
    await page.getByTestId("zoom-in").click();
    await expect.poll(async () => xOf(map, "Istanbul")).toBeLessThan(x - 100);
  });

  test("pans by keyboard and reaches and selects a marker", async ({
    page,
    browserName,
  }) => {
    const tab = browserName === "webkit" ? "Alt+Tab" : "Tab";
    const map = await open(page);
    const canvas = map.locator("canvas");
    await expect(canvas).toHaveAttribute("tabindex", "0");
    await canvas.focus();
    const [, before] = await centerOf(page);
    await page.keyboard.press("ArrowRight");
    await expect.poll(async () => longitudeOf(page)).toBeGreaterThan(before);
    const istanbul = map.getByRole("button", { name: "Istanbul", exact: true });
    await canvas.focus();
    await expect(async () => {
      await page.keyboard.press(tab);
      await expect(map.getByRole("button").first()).toBeFocused({
        timeout: 200,
      });
    }).toPass();
    await istanbul.focus();
    await expect(istanbul).toHaveAttribute("aria-pressed", "false");
    await page.keyboard.press("Enter");
    await expect(istanbul).toHaveAttribute("aria-pressed", "true");
    await page.keyboard.press("Escape");
    await expect(istanbul).toHaveAttribute("aria-pressed", "false");
    await page.keyboard.press("Space");
    await expect(istanbul).toHaveAttribute("aria-pressed", "true");
    const ankara = map.getByRole("button", { name: "Ankara", exact: true });
    await ankara.focus();
    await page.keyboard.press("Enter");
    await expect(ankara).toHaveAttribute("aria-pressed", "true");
    await expect(istanbul).toHaveAttribute("aria-pressed", "false");
  });

  test("sends no request off localhost", async ({ page }) => {
    const requests: Array<string> = [];
    page.on("request", (request) => {
      requests.push(request.url());
    });
    const map = await open(page);
    const box = await map.boundingBox();
    if (box == null) throw new Error("the map has no box");
    await page.mouse.move(box.x + 300, box.y + 200);
    await page.mouse.wheel(0, -400);
    await expect(page.getByTestId("changes")).not.toHaveText("0");
    await expect(map.locator(".maplibregl-ctrl-attrib")).toBeAttached();
    expect(requests.some((url) => url.endsWith("/map-style.json"))).toBe(true);
    const outside = requests.filter((url) => {
      const { protocol, hostname } = new URL(url);
      return (
        (protocol === "http:" || protocol === "https:") &&
        hostname !== "localhost" &&
        hostname !== "127.0.0.1"
      );
    });
    expect(outside).toEqual([]);
  });

  test("skips invalid coordinates and draws titles and tints as plain values", async ({
    page,
  }) => {
    const map = await open(page);
    await expect(map.getByRole("button")).toHaveCount(3);
    for (const name of ["Nowhere", "Beyond the pole"])
      await expect(map.getByRole("button", { name })).toHaveCount(0);
    const hostile = map.getByRole("button", { name: /<img src="x"/ });
    await expect(hostile).toContainText('<img src="x" onerror=');
    await expect(map.locator("img")).toHaveCount(0);
    const pwned = await page.evaluate((): unknown =>
      Reflect.get(globalThis, "pwned"),
    );
    expect(pwned).toBeUndefined();
    const balloon = hostile.locator(".sn-mapview-balloon");
    await expect(balloon).toHaveCSS("background-image", "none");
    await expect(balloon).not.toHaveAttribute("style", /url/);
    const blue = map
      .getByRole("button", { name: "Istanbul", exact: true })
      .locator(".sn-mapview-balloon");
    await expect(blue).toHaveCSS("background-color", "rgb(0, 122, 255)");
  });

  test("frames its markers without a center", async ({ page }) => {
    await open(page);
    const framed = page.getByTestId("framed");
    await expect(framed).toHaveAttribute("data-ready", "");
    for (const name of ["Istanbul", "Ankara"]) {
      const [x, y] = await pointOf(framed, name);
      expect(x).toBeGreaterThan(0);
      expect(x).toBeLessThan(300);
      expect(y).toBeGreaterThan(0);
      expect(y).toBeLessThan(200);
    }
  });

  test("the server renders a sized map with its markers listed", async ({
    page,
  }) => {
    const response = await page.request.get("/maps");
    const html = await response.text();
    const map = /<div[^>]*data-testid="map"[^>]*>/.exec(html)?.[0] ?? "";
    expect(map).toContain("width: 600px");
    expect(map).toContain("height: 400px");
    expect(map).not.toContain("data-ready");
    expect(html).toContain('<ul class="sn-mapview-markers');
    expect(html).toContain("&lt;img src=");
    expect(html).not.toContain('<img src="x"');
    expect(html).not.toContain("<canvas");
  });

  test("lists its markers without JavaScript", async ({ browser }) => {
    const context = await browser.newContext({ javaScriptEnabled: false });
    const page = await context.newPage();
    await page.goto("/maps");
    const map = page.getByTestId("map");
    await expect(map).toHaveCSS("height", "400px");
    for (const name of ["Istanbul", "Ankara"])
      await expect(
        map.getByRole("button", { name, exact: true }),
      ).toBeVisible();
    await context.close();
  });
});

test.describe("mapview without a style", () => {
  test.use({ baseURL: process.env.SN_CATALOG_URL });

  test("draws its markers on a plain background and warns", async ({
    page,
  }) => {
    const warnings: Array<string> = [];
    page.on("console", (message) => {
      if (message.type() === "warning") warnings.push(message.text());
    });
    expect(await openPage(page, "maps")).toEqual([]);
    const map = page.getByTestId("catalog-map");
    await expect(map).toHaveAttribute("data-ready", "");
    await expect(
      map.getByRole("button", { name: "Istanbul", exact: true }),
    ).toBeVisible();
    expect(
      warnings.some((text) => text.includes("has no map style on the web")),
    ).toBe(true);
  });
});
