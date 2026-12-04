import { readFileSync } from "node:fs";
import path from "node:path";
import { expect, test } from "playwright/test";
import { fixtures } from "../layout/fixtures.ts";

type Frame = [number, number, number, number];

const fixtureFolder = path.resolve(
  import.meta.dirname,
  "../../Tests/SvelteNativeTests/Fixtures",
);
const committed = JSON.parse(
  readFileSync(path.join(fixtureFolder, "layout-differential.json"), "utf8"),
) as { fixtures: Array<{ name: string; frames: Record<string, Frame> }> };
const ahem = readFileSync(path.join(fixtureFolder, "Ahem.ttf")).toString(
  "base64",
);

for (const [index, fixture] of fixtures.entries()) {
  test(`${fixture.name} lays out as in Chromium`, async ({ page }) => {
    const expected = committed.fixtures.find(
      ({ name }) => name === fixture.name,
    )?.frames;
    if (expected == null) throw new Error(`No frames for ${fixture.name}.`);
    await page.goto("/layout");
    await page.locator("html[data-hydrated]").waitFor({ state: "attached" });
    await page.addStyleTag({
      content: `@font-face { font-family: Ahem; src: url(data:font/ttf;base64,${ahem}); }`,
    });
    await page.evaluate(async () => {
      await document.fonts.load("10px Ahem");
      await document.fonts.ready;
    });
    const measured = await page
      .locator(`[data-fixture="${String(index)}"]`)
      .evaluate((container) => {
        const origin = container
          .querySelector('[data-id="1"]')
          ?.getBoundingClientRect();
        const frames: Record<string, Frame> = {};
        for (const element of container.querySelectorAll<HTMLElement>(
          "[data-id]",
        )) {
          const rect = element.getBoundingClientRect();
          frames[element.dataset.id ?? ""] =
            element.getClientRects().length === 0
              ? [0, 0, 0, 0]
              : [
                  rect.x - (origin?.x ?? 0),
                  rect.y - (origin?.y ?? 0),
                  rect.width,
                  rect.height,
                ];
        }
        return frames;
      });
    expect(new Set(Object.keys(measured))).toEqual(
      new Set(Object.keys(expected)),
    );
    for (const [id, frame] of Object.entries(expected)) {
      const actual = measured[id] ?? [];
      for (const [axis, value] of frame.entries())
        expect
          .soft(
            Math.abs((actual[axis] ?? NaN) - value),
            `frame ${id} is [${actual.join(", ")}], not [${frame.join(", ")}]`,
          )
          .toBeLessThanOrEqual(0.5);
    }
  });
}
