import { writeFileSync } from "node:fs";
import process from "node:process";
import { chromium } from "playwright";
import { fixtures } from "../test/layout/fixtures.ts";
import {
  measureFixtures,
  OUTPUT,
  resolveFixtures,
} from "../test/layout/harness.ts";

const browser = await chromium.launch();
try {
  const measured = await measureFixtures(
    browser,
    await resolveFixtures(fixtures),
    fixtures,
  );
  writeFileSync(OUTPUT, `${JSON.stringify({ fixtures: measured }, null, 1)}\n`);
  process.stdout.write(
    `Measured ${String(measured.length)} layouts in Chromium\n`,
  );
} finally {
  await browser.close();
}
