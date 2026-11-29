import ts from "typescript";
import { describe, expect, it } from "vitest";
import {
  bindings,
  elements,
  elementValues,
  modifiers,
} from "swiftui-svelte/known";
import { load } from "../scripts/elements.ts";

const pending = new Set([
  "camelCase clipshape: topleading",
  "camelCase clipshape: toptrailing",
  "camelCase clipshape: bottomleading",
  "camelCase clipshape: bottomtrailing",
  "one name: kerning, not tracking",
  "one name: contentmode, not fit",
  "one name: viewbox, not viewBox",
  "one name: labelview image, not name",
  "pair: sheet presented",
  "pair: fullscreencover presented",
  "pair: popover presented",
  "pair: inspector presented",
  "pair: alert presented",
  "pair: confirmationdialog presented",
  "pair: searchable selectedscope",
  "pair: tabview selection",
  "pair: disclosuregroup expanded",
  "direction: vstack axis",
  "direction: hstack axis",
  "direction: lazyvstack axis",
  "direction: lazyhstack axis",
]);

const lowercase = /^(?:bind:)?[a-z][a-z\d]*$/;
const camelCase = /^[a-z][a-z\d]*(?:[A-Z][a-z\d]*)*$/;
const svgNames = new Set(["viewBox"]);
const formControls = new Set(["value", "checked", "focused"]);
const stacks = new Set(["vstack", "hstack", "lazyvstack", "lazyhstack"]);
const directions = new Set(["horizontal", "vertical"]);
const superseded: ReadonlyArray<{
  name: string;
  element?: string;
  instead: string;
}> = [
  { name: "kerning", instead: "tracking" },
  { name: "contentmode", instead: "fit" },
  { name: "viewbox", instead: "viewBox" },
  { name: "image", element: "labelview", instead: "name" },
];
const stateStyles = new Set(["pressed", "hovered"]);

const { checker, file, elements: schema, modifiers: shared } = load();

function isLibrary(type: ts.Type): boolean {
  return (
    type
      .getSymbol()
      ?.declarations?.some((declaration) =>
        declaration.getSourceFile().fileName.includes("/typescript/lib/"),
      ) === true
  );
}

function collectKeys(
  type: ts.Type,
  where: string,
  found: Map<string, string>,
  seen: Set<ts.Type>,
): void {
  if (seen.has(type) || isLibrary(type)) return;
  seen.add(type);
  const visit = (inner: ts.Type): void => {
    collectKeys(checker.getNonNullableType(inner), where, found, seen);
  };
  if (type.isUnionOrIntersection()) {
    for (const part of type.types) visit(part);
    return;
  }
  const signatures = type.getCallSignatures();
  for (const signature of signatures)
    for (const parameter of signature.getParameters())
      visit(checker.getTypeOfSymbol(parameter));
  if (signatures.length > 0 || (type.flags & ts.TypeFlags.Object) === 0) return;
  if (checker.isArrayType(type) || checker.isTupleType(type)) {
    for (const item of checker.getTypeArguments(type as ts.TypeReference))
      visit(item);
    return;
  }
  for (const property of checker.getPropertiesOfType(type)) {
    if (!found.has(property.getName())) found.set(property.getName(), where);
    visit(checker.getTypeOfSymbol(property));
  }
}

function attributeTypes(): Array<{
  element: string;
  name: string;
  type: ts.Type;
}> {
  const found: Array<{ element: string; name: string; type: ts.Type }> = [];
  const add = (element: string, type: ts.Type): void => {
    const members = type.isUnion() ? type.types : [type];
    for (const member of members)
      for (const property of checker.getPropertiesOfType(member))
        found.push({
          element,
          name: property.getName(),
          type: checker.getNonNullableType(checker.getTypeOfSymbol(property)),
        });
  };
  add("*", checker.getTypeAtLocation(shared));
  for (const member of schema.members) {
    if (!ts.isPropertySignature(member) || member.type == null) continue;
    add(
      member.name.getText(file).replaceAll('"', ""),
      checker.getTypeFromTypeNode(member.type),
    );
  }
  return found;
}

const attributes = attributeTypes();

const keys = new Map<string, string>();
const seen = new Set<ts.Type>();
for (const { element, name, type } of attributes)
  if (!stateStyles.has(name))
    collectKeys(type, element === "*" ? name : element, keys, seen);

const vocabulary = new Set<string>();
for (const key of keys.keys())
  for (const word of key.split(/(?=[A-Z])/))
    if (word.length > 1) vocabulary.add(word.toLowerCase());

function isCompound(key: string): boolean {
  const isSplit = (rest: string, count: number): boolean =>
    rest === ""
      ? count > 1
      : [...vocabulary].some(
          (word) =>
            word !== key &&
            rest.startsWith(word) &&
            isSplit(rest.slice(word.length), count + 1),
        );
  return /^[a-z\d]+$/.test(key) && isSplit(key, 0);
}

function names(element: string): ReadonlyArray<string> {
  return element === "*" ? [...modifiers] : (elements[element] ?? []);
}

function unexpected(violations: Array<string>): Array<string> {
  return violations.filter((violation) => !pending.has(violation));
}

const checks = {
  lowercase: (): Array<string> =>
    attributes
      .filter(
        ({ name }) =>
          !lowercase.test(name) &&
          !svgNames.has(name) &&
          !svgNames.has(name.replace(/^bind:/, "")),
      )
      .map(({ element, name }) => `lowercase: ${element} ${name}`),
  camelCase: (): Array<string> =>
    [...keys]
      .filter(([key]) => !camelCase.test(key) || isCompound(key))
      .map(([key, element]) => `camelCase ${element}: ${key}`),
  oneName: (): Array<string> => {
    const found: Array<string> = [];
    for (const { name, element, instead } of superseded) {
      const where =
        element == null
          ? Object.keys(elements).filter((tag) => names(tag).includes(name))
          : [element];
      const isUsed =
        modifiers.has(name) ||
        where.some((tag) => names(tag).includes(name)) ||
        (element == null && keys.has(name));
      if (isUsed)
        found.push(
          `one name: ${element == null ? name : `${element} ${name}`}, not ${instead}`,
        );
    }
    return found;
  },
  pair: (): Array<string> => {
    const found: Array<string> = [];
    for (const [element, table] of Object.entries(bindings))
      for (const [attribute, events] of Object.entries(table))
        if (
          !formControls.has(attribute) &&
          !Object.hasOwn(events, `${attribute}change`)
        )
          found.push(`pair: ${element} ${attribute}`);
    return found;
  },
  direction: (): Array<string> => {
    const found: Array<string> = [];
    for (const [element, table] of Object.entries(elementValues)) {
      const { axis, axes } = table;
      if (axis != null && stacks.has(element))
        found.push(`direction: ${element} axis`);
      if (axis?.some((value) => !directions.has(value)) === true)
        found.push(`axis: ${element} takes one direction`);
      if (
        axes != null &&
        JSON.stringify(axes.toSorted((a, b) => a.localeCompare(b))) !==
          JSON.stringify(["both", "horizontal", "vertical"])
      )
        found.push(`axes: ${element} takes horizontal, vertical, or both`);
    }
    if (modifiers.has("axis") || modifiers.has("axes"))
      found.push("axis: shared by every element");
    return found;
  },
};

describe("the naming spec", () => {
  it("spells attribute names in lowercase, apart from SVG's own names", () => {
    expect(unexpected(checks.lowercase())).toEqual([]);
  });

  it("spells multiword object keys in camelCase", () => {
    expect(unexpected(checks.camelCase())).toEqual([]);
  });

  it("gives each concept one name", () => {
    expect(unexpected(checks.oneName())).toEqual([]);
  });

  it("pairs each bindable state attribute x with onxchange", () => {
    expect(unexpected(checks.pair())).toEqual([]);
  });

  it("uses axis for one direction, axes for a set, and direction for a stack's layout", () => {
    expect(unexpected(checks.direction())).toEqual([]);
  });

  it("lists only renames that are still pending", () => {
    const found = new Set(Object.values(checks).flatMap((check) => check()));
    expect([...pending].filter((entry) => !found.has(entry))).toEqual([]);
  });
});
