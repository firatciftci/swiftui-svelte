import type { Page } from "playwright/test";
import { expect } from "playwright/test";
import {
  libraries,
  modifierGroups,
  sections,
} from "../../example/src/catalog/sections.ts";

export const pages = [
  ...sections.flatMap((section) => section.elements),
  ...libraries,
  ...modifierGroups.map((group) => group.name),
];

function isDeliberateFailure(url: string): boolean {
  return URL.parse(url)?.hostname === "invalid.example";
}

export async function openPage(
  page: Page,
  key: string,
): Promise<Array<string>> {
  const problems: Array<string> = [];
  page.on("console", (message) => {
    if (isDeliberateFailure(message.location().url)) return;
    if (
      message.type() === "error" ||
      (message.type() === "warning" && message.text().includes("[svelte]"))
    )
      problems.push(`${message.type()}: ${message.text()}`);
  });
  page.on("pageerror", (error) => {
    problems.push(`pageerror: ${error.message}`);
  });
  await page.goto("/");
  const entry = page.getByTestId(`catalog-${key}`);
  await expect(async () => {
    await page.getByRole("tab", { name: "Catalog" }).click();
    await expect(entry).toBeVisible({ timeout: 1000 });
  }).toPass();
  await entry.click();
  await page.waitForLoadState("networkidle");
  await page.evaluate(
    async () =>
      new Promise((resolve) => {
        requestAnimationFrame(() => requestAnimationFrame(resolve));
      }),
  );
  const unknown = await page.evaluate(() =>
    [...document.querySelectorAll("*")]
      .filter((element) => element instanceof HTMLUnknownElement)
      .map((element) => element.localName),
  );
  const names = new Set(unknown);
  for (const name of names) problems.push(`unknown element <${name}>`);
  return problems;
}
