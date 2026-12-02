import { execFileSync } from "node:child_process";
import { mkdirSync, mkdtempSync, rmSync, statSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import process from "node:process";
import { chromium } from "playwright";

const url = process.argv[2] ?? "https://sveltenative.dev";
const output = path.resolve(".github/assets/hero.webp");
const cycle = 32_800;
const step = 64;
const width = 1600;
const quality = 50;
const crop = { left: 0.2, top: 0.19, right: 0.9, bottom: 1 };

const directory = mkdtempSync(path.join(tmpdir(), "sveltenative-hero-"));
const frames: Array<{ file: string; duration: number }> = [];
const browser = await chromium.launch({
  args: ["--use-angle=metal", "--enable-gpu"],
  ignoreDefaultArgs: [
    "--use-angle=swiftshader-webgl",
    "--enable-unsafe-swiftshader",
  ],
});
try {
  const page = await browser.newPage({
    viewport: { width: 1440, height: 900 },
    deviceScaleFactor: 2,
    colorScheme: "dark",
    reducedMotion: "no-preference",
  });
  await page.clock.install({ time: 0 });
  await page.goto(url, { waitUntil: "load" });
  await page.addStyleTag({
    content: `header, main > section:first-child > div:not([role="img"]):not([aria-hidden]), main > section:not(:first-child), footer { visibility: hidden !important; } html { scrollbar-width: none; }`,
  });
  const canvas = page.locator("canvas");
  await page.waitForFunction(
    (node) => getComputedStyle(node).opacity === "1",
    await canvas.elementHandle(),
    { polling: 100 },
  );
  await page.clock.pauseAt((await page.evaluate(() => Date.now())) + 1000);
  await page.clock.runFor(cycle);
  const box = await canvas.boundingBox();
  if (box == null) throw new Error("The scene's canvas isn't on the page.");
  const clip = {
    x: box.x + box.width * crop.left,
    y: box.y + box.height * crop.top,
    width: box.width * (crop.right - crop.left),
    height: box.height * (crop.bottom - crop.top),
  };
  for (let time = 0; time < cycle; time += step) {
    const file = path.join(
      directory,
      `${String(frames.length).padStart(5, "0")}.png`,
    );
    await page.screenshot({ path: file, clip });
    const duration = Math.min(step, cycle - time);
    frames.push({ file, duration });
    await page.clock.runFor(duration);
  }
} finally {
  await browser.close();
}

const scaled = path.join(directory, "scaled");
mkdirSync(scaled);
execFileSync("ffmpeg", [
  "-loglevel",
  "error",
  "-start_number",
  "0",
  "-i",
  path.join(directory, "%05d.png"),
  "-vf",
  `scale=${width}:-2:flags=lanczos`,
  "-start_number",
  "0",
  path.join(scaled, "%05d.png"),
]);
execFileSync("img2webp", [
  "-loop",
  "0",
  "-kmin",
  "8",
  "-kmax",
  "16",
  "-sharp_yuv",
  "-lossy",
  "-q",
  String(quality),
  "-m",
  "6",
  ...frames.flatMap(({ file, duration }) => [
    "-d",
    String(duration),
    path.join(scaled, path.basename(file)),
  ]),
  "-o",
  output,
]);
rmSync(directory, { recursive: true });
console.warn(
  `${path.relative(process.cwd(), output)}: ${frames.length} frames, ${(statSync(output).size / 1e6).toFixed(1)} MB`,
);
