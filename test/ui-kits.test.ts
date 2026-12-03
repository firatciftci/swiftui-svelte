import { readFileSync } from "node:fs";
import path from "node:path";
import process from "node:process";
import { describe, expect, it } from "vitest";
import type { ClassTable, State } from "../src/tailwind/runtime.ts";
import { buildClassTable } from "../src/tailwind/build.ts";
import { resolveClasses } from "../src/tailwind/runtime.ts";

function withoutLayout(
  attrs: Record<string, unknown>,
): Record<string, unknown> {
  return Object.fromEntries(
    Object.entries(attrs).filter(([key]) => key !== "boxstyle"),
  );
}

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
const dark: State = { ...light, dark: true };

async function kit(
  folder: string,
  file: string,
): Promise<{
  warned: Array<string | undefined>;
  table: ClassTable;
  resolve: (
    index: number,
    state: State,
  ) => ReturnType<typeof resolveClasses>["attrs"];
}> {
  const dir = path.join(import.meta.dirname, folder);
  const { table, warnings } = await buildClassTable({
    root: process.cwd(),
    css: path.join(dir, "app.css"),
    sources: [dir],
    fonts: {},
  });
  const elements = Array.from(
    readFileSync(path.join(dir, file), "utf8").matchAll(
      /<(\w+)\s+class="([^"]+)"/g,
    ),
    ([, tag = "", classes = ""]) => ({ tag, classes }),
  );
  return {
    table,
    warned: [
      ...new Set(warnings.map((warning) => /"([^"]+)"/.exec(warning)?.[1])),
    ],
    resolve: (index, state) => {
      const element = elements[index];
      if (element == null) throw new Error(`No element ${String(index)}`);
      return withoutLayout(
        resolveClasses(table, element.tag, element.classes, state).attrs,
      );
    },
  };
}

describe("daisyUI components", async () => {
  const { warned, table, resolve } = await kit("daisyui", "DaisyUI.svelte");

  it("loads the plugin and warns only about the component classes", () => {
    expect(warned).toEqual([
      "btn",
      "card",
      "input",
      "btn-outline",
      "card-body",
    ]);
  });

  it("applies the variables that a modifier class sets to the class that reads them", () => {
    expect(resolve(1, light)).toMatchObject({
      height: 40,
      background: "#422ad5",
      color: "#e0e7ff",
    });
    expect(resolve(1, dark)).toMatchObject({
      background: "#605dff",
      color: "#edf1fe",
    });
    expect(resolveClasses(table, "button", "btn-primary", light).attrs).toEqual(
      {},
    );
  });

  it("cascades the variables of several modifier classes", () => {
    expect(resolve(6, light)).toMatchObject({
      height: 32,
      size: 12,
      padding: { leading: 12, trailing: 12 },
      background: "#00000000",
      color: "#f43098",
      border: { color: "#f43098" },
    });
    expect(resolve(7, light)).toMatchObject({ border: { color: "#422ad5" } });
  });

  it("styles a button from the light and dark themes", () => {
    expect(resolve(0, light)).toMatchObject({
      height: 40,
      padding: { leading: 16, trailing: 16 },
      background: "#f8f8f8",
      color: "#18181b",
    });
    expect(resolve(0, dark)).toMatchObject({
      background: "#191e24",
      color: "#ecf9ff",
    });
  });

  it("mixes the shadow color with a calc() weight", () => {
    expect(resolve(0, light)).toMatchObject({
      boxshadow: [
        { inset: true },
        { color: "#f8f8f84d" },
        { color: "#f8f8f84d" },
      ],
    });
  });

  it("styles a card and its body", () => {
    expect(resolve(2, light)).toMatchObject({
      radius: 8,
      width: 384,
      background: "#ffffff",
    });
    expect(resolve(2, dark)).toMatchObject({ background: "#1d232a" });
    expect(resolve(3, light)).toMatchObject({
      spacing: 8,
      padding: { top: 24, leading: 24, bottom: 24, trailing: 24 },
    });
    expect(resolve(4, light)).toEqual({ size: 18, weight: "semibold" });
  });

  it("styles an input", () => {
    expect(resolve(5, light)).toMatchObject({
      height: 40,
      background: "#ffffff",
    });
    expect(resolve(5, dark)).toMatchObject({ background: "#1d232a" });
  });
});

describe("components from Skeleton", async () => {
  const { warned, resolve } = await kit("skeleton", "Skeleton.svelte");

  it("reads the theme from its data-theme rule and warns only about the component classes", () => {
    expect(warned).toEqual(["btn", "card", "input"]);
  });

  it("picks the light or dark color of light-dark()", () => {
    expect(resolve(0, light)).toMatchObject({
      radius: 8,
      background: "#121212",
      color: "#fcfcfc",
    });
    expect(resolve(0, dark)).toMatchObject({
      background: "#fcfcfc",
      color: "#121212",
    });
    expect(resolve(2, light)).toMatchObject({ background: "#e1e1e1" });
    expect(resolve(2, dark)).toMatchObject({ background: "#222222" });
  });

  it("styles a primary button the same in both schemes", () => {
    expect(resolve(1, light)).toMatchObject({
      background: "#0770ef",
      color: "#d4e6ff",
    });
    expect(resolve(1, dark)).toMatchObject({ background: "#0770ef" });
  });

  it("styles a heading and an input", () => {
    expect(resolve(3, light)).toMatchObject({
      weight: "bold",
      size: 24,
      linebox: 32,
    });
    expect(resolve(4, light)).toMatchObject({
      background: "#fcfcfc",
      radius: 8,
      width: "infinity",
    });
    expect(resolve(4, dark)).toMatchObject({ background: "#121212" });
  });
});
