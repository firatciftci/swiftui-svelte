import { writeFileSync } from "node:fs";
import path from "node:path";
import process from "node:process";
import { chromium } from "playwright";
import { LAYOUT_FIXTURES } from "../test/differential/layout-fixtures.ts";
import { renderFixtures } from "../test/differential/layout-harness.ts";

const OUTPUT = path.resolve(
  import.meta.dirname,
  "../Tests/SvelteNativeTests/Fixtures/layout-differential.json",
);

const browser = await chromium.launch();
try {
  const fixtures = await renderFixtures(LAYOUT_FIXTURES, browser);
  writeFileSync(
    OUTPUT,
    `${JSON.stringify({ version: 1, fixtures }, null, 2)}\n`,
  );
  process.stdout.write(
    `Wrote ${String(fixtures.length)} fixtures to ${OUTPUT}\n`,
  );
} finally {
  await browser.close();
}
