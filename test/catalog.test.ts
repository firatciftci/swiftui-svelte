import type { Component } from "svelte";
import { flushSync } from "svelte";
import { afterEach, beforeAll, describe, expect, it, vi } from "vitest";
import { registerClasses } from "@sveltenative/swiftui/renderer";
import Catalog from "../example/src/Catalog.svelte";
import {
  libraries,
  modifierGroups,
  sections,
} from "../example/src/catalog/sections.ts";
import { buildClassTable } from "../src/tailwind/build.ts";
import { dispatch, find, mountComponent, reset, settle } from "./bridge.ts";

const examples = import.meta.glob<Component>(
  "../example/src/catalog/*/*.svelte",
  { eager: true, import: "default" },
);
const libraryExamples = import.meta.glob<Component>(
  "../example/src/catalog/libraries/*.svelte",
  { eager: true, import: "default" },
);
const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
const error = vi.spyOn(console, "error").mockImplementation(() => {});

afterEach(() => {
  warn.mockClear();
  error.mockClear();
  reset();
});

async function render(component: Component | undefined): Promise<void> {
  if (component == null) throw new Error("The example is missing.");
  const stop = mountComponent(component);
  flushSync();
  await settle();
  expect(warn).not.toHaveBeenCalled();
  expect(error).not.toHaveBeenCalled();
  stop();
}

describe("catalog", () => {
  beforeAll(async () => {
    const { table } = await buildClassTable({
      root: process.cwd(),
      css: "example/src/app.css",
      sources: ["example/src"],
      fonts: {},
    });
    registerClasses(table);
  });

  it.each(sections.flatMap((section) => section.elements))(
    "renders the %s example with known attributes only",
    async (name) => {
      const component =
        examples[
          `../example/src/catalog/elements/${name.replace(":", "-")}.svelte`
        ];
      if (component == null) throw new Error(`There's no ${name} example.`);
      const stop = mountComponent(component);
      flushSync();
      await settle();
      const tag = name.startsWith("input-") ? "input" : name;
      if (find(tag) == null) {
        dispatch(find("button"), "click");
        flushSync();
        await settle();
      }
      expect(find(tag)).toBeDefined();
      expect(warn).not.toHaveBeenCalled();
      expect(error).not.toHaveBeenCalled();
      stop();
    },
  );

  it.each(modifierGroups.map((group) => group.name))(
    "renders the %s modifiers example with known attributes only",
    async (name) => {
      await render(examples[`../example/src/catalog/modifiers/${name}.svelte`]);
    },
  );

  it.each(libraries)("renders the %s library example", async (name) => {
    await render(
      libraryExamples[`../example/src/catalog/libraries/${name}.svelte`],
    );
  });

  it("renders the catalog screen", async () => {
    await render(Catalog);
  });
});
