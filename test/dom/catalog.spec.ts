import process from "node:process";
import { expect, test } from "playwright/test";
import {
  libraries,
  modifierGroups,
  sections,
} from "../../example/src/catalog/sections.ts";
import unsupported from "../../src/dom/unsupported.json" with { type: "json" };
import { openPage } from "./catalog-page.ts";

const pages = [
  ...sections.flatMap((section) => section.elements),
  ...libraries,
  ...modifierGroups.map((group) => group.name),
];

const knownFailures = new Map<string, { item: string; problem: RegExp }>([
  ["charts", { item: "dom-charts", problem: /^unknown element <\w+>$/ }],
  ["maps", { item: "dom-maps", problem: /^unknown element <\w+>$/ }],
]);

function isUnsupported(name: string): boolean {
  return (
    Object.hasOwn(unsupported.elements, name) || /^(?:ios|android):/.test(name)
  );
}

test.use({ baseURL: process.env.SN_CATALOG_URL });

for (const key of pages) {
  test(`the ${key} page renders without errors`, async ({ page }) => {
    const known = knownFailures.get(key);
    const found = await openPage(page, key);
    const problems = found.filter((problem) => !known?.problem.test(problem));
    if (known != null)
      expect(
        found.length,
        `${key} no longer fails as ${known.item} expects, so drop it from knownFailures`,
      ).toBeGreaterThan(problems.length);
    const placeholders = await page
      .locator("[data-sn-placeholder]")
      .evaluateAll((found: Array<HTMLElement>) =>
        found.map((element) => element.dataset.snPlaceholder),
      );
    expect(problems).toEqual([]);
    expect(
      placeholders.filter((name) => name == null || !isUnsupported(name)),
    ).toEqual([]);
  });
}

test("an element without a web version shows a placeholder that links to the docs", async ({
  page,
}) => {
  const key = pages.find((name) => Object.hasOwn(unsupported.elements, name));
  expect(key).toBeDefined();
  await openPage(page, key ?? "");
  const placeholder = page.locator(`[data-sn-placeholder="${key ?? ""}"]`);
  await expect(placeholder.first()).toBeVisible();
  await expect(placeholder.first()).toContainText(`<${key ?? ""}>`);
  await expect(placeholder.first()).toHaveAttribute(
    "href",
    /documentation\/docs\/20-web\/10-web-differences\.md#elements-without-a-web-version$/,
  );
});

test("the mdsvex page renders its Markdown as HTML", async ({ page }) => {
  await openPage(page, "mdsvex");
  await expect(
    page.getByRole("heading", { name: "Markdown with mdsvex" }),
  ).toBeVisible();
  await expect(page.getByText("bold", { exact: true })).toBeVisible();
});

test("the img page draws its asset catalog and bundled images", async ({
  page,
}) => {
  await openPage(page, "img");
  for (const name of ["Svelte Native logo", "Downsampled logo"]) {
    const image = page.getByRole("img", { name, exact: true });
    await expect
      .poll(async () =>
        image.evaluate((element: HTMLImageElement) => element.naturalWidth),
      )
      .toBeGreaterThan(0);
  }
});
