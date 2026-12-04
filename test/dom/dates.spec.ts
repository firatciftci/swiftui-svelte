import type { Locator, Page } from "playwright/test";
import { expect, test } from "playwright/test";

declare global {
  var datePicker: HTMLElement | undefined;
}

async function openDates(page: Page): Promise<void> {
  await page.clock.setFixedTime(new Date("2026-03-10T12:00:00Z"));
  await page.goto("/dates");
  await page.locator("html[data-hydrated]").waitFor({ state: "attached" });
}

function calendar(page: Page, name: string): Locator {
  return page.getByTestId(name);
}

function cell(page: Page, name: string, date: string): Locator {
  return calendar(page, name).getByRole("gridcell", { name: date });
}

const zones = [
  {
    zone: "far east",
    timezoneId: "Pacific/Kiritimati",
    today: "March 11, 2026",
    instantDay: "March 15, 2026",
  },
  {
    zone: "far west",
    timezoneId: "Pacific/Pago_Pago",
    today: "March 10, 2026",
    instantDay: "March 14, 2026",
  },
];

for (const { zone, timezoneId, today, instantDay } of zones) {
  test.describe(`sn-date-picker in the ${zone}`, () => {
    test.use({ timezoneId, locale: "en-US" });

    test("picks one day as YYYY-MM-DD", async ({ page }) => {
      const messages: Array<string> = [];
      page.on("console", (message) => {
        if (message.type() === "error" || message.type() === "warning")
          messages.push(message.text());
      });
      await openDates(page);
      const pickup = calendar(page, "pickup");
      await expect(pickup).toHaveAccessibleName("Pickup day");
      await expect(pickup.getByRole("grid")).toHaveAccessibleName("March 2026");
      await expect(
        pickup.locator('[aria-current="date"]'),
      ).toHaveAccessibleName(new RegExp(today));
      await expect(pickup.getByRole("columnheader")).toHaveText([
        "Sun",
        "Mon",
        "Tue",
        "Wed",
        "Thu",
        "Fri",
        "Sat",
      ]);
      await cell(page, "pickup", "March 15, 2026").click();
      await expect(page.getByTestId("pickup-day")).toHaveText("2026-03-15");
      await expect(cell(page, "pickup", "March 15, 2026")).toHaveAttribute(
        "aria-selected",
        "true",
      );
      await cell(page, "pickup", "March 1, 2026").click();
      await expect(page.getByTestId("pickup-day")).toHaveText("2026-03-01");
      await expect(pickup.locator('[aria-selected="true"]')).toHaveCount(1);
      await cell(page, "pickup", "March 1, 2026").click();
      await expect(page.getByTestId("changes")).toHaveText(
        "pickup 2026-03-15; pickup 2026-03-01",
      );
      expect(
        await pickup.evaluate((element) => globalThis.datePicker === element),
      ).toBe(true);
      expect(messages).toEqual([]);
    });

    test("picks several days with multiple", async ({ page }) => {
      await openDates(page);
      const delivery = calendar(page, "delivery");
      await expect(delivery.getByRole("grid")).toHaveAttribute(
        "aria-multiselectable",
        "true",
      );
      await cell(page, "delivery", "March 15, 2026").click();
      await cell(page, "delivery", "March 3, 2026").click();
      await delivery.getByRole("button", { name: "Next Month" }).click();
      await expect(delivery.getByRole("grid")).toHaveAccessibleName(
        "April 2026",
      );
      await cell(page, "delivery", "April 1, 2026").click();
      await expect(page.getByTestId("delivery-days")).toHaveText(
        "2026-03-03, 2026-03-15, 2026-04-01",
      );
      await delivery.getByRole("button", { name: "Previous Month" }).click();
      await cell(page, "delivery", "March 15, 2026").click();
      await expect(page.getByTestId("delivery-days")).toHaveText(
        "2026-03-03, 2026-04-01",
      );
      await expect(delivery.locator('[aria-selected="true"]')).toHaveCount(1);
      await expect(delivery.getByRole("grid")).toHaveAccessibleName(
        "March 2026",
      );
    });

    test("respects min and max", async ({ page }) => {
      await openDates(page);
      const bounded = calendar(page, "bounded");
      await expect(cell(page, "bounded", "March 4, 2026")).toHaveAttribute(
        "aria-disabled",
        "true",
      );
      await expect(cell(page, "bounded", "March 21, 2026")).toHaveAttribute(
        "aria-disabled",
        "true",
      );
      await expect(
        bounded.getByRole("button", { name: "Previous Month" }),
      ).toBeDisabled();
      await expect(
        bounded.getByRole("button", { name: "Next Month" }),
      ).toBeDisabled();
      await cell(page, "bounded", "March 4, 2026").click({ force: true });
      await cell(page, "bounded", "March 21, 2026").click({ force: true });
      await expect(page.getByTestId("bounded-day")).toHaveText("2026-03-12");
      await cell(page, "bounded", "March 12, 2026").focus();
      await page.keyboard.press("PageDown");
      await expect(cell(page, "bounded", "March 20, 2026")).toBeFocused();
      await page.keyboard.press("Shift+PageUp");
      await expect(cell(page, "bounded", "March 5, 2026")).toBeFocused();
      await page.keyboard.press("ArrowLeft");
      await expect(cell(page, "bounded", "March 5, 2026")).toBeFocused();
      await page.keyboard.press("Enter");
      await expect(page.getByTestId("bounded-day")).toHaveText("2026-03-05");
      await expect(page.getByTestId("changes")).toHaveText(
        "bounded 2026-03-05",
      );
    });

    test("follows min, max, and value changed after mount", async ({
      page,
    }) => {
      await openDates(page);
      const bounded = calendar(page, "bounded");
      const grid = bounded.getByRole("grid");
      await page.getByTestId("move-bounds").click();
      await expect(grid).toHaveAccessibleName("April 2026");
      await expect(cell(page, "bounded", "April 1, 2026")).toHaveAttribute(
        "aria-disabled",
        "true",
      );
      await expect(cell(page, "bounded", "April 2, 2026")).toHaveAttribute(
        "tabindex",
        "0",
      );
      await expect(page.getByTestId("bounded-day")).toHaveText("2026-03-12");

      await page.getByTestId("outside").click();
      await expect(grid).toHaveAccessibleName("April 2026");
      await expect(cell(page, "bounded", "April 25, 2026")).toHaveAttribute(
        "tabindex",
        "0",
      );
      await expect(bounded.locator('[aria-selected="true"]')).toHaveCount(0);
      await expect(page.getByTestId("bounded-day")).toHaveText("2026-05-30");

      await page.getByTestId("impossible").click();
      await expect(bounded.locator('[aria-selected="true"]')).toHaveCount(0);
      await expect(page.getByTestId("bounded-day")).toHaveText("2026-02-30");
      await page.getByTestId("garbage").click();
      await expect(bounded.locator('[aria-selected="true"]')).toHaveCount(0);
      await expect(page.getByTestId("bounded-day")).toHaveText("x");
      await expect(page.getByTestId("changes")).toHaveText("");

      await page.getByTestId("date-bound").click();
      await page.getByTestId("instant-bound").click();
      await page.getByTestId("inside").click();
      await expect(grid).toHaveAccessibleName("March 2026");
      await expect(cell(page, "bounded", "March 18, 2026")).toHaveAttribute(
        "aria-selected",
        "true",
      );
      await expect(cell(page, "bounded", "March 7, 2026")).toHaveAttribute(
        "aria-disabled",
        "true",
      );
      await expect(cell(page, "bounded", "March 8, 2026")).not.toHaveAttribute(
        "aria-disabled",
      );
      await expect(cell(page, "bounded", instantDay)).not.toHaveAttribute(
        "aria-disabled",
      );
      const after =
        instantDay === "March 15, 2026" ? "March 16, 2026" : "March 15, 2026";
      await expect(cell(page, "bounded", after)).toHaveAttribute(
        "aria-disabled",
        "true",
      );
    });

    test("works from the keyboard as the APG date grid", async ({ page }) => {
      await openDates(page);
      const keys = calendar(page, "keys");
      const grid = keys.getByRole("grid");
      await expect(keys.locator('td[tabindex="0"]')).toHaveCount(1);
      await cell(page, "keys", "March 10, 2026").focus();
      const steps: Array<[string, string]> = [
        ["ArrowRight", "March 11, 2026"],
        ["ArrowDown", "March 18, 2026"],
        ["ArrowLeft", "March 17, 2026"],
        ["ArrowUp", "March 10, 2026"],
        ["Home", "March 8, 2026"],
        ["End", "March 14, 2026"],
        ["PageDown", "April 14, 2026"],
        ["Shift+PageDown", "April 14, 2027"],
        ["Shift+PageUp", "April 14, 2026"],
        ["PageUp", "March 14, 2026"],
        ["ArrowUp", "March 7, 2026"],
        ["ArrowUp", "February 28, 2026"],
      ];
      for (const [key, date] of steps) {
        await page.keyboard.press(key);
        await expect(cell(page, "keys", date), key).toBeFocused();
        await expect(keys.locator('td[tabindex="0"]')).toHaveCount(1);
      }
      await expect(grid).toHaveAccessibleName("February 2026");
      await page.keyboard.press("Enter");
      await expect(page.getByTestId("keys-day")).toHaveText("2026-02-28");
      await page.keyboard.press("ArrowRight");
      await expect(grid).toHaveAccessibleName("March 2026");
      await page.keyboard.press("Space");
      await expect(page.getByTestId("keys-day")).toHaveText("2026-03-01");
      await expect(cell(page, "keys", "March 1, 2026")).toBeFocused();
    });

    test("disabled set after mount turns the calendar off until it's cleared", async ({
      page,
    }) => {
      await openDates(page);
      const keys = calendar(page, "keys");
      await page.getByTestId("lock").click();
      await expect(keys).toHaveAttribute("aria-disabled", "true");
      await expect(keys.locator('td[tabindex="0"]')).toHaveCount(0);
      await expect(
        keys.getByRole("button", { name: "Next Month" }),
      ).toBeDisabled();
      await cell(page, "keys", "March 20, 2026").dispatchEvent("click");
      await expect(page.getByTestId("keys-day")).toHaveText("2026-03-10");
      await page.getByTestId("lock").click();
      await expect(keys.locator('td[tabindex="0"]')).toHaveCount(1);
      await cell(page, "keys", "March 20, 2026").click();
      await expect(page.getByTestId("keys-day")).toHaveText("2026-03-20");
    });
  });
}

test("moves to a day set from outside that the person picked before", async ({
  page,
}) => {
  await openDates(page);
  const pickup = calendar(page, "pickup");
  await cell(page, "pickup", "March 15, 2026").click();
  await page.getByTestId("pickup-june").click();
  await expect(pickup.getByRole("grid")).toHaveAccessibleName("June 2026");
  await pickup.getByRole("button", { name: "Next Month" }).click();
  await expect(pickup.getByRole("grid")).toHaveAccessibleName("July 2026");
  await page.getByTestId("pickup-march").click();
  await expect(pickup.getByRole("grid")).toHaveAccessibleName("March 2026");
  await expect(cell(page, "pickup", "March 15, 2026")).toHaveAttribute(
    "tabindex",
    "0",
  );
});
