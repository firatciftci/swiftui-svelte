import type { Page } from "playwright/test";
import { expect, test } from "playwright/test";

declare global {
  var timelineRuns: number;
  var timelineElement: HTMLElement | undefined;
}

test.use({ timezoneId: "UTC", locale: "en-US" });

async function openTimeline(page: Page): Promise<void> {
  await page.clock.install({ time: new Date("2026-03-10T12:00:00Z") });
  await page.clock.pauseAt(new Date("2026-03-10T12:00:00.300Z"));
  await page.goto("/timeline");
  await page.locator("html[data-hydrated]").waitFor({ state: "attached" });
}

test.describe("sn-timeline", () => {
  test("everysecond redraws time children on whole seconds", async ({
    page,
  }) => {
    await openTimeline(page);
    const clock = page.getByTestId("clock");
    await expect(clock).toHaveText("12:00:00 PM");
    await expect(clock).toHaveAttribute("datetime", "2026-03-10T12:00:00.000Z");
    await expect(clock).toHaveCSS("font-variant-numeric", "tabular-nums");
    await expect(clock).toHaveCSS("color", "rgb(255, 59, 48)");
    await page.clock.runFor(699);
    await expect(clock).toHaveText("12:00:00 PM");
    await page.clock.runFor(1);
    await expect(clock).toHaveText("12:00:01 PM");
    await expect(clock).toHaveAttribute("datetime", "2026-03-10T12:00:01.000Z");
    await page.clock.runFor(1000);
    await expect(clock).toHaveText("12:00:02 PM");
    await expect(page.getByTestId("hostile")).toHaveText("12:00:02 PM");
    await expect(page.getByTestId("fixed")).toHaveText("March 10, 2026");
    expect(await page.evaluate(() => globalThis.timelineRuns)).toBe(1);
    expect(
      await page
        .getByTestId("seconds")
        .evaluate((element) => globalThis.timelineElement === element),
    ).toBe(true);
  });

  test("periodic and everyminute schedules tick on whole intervals", async ({
    page,
  }) => {
    await openTimeline(page);
    const five = page.getByTestId("five");
    const minute = page.getByTestId("minute");
    await expect(five).toHaveText("12:00:00 PM");
    await page.clock.runFor(4699);
    await expect(five).toHaveText("12:00:00 PM");
    await page.clock.runFor(1);
    await expect(five).toHaveText("12:00:05 PM");
    await expect(minute).toHaveText("12:00 PM");
    await page.clock.runFor(55_000);
    await expect(minute).toHaveText("12:01 PM");
    await expect(five).toHaveText("12:01:00 PM");
  });

  test("paused holds the last tick until it's cleared", async ({ page }) => {
    await openTimeline(page);
    const clock = page.getByTestId("clock");
    const frame = page.getByTestId("frame");
    await page.clock.runFor(700);
    await expect(clock).toHaveText("12:00:01 PM");
    await page.getByTestId("pause").click();
    const held = await frame.getAttribute("datetime");
    await page.clock.runFor(3000);
    await expect(clock).toHaveText("12:00:01 PM");
    await expect(frame).toHaveAttribute("datetime", held ?? "");
    await page.getByTestId("pause").click();
    await expect(clock).toHaveText("12:00:04 PM");
    await page.clock.runFor(100);
    await expect(frame).not.toHaveAttribute("datetime", held ?? "");
    await page.clock.runFor(900);
    await expect(clock).toHaveText("12:00:05 PM");
    expect(await page.evaluate(() => globalThis.timelineRuns)).toBe(1);
  });

  test("animation redraws on every frame", async ({ page }) => {
    await openTimeline(page);
    const frame = page.getByTestId("frame");
    const first = await frame.getAttribute("datetime");
    await page.clock.runFor(50);
    await expect(frame).not.toHaveAttribute("datetime", first ?? "");
  });

  test("time outside a timeline shows its datetime or the time it was drawn", async ({
    page,
  }) => {
    await openTimeline(page);
    const timer = page.getByTestId("timer");
    await expect(timer).toHaveText("1:05");
    await page.clock.runFor(700);
    await expect(timer).toHaveText("1:06");
    const drawn = page.getByTestId("drawn");
    await expect(drawn).toHaveText("12:00:00 PM");
    await page.clock.runFor(2000);
    await expect(drawn).toHaveText("12:00:00 PM");
    await expect(page.getByTestId("malformed")).toHaveText(
      "March 10, 2026 at 12:00 PM",
    );
  });
});
