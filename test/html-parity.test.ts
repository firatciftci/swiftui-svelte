import ts from "typescript";
import { describe, expect, it } from "vitest";
import { load } from "../scripts/elements.ts";

const { checker, elements, markup, modifiers, file } = load();

function members(type: ts.Type): ReadonlyArray<ts.Type> {
  return type.isUnion() ? type.types : [type];
}

function attributeNames(type: ts.Type): Set<string> {
  const names = new Set<string>();
  for (const member of members(type))
    for (const property of checker.getPropertiesOfType(member)) {
      const name = property.getName();
      if (!name.startsWith("bind:")) names.add(name);
    }
  return names;
}

function htmlElements(): ts.Type {
  for (const statement of file.statements) {
    if (!ts.isImportDeclaration(statement)) continue;
    const bindings = statement.importClause?.namedBindings;
    if (bindings == null || !ts.isNamedImports(bindings)) continue;
    for (const specifier of bindings.elements) {
      if (specifier.name.text !== "SvelteHTMLElements") continue;
      const symbol = checker.getSymbolAtLocation(specifier.name);
      if (symbol != null)
        return checker.getDeclaredTypeOfSymbol(
          checker.getAliasedSymbol(symbol),
        );
    }
  }
  throw new Error("src/elements.ts doesn't import SvelteHTMLElements.");
}

const html = htmlElements();
const shared = attributeNames(checker.getTypeAtLocation(modifiers));
const schema = new Map<string, { type: ts.Type; own: Set<string> }>();
for (const declaration of [elements, markup])
  for (const member of declaration.members) {
    if (!ts.isPropertySignature(member) || member.type == null) continue;
    const type = checker.getTypeFromTypeNode(member.type);
    const own = new Set<string>();
    for (const name of attributeNames(type))
      if (!shared.has(name)) own.add(name);
    schema.set(member.name.getText(file).replaceAll('"', ""), { type, own });
  }

function htmlType(element: string): ts.Type | undefined {
  const property = html
    .getProperties()
    .find(
      (symbol) =>
        symbol.getName() === element &&
        symbol.declarations?.some((declaration) =>
          declaration.getSourceFile().fileName.includes("node_modules/svelte/"),
        ) === true,
    );
  return property == null
    ? undefined
    : checker.getNonNullableType(checker.getTypeOfSymbol(property));
}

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
const textEntry = ["debounce", "selection", "placeholdercolor", "donelabel"];
const inline = [
  "b",
  "code",
  "del",
  "em",
  "i",
  "ins",
  "kbd",
  "mark",
  "s",
  "small",
  "span",
  "strong",
  "sub",
  "sup",
  "u",
];
const blocks = [
  "p",
  "h1",
  "h2",
  "h3",
  "h4",
  "h5",
  "h6",
  "blockquote",
  "pre",
  "li",
  "td",
  "th",
];

const extensions: Readonly<Record<string, ReadonlyArray<string>>> = {
  input: [...textEntry, "variant", "format", "switch"],
  textarea: [...textEntry, "scrollcontentbackground"],
  select: ["variant"],
  dialog: [
    "presentation",
    "confirmdismiss",
    "detents",
    "dragindicator",
    "backgroundinteraction",
    "cornerradius",
    "contentinteraction",
    "presentationbackground",
    "sizing",
    "navigationtransition",
    "arrowedge",
    "adaptation",
  ],
  ...Object.fromEntries(
    [
      "div",
      "section",
      "header",
      "footer",
      "nav",
      "main",
      "article",
      "aside",
    ].map((element) => [
      element,
      [
        "container",
        "anchor",
        "bounce",
        "indicators",
        "lazy",
        "onrefresh",
        "onscrollidchange",
        "onscrollend",
        "onsnscrollphase",
        "scrolldisabled",
        "scrollid",
        "snap",
      ],
    ]),
  ),
  option: ["icon"],
  button: ["variant", "bordershape", "repeat", "shortcut"],
  meter: ["current", "minlabel", "maxlabel", "variant"],
  time: ["date", "time", "monospaceddigit"],
  iframe: ["contentbackground"],
  img: ["fit", "cache", "downsample", "renderingmode", "interpolation"],
  a: [...markupText, ...svgPresentation, "data-sveltekit-replacestate"],
  ...Object.fromEntries(inline.map((element) => [element, markupText])),
  ...Object.fromEntries(blocks.map((element) => [element, textBlock])),
};

const widened = new Set(["time datetime"]);

const htmlNamed: Array<string> = [];
for (const element of schema.keys())
  if (htmlType(element) != null) htmlNamed.push(element);

function widerAttributes(element: string): Array<string> {
  const target = htmlType(element);
  const entry = schema.get(element);
  if (target == null || entry == null) return [];
  const wider: Array<string> = [];
  for (const name of entry.own) {
    const expected = target.getProperty(name);
    if (
      expected == null ||
      name.startsWith("on") ||
      widened.has(`${element} ${name}`)
    )
      continue;
    const allowed = checker.getNonNullableType(
      checker.getTypeOfSymbol(expected),
    );
    for (const variant of members(entry.type)) {
      const property = variant.getProperty(name);
      if (property == null) continue;
      const ours = checker.getNonNullableType(
        checker.getTypeOfSymbol(property),
      );
      if (!checker.isTypeAssignableTo(ours, allowed))
        wider.push(`${element} ${name}: ${checker.typeToString(ours)}`);
    }
  }
  return wider;
}

describe("the HTML elements in the schema and svelte/elements", () => {
  it("matches each element-specific attribute and event to HTML or an extension", () => {
    const unmatched: Array<string> = [];
    for (const element of htmlNamed) {
      const accepted = attributeNames(htmlType(element) ?? html);
      const own = schema.get(element)?.own ?? new Set<string>();
      for (const name of own)
        if (!accepted.has(name) && extensions[element]?.includes(name) !== true)
          unmatched.push(`${element} ${name}`);
    }
    expect(unmatched).toEqual([]);
  });

  it("accepts only values that HTML accepts for an HTML attribute", () => {
    expect(
      new Set(htmlNamed.flatMap((element) => widerAttributes(element))),
    ).toEqual(new Set());
  });

  it("lists only extensions that the schema still uses", () => {
    const unused: Array<string> = [];
    for (const [element, names] of Object.entries(extensions))
      for (const name of names)
        if (schema.get(element)?.own.has(name) !== true)
          unused.push(`${element} ${name}`);
    expect(unused).toEqual([]);
  });
});
