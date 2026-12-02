import ts from "typescript";
import { describe, expect, it } from "vitest";
import { load } from "../scripts/elements.ts";

const stage2 = [
  "input",
  "select",
  "option",
  "optgroup",
  "details",
  "summary",
  "form",
  "fieldset",
  "legend",
  "label",
  "output",
  "time",
  "iframe",
  "img",
  "a",
  "p",
  "h1",
  "h2",
  "h3",
  "h4",
  "h5",
  "h6",
  "span",
] as const;
type Stage2 = (typeof stage2)[number];

const html: Readonly<Record<Stage2, ReadonlyArray<string>>> = {
  input: [
    "type",
    "name",
    "value",
    "required",
    "placeholder",
    "readonly",
    "autocomplete",
    "autocapitalize",
    "inputmode",
    "enterkeyhint",
    "minlength",
    "maxlength",
    "pattern",
    "min",
    "max",
    "step",
    "checked",
    "oninput",
    "onchange",
    "oninvalid",
  ],
  select: [
    "name",
    "value",
    "multiple",
    "required",
    "oninput",
    "onchange",
    "oninvalid",
  ],
  option: ["value", "label", "selected", "disabled"],
  optgroup: ["label", "disabled"],
  details: ["open", "ontoggle"],
  summary: [],
  form: ["novalidate", "onsubmit", "onreset"],
  fieldset: ["disabled", "name"],
  legend: [],
  label: ["for"],
  output: ["for", "name"],
  time: ["datetime"],
  iframe: ["src", "srcdoc", "loading", "title", "onload", "onerror"],
  img: ["src", "alt", "loading", "width", "height", "onload", "onerror"],
  a: ["href", "onclick"],
  p: [],
  h1: [],
  h2: [],
  h3: [],
  h4: [],
  h5: [],
  h6: [],
  span: [],
};

const markupText = [
  "underline",
  "strikethrough",
  "tracking",
  "baselineoffset",
  "underlinestyle",
  "underlinecolor",
  "monospaceddigit",
];
const textBlock = [
  ...markupText,
  "lines",
  "balanced",
  "alignment",
  "markdown",
  "whitespace",
  "linespacing",
  "truncation",
  "minscale",
  "selectable",
  "textreveal",
];
const svgPresentation = [
  "fill",
  "fill-opacity",
  "fill-rule",
  "stroke",
  "stroke-opacity",
  "stroke-width",
  "stroke-linecap",
  "stroke-linejoin",
  "stroke-dasharray",
  "stroke-dashoffset",
  "font-size",
  "font-weight",
  "font-family",
  "text-anchor",
  "dominant-baseline",
  "transform",
  "display",
  "visibility",
];

const extensions: Readonly<Record<Stage2, ReadonlyArray<string>>> = {
  input: [
    "debounce",
    "switch",
    "variant",
    "autocorrect",
    "selection",
    "onselectionchange",
    "format",
  ],
  select: ["variant"],
  option: ["symbol"],
  optgroup: [],
  details: [],
  summary: [],
  form: [],
  fieldset: [],
  legend: [],
  label: [],
  output: [],
  time: ["date", "time", "monospaceddigit"],
  iframe: ["contentbackground"],
  img: [
    "asset",
    "fit",
    "cache",
    "downsample",
    "renderingmode",
    "interpolation",
  ],
  a: [...markupText, ...svgPresentation],
  p: textBlock,
  h1: textBlock,
  h2: textBlock,
  h3: textBlock,
  h4: textBlock,
  h5: textBlock,
  h6: textBlock,
  span: markupText,
};

const { checker, elements, markup, modifiers, file } = load();

function attributeNames(type: ts.Type): Set<string> {
  const names = new Set<string>();
  const members = type.isUnion() ? type.types : [type];
  for (const member of members)
    for (const property of checker.getPropertiesOfType(member)) {
      const name = property.getName();
      if (!name.startsWith("bind:")) names.add(name);
    }
  return names;
}

const shared = attributeNames(checker.getTypeAtLocation(modifiers));
const schema = new Map<string, Set<string>>();
for (const declaration of [elements, markup])
  for (const member of declaration.members) {
    if (!ts.isPropertySignature(member) || member.type == null) continue;
    const names = attributeNames(checker.getTypeFromTypeNode(member.type));
    const own = new Set<string>();
    for (const name of names) if (!shared.has(name)) own.add(name);
    schema.set(member.name.getText(file).replaceAll('"', ""), own);
  }

function ownAttributes(element: Stage2): ReadonlySet<string> {
  return schema.get(element) ?? new Set<string>();
}

describe("the stage 2 HTML controls and the HTML spec", () => {
  it("finds every stage 2 element in the schema", () => {
    expect(stage2.filter((element) => !schema.has(element))).toEqual([]);
  });

  it("matches each element-specific attribute and event to HTML or an extension", () => {
    const unmatched = stage2.flatMap((element) =>
      [...ownAttributes(element)]
        .filter(
          (name) =>
            !html[element].includes(name) &&
            !extensions[element].includes(name),
        )
        .map((name) => `${element} ${name}`),
    );
    expect(unmatched).toEqual([]);
  });

  it("lists only extensions that the schema still uses", () => {
    const unused = stage2.flatMap((element) =>
      extensions[element]
        .filter((name) => !ownAttributes(element).has(name))
        .map((name) => `${element} ${name}`),
    );
    expect(unused).toEqual([]);
  });
});
