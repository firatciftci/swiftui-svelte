import { readdirSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import {
  elementNames,
  markupElements,
  modifiers,
} from "@sveltenative/core/known";
import { mapped, passedThrough } from "../src/dom/modifiers.ts";
import { elements as components } from "../src/dom/preprocess.ts";
import unsupported from "../src/dom/unsupported.json" with { type: "json" };
import { checkPlatformElements } from "../src/platform.ts";

const helpers = new Set([
  "Glyph",
  "InitialEditing",
  "Passthrough",
  "Placeholder",
  "SnRow",
]);

const nativeHTML = new Set([
  "article",
  "aside",
  "button",
  "details",
  "dialog",
  "div",
  "fieldset",
  "footer",
  "form",
  "header",
  "iframe",
  "input",
  "label",
  "legend",
  "main",
  "meter",
  "nav",
  "optgroup",
  "option",
  "output",
  "progress",
  "section",
  "select",
  "summary",
  "textarea",
  ...Object.keys(markupElements),
]);

const schema = new Set([...elementNames, ...Object.keys(markupElements)]);

const files = new Set(
  readdirSync(path.join(import.meta.dirname, "../src/dom/elements"))
    .filter((file) => file.endsWith(".svelte"))
    .map((file) => file.slice(0, -".svelte".length))
    .filter((name) => !helpers.has(name)),
);

const reasons: Readonly<Record<string, string>> = unsupported.elements;
const modifierReasons: Readonly<Record<string, string>> = unsupported.modifiers;

function isRejected(markup: string): boolean {
  try {
    checkPlatformElements(markup, "Parity.svelte", "web");
    return false;
  } catch {
    return true;
  }
}

function isSupported(name: string): boolean {
  return (
    nativeHTML.has(name) ||
    Object.hasOwn(components, name) ||
    isRejected(`<${name} />`)
  );
}

describe("dom parity", () => {
  it("supports every element or says why not", () => {
    expect(
      [...schema].filter((name) => !isSupported(name) && reasons[name] == null),
    ).toEqual([]);
  });

  it("lists only elements that are still unsupported", () => {
    expect(
      Object.keys(reasons).filter(
        (name) => !schema.has(name) || isSupported(name),
      ),
    ).toEqual([]);
  });

  it("gives every unsupported element a reason", () => {
    expect(
      Object.entries(reasons)
        .filter(([, reason]) => reason.trim() === "")
        .map(([name]) => name),
    ).toEqual([]);
  });

  it("names only schema elements as native HTML", () => {
    expect([...nativeHTML].filter((name) => !schema.has(name))).toEqual([]);
  });

  it("maps only schema elements to components", () => {
    expect(Object.keys(components).filter((name) => !schema.has(name))).toEqual(
      [],
    );
  });

  it("has a component file for every mapped element and no other", () => {
    expect(files).toEqual(new Set(Object.values(components)));
  });
});

function isModifierSupported(name: string): boolean {
  return (
    mapped.has(name) ||
    passedThrough.has(name) ||
    isRejected(`<div ${name}></div>`)
  );
}

describe("dom modifier parity", () => {
  it("maps every modifier or says why not", () => {
    expect(
      [...modifiers].filter(
        (name) => !isModifierSupported(name) && modifierReasons[name] == null,
      ),
    ).toEqual([]);
  });

  it("lists only modifiers that are still unsupported", () => {
    expect(
      Object.keys(modifierReasons).filter(
        (name) => !modifiers.has(name) || isModifierSupported(name),
      ),
    ).toEqual([]);
  });

  it("gives every unsupported modifier a reason", () => {
    expect(
      Object.entries(modifierReasons)
        .filter(([, reason]) => reason.trim() === "")
        .map(([name]) => name),
    ).toEqual([]);
  });

  it("maps or passes through only schema modifiers, never both", () => {
    expect(
      [...mapped, ...passedThrough].filter((name) => !modifiers.has(name)),
    ).toEqual([]);
    expect([...mapped].filter((name) => passedThrough.has(name))).toEqual([]);
  });
});
