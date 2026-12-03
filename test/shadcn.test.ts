import { readFileSync } from "node:fs";
import path from "node:path";
import process from "node:process";
import { describe, expect, it } from "vitest";
import type { State } from "../src/tailwind/runtime.ts";
import { buildClassTable } from "../src/tailwind/build.ts";
import { resolveClasses } from "../src/tailwind/runtime.ts";

function withoutLayout(
  attrs: Record<string, unknown>,
): Record<string, unknown> {
  return Object.fromEntries(
    Object.entries(attrs).filter(([key]) => key !== "boxstyle"),
  );
}

const dir = path.join(import.meta.dirname, "shadcn");
const light: State = {
  dark: false,
  width: 390,
  height: 844,
  reduceMotion: false,
  rtl: false,
  disabled: false,
  platform: "ios",
  idiom: "phone",
  increaseContrast: false,
  insets: { top: 0, right: 0, bottom: 0, left: 0 },
  pixelRatio: 3,
  fontScale: 1,
  containers: {},
};

const curve = { type: "timingCurve", curve: [0.4, 0, 0.2, 1] };

const hairline = { top: 1, leading: 1, bottom: 1, trailing: 1 };

describe("shadcn/ui components", async () => {
  const { table, warnings } = await buildClassTable({
    root: process.cwd(),
    css: path.join(dir, "app.css"),
    sources: [dir],
    fonts: {},
  });
  const elements = Array.from(
    readFileSync(path.join(dir, "Shadcn.svelte"), "utf8").matchAll(
      /<(\w+)\s+class="([^"]+)"/g,
    ),
    ([, tag = "", classes = ""]) => ({ tag, classes }),
  );
  const resolve = (
    index: number,
    state: State,
  ): ReturnType<typeof resolveClasses>["attrs"] => {
    const element = elements[index];
    if (element == null) throw new Error(`No element ${String(index)}`);
    return withoutLayout(
      resolveClasses(table, element.tag, element.classes, state).attrs,
    );
  };

  it("drops the classes that style other elements, pseudo-elements, and ARIA states", () => {
    expect([
      ...new Set(warnings.map((warning) => /"([^"]+)"/.exec(warning)?.[1])),
    ]).toEqual([
      "aria-invalid:border-destructive",
      "aria-invalid:ring-destructive/20",
      "dark:aria-invalid:ring-destructive/40",
      "[&_svg]:pointer-events-none",
      "[&_svg]:shrink-0",
      "[&_svg:not([class*='size-'])]:size-4",
      "has-[>svg]:px-3",
      "selection:bg-primary",
      "selection:text-primary-foreground",
      "file:inline-flex",
      "file:h-7",
      "file:border-0",
      "file:bg-transparent",
      "file:text-sm",
      "file:font-medium",
      "file:text-foreground",
      "placeholder:text-muted-foreground",
    ]);
  });

  it("sizes, colors, and animates the default Button in both color schemes", () => {
    const shared = {
      height: 36,
      boxsizing: "border-box",
      radius: 8,
      shrink: false,
      padding: { leading: 16, trailing: 16, top: 8, bottom: 8 },
      size: 14,
      linebox: 20,
      weight: "medium",
    };
    expect(resolve(0, light)).toEqual({
      ...shared,
      background: "#000000",
      color: "#fafafa",
      hovered: {
        background: "#000000e6",
        animation: { ...curve, duration: 150 },
      },
    });
    expect(resolve(0, { ...light, dark: true })).toEqual({
      ...shared,
      background: "#e5e5e5",
      color: "#171717",
      hovered: {
        background: "#e5e5e5e6",
        animation: { ...curve, duration: 150 },
      },
    });
  });

  it("draws the outline Button's border and hover colors from the theme", () => {
    expect(resolve(1, light)).toMatchObject({
      background: "#ffffff",
      hovered: { background: "#f5f5f5", color: "#171717" },
      border: { width: hairline, color: "#e5e5e5" },
    });
    expect(resolve(1, { ...light, dark: true })).toMatchObject({
      background: "#ffffff0b",
      hovered: { background: "#ffffff13", color: "#fafafa" },
      border: { width: hairline, color: "#ffffff26" },
    });
  });

  it("lays out the Card, its title, and its description", () => {
    expect(resolve(2, light)).toEqual({
      spacing: 24,
      radius: 14,
      background: "#ffffff",
      padding: { top: 24, bottom: 24 },
      color: "#000000",
      border: { width: hairline, color: "#e5e5e5" },
      boxshadow: [
        { color: "#0000001a", y: 1, blur: 3 },
        { color: "#0000001a", y: 1, blur: 2, spread: -1 },
      ],
    });
    expect(resolve(2, { ...light, dark: true })).toMatchObject({
      background: "#171717",
      color: "#fafafa",
      border: { width: hairline, color: "#ffffff1a" },
    });
    expect(resolve(3, light)).toEqual({ linebox: 16, weight: "semibold" });
    expect(resolve(4, light)).toEqual({
      size: 14,
      linebox: 20,
      color: "#737373",
    });
    expect(resolve(4, { ...light, dark: true })).toMatchObject({
      color: "#a1a1a1",
    });
  });

  it("sizes the Input and switches its border and fill in Dark Mode", () => {
    expect(resolve(5, light)).toEqual({
      height: 36,
      boxsizing: "border-box",
      width: "infinity",
      minwidth: 0,
      radius: 8,
      background: "#00000000",
      padding: { leading: 12, trailing: 12, top: 4, bottom: 4 },
      size: 16,
      linebox: 24,
      border: { width: hairline, color: "#e5e5e5" },
      boxshadow: [{ color: "#0000000d", y: 1, blur: 2 }],
    });
    expect(resolve(5, { ...light, dark: true })).toMatchObject({
      background: "#ffffff0b",
      border: { width: hairline, color: "#ffffff26" },
    });
    expect(resolve(5, { ...light, width: 800 })).toMatchObject({
      size: 14,
      linebox: 20,
    });
  });
});
