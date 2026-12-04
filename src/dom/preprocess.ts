import type { AST, PreprocessorGroup } from "svelte/compiler";
import MagicString from "magic-string";
import path from "node:path";
import { parse } from "svelte/compiler";
import type { ImageTable } from "./image-table.ts";
import {
  elements as elementAttributes,
  elementNames,
  markupElements,
  modifiers as modifierNames,
} from "../known.ts";
import { checkPlatformElements } from "../platform.ts";
import { isSplitColumn } from "./columns.ts";
import { assetProblem, emptyImages } from "./image-table.ts";
import modifierHelpers, {
  buttonRoles,
  cssOf,
  isLowered,
  isSet,
  mapped,
  styled,
} from "./modifiers.ts";
import unsupported from "./unsupported.json" with { type: "json" };

type Node = AST.Fragment["nodes"][number];
type Element = AST.RegularElement;
type Attribute = AST.Attribute;
type Spread = AST.SpreadAttribute;

export const elements: Readonly<Record<string, string>> = {
  "sn-actions": "SnActions",
  "sn-context-menu": "SnContextMenu",
  "sn-control-group": "SnControlGroup",
  "sn-date-picker": "SnDatePicker",
  "sn-drag-image": "SnDragImage",
  "sn-edit-button": "SnEditButton",
  "sn-empty": "SnEmpty",
  "sn-icon": "SnIcon",
  "sn-inspector": "SnInspector",
  "sn-label": "SnLabel",
  "sn-link": "SnLink",
  "sn-list": "SnList",
  "sn-menu": "SnMenu",
  "sn-screen": "SnScreen",
  "sn-search": "SnSearch",
  "sn-section": "SnSection",
  "sn-section-actions": "SnSectionActions",
  "sn-share": "SnShare",
  "sn-split": "SnSplit",
  "sn-stack": "SnStack",
  "sn-swipe-actions": "SnSwipeActions",
  "sn-tab": "SnTab",
  "sn-table": "SnTable",
  "sn-table-column": "SnTableColumn",
  "sn-table-row": "SnTableRow",
  "sn-tabs": "SnTabs",
  "sn-timeline": "SnTimeline",
  "sn-toolbar": "SnToolbar",
  "sn-toolbar-spacer": "SnToolbarSpacer",
  dialog: "SnDialog",
  time: "SnTime",
  vstack: "SnVStack",
  hstack: "SnHStack",
};

const slots: ReadonlyMap<string, ReadonlyMap<string, string>> = new Map([
  ["sn-control-group", new Map([["label", "label"]])],
  ["sn-label", new Map([["sn-icon", "icon"]])],
  ["sn-menu", new Map([["label", "label"]])],
  [
    "sn-section",
    new Map([
      ["header", "header"],
      ["footer", "footer"],
      ["sn-section-actions", "actions"],
    ]),
  ],
  ["sn-table", new Map([["sn-table-column", "columns"]])],
]);

const platformElement = /^(?:ios|android):/;
const platformAttribute = /\s(?:ios|android):/;
const wrappers = new Set(["header", "footer", "label"]);
const row = "SvelteNative_SnRow";
const rowWrapper: readonly [string, string] = [`<${row}>`, `</${row}>`];
const wrappedChildren: ReadonlyMap<string, readonly [string, string]> = new Map(
  [
    ["sn-list", rowWrapper],
    ["sn-section", rowWrapper],
    ["sn-table-row", ['<td class="sn-cell">', "</td>"]],
  ],
);
const notRows = new Set([
  "sn-toolbar",
  "sn-search",
  "sn-swipe-actions",
  "sn-section-actions",
  "dialog",
]);

const editScopes = new Set(["sn-screen", "sn-tab"]);
const transparent = new Set(["SnVStack", "SnHStack", "Passthrough"]);
const initialEditing = "SvelteNative_InitialEditing";

const here = import.meta.dirname.split(path.sep).join("/");
const folder = `${here}/elements`;
const helper = "SvelteNative_modifiers";
const bindThis = "SvelteNative_bindThis";
const boundElement = "SvelteNative_element";
const controlHelper = "SvelteNative_controls";
const imagesHelper = "SvelteNative_images";
const behaviorHelper = "SvelteNative_behaviors";
const listened = [
  "scrollid",
  "scrolldisabled",
  "onsnscrollphase",
  "onscrollidchange",
  "onfocuschange",
];

const schema = new Set([...elementNames, ...Object.keys(markupElements)]);
const controlPattern =
  /<(?:form|fieldset|iframe)\b|\s(?:switch|format|variant|fit|role|aria-label|aria-labelledby|aria-selected)[\s=/>]|\stype="file"|overflow(?:-[xy])?-(?:auto|scroll)/;
const loweredAttribute = new RegExp(
  String.raw`\s(?:${[...mapped, ...listened].join("|")})[\s=/>]`,
);

export type WebComponent = {
  name: string;
  component: string;
  attributes: ReadonlyArray<string>;
  icons?: ReadonlyArray<string>;
  props?: Readonly<Record<string, unknown>>;
  config?: unknown;
};

function componentOf(edit: Edit, name: string): string | null {
  if (Object.hasOwn(elements, name)) return elements[name] ?? null;
  if (edit.components.has(name)) return name.replaceAll(/[^\w$]/g, "_");
  if (Object.hasOwn(unsupported.elements, name)) return "Placeholder";
  return name.startsWith("sn-") ? "Passthrough" : null;
}

function isElement(node: Node): node is Element {
  return node.type === "RegularElement";
}

function isBlank(node: Node): boolean {
  return (
    (node.type === "Text" && node.data.trim() === "") || node.type === "Comment"
  );
}

function fragmentsOf(node: Node): Array<AST.Fragment> {
  switch (node.type) {
    case "IfBlock": {
      return [node.consequent, node.alternate].filter((part) => part != null);
    }
    case "EachBlock": {
      return [node.body, node.fallback].filter((part) => part != null);
    }
    case "AwaitBlock": {
      return [node.pending, node.then, node.catch].filter(
        (part) => part != null,
      );
    }
    case "KeyBlock": {
      return [node.fragment];
    }
    default: {
      return [];
    }
  }
}

const labeledControls = new Set(["input", "select", "textarea", "output"]);

function isControlLabel(element: Element): boolean {
  return (
    element.name === "label" &&
    element.fragment.nodes.some(
      (child) => isElement(child) && labeledControls.has(child.name),
    )
  );
}

function slotOf(
  node: Node,
  accepted: ReadonlyMap<string, string>,
): string | null {
  if (isElement(node))
    return isControlLabel(node) ? null : (accepted.get(node.name) ?? null);
  if (node.type !== "IfBlock" && node.type !== "EachBlock") return null;
  const names = new Set<string | null>();
  for (const fragment of fragmentsOf(node)) {
    for (const child of fragment.nodes) {
      if (!isBlank(child)) names.add(slotOf(child, accepted));
    }
  }
  const [only] = names;
  return only != null && names.size === 1 ? only : null;
}

function tagsOf(extra: Iterable<string>): RegExp {
  return new RegExp(
    String.raw`<(?:sn-|ios:|android:|${[
      ...Object.keys(elements),
      ...Object.keys(unsupported.elements),
      ...extra,
    ]
      .filter((name) => !name.startsWith("sn-"))
      .join("|")})\b`,
  );
}

const skippedKeys = new Set(["metadata", "loc", "expression"]);

type PlatformMarkup = "error" | "placeholder";

type Edit = {
  content: string;
  s: MagicString;
  used: Map<string, string>;
  isLowering: boolean;
  each: ReadonlySet<string>;
  platformMarkup: PlatformMarkup;
  filename: string | undefined;
  images: () => ImageTable;
  components: ReadonlyMap<string, WebComponent>;
};

function rename(edit: Edit, element: Element, component: string): void {
  const local = `SvelteNative_${component}`;
  const added = edit.components.get(element.name);
  edit.used.set(local, added?.component ?? `${folder}/${component}.svelte`);
  const open = element.start + 1;
  edit.s.overwrite(open, open + element.name.length, local);
  const props: Array<[string, unknown]> = isStub(component)
    ? [["name", element.name]]
    : Object.entries(added?.props ?? {});
  for (const [name, value] of props)
    edit.s.appendRight(
      open + element.name.length,
      ` ${name}={${JSON.stringify(value)}}`,
    );
  if (edit.content.slice(element.start, element.end).endsWith("/>")) return;
  const close = edit.content.lastIndexOf(`</${element.name}`, element.end - 1);
  edit.s.overwrite(close + 2, close + 2 + element.name.length, local);
}

function isWrapper(element: Element): boolean {
  if (element.name !== "sn-icon") return wrappers.has(element.name);
  return element.attributes.every(
    (attribute) =>
      !(attribute.type === "Attribute" && attribute.name === "name"),
  );
}

function isRow(node: Node): boolean {
  switch (node.type) {
    case "RegularElement": {
      return !notRows.has(node.name) && !platformElement.test(node.name);
    }
    case "Component":
    case "SvelteComponent":
    case "SvelteElement":
    case "RenderTag":
    case "ExpressionTag":
    case "HtmlTag": {
      return true;
    }
    case "Text": {
      return node.data.trim() !== "";
    }
    default: {
      return false;
    }
  }
}

function slotContent(edit: Edit, node: Node): string {
  if (!isElement(node) || !isWrapper(node))
    return edit.s.slice(node.start, node.end);
  const head = node.fragment.nodes[0];
  const tail = node.fragment.nodes.at(-1);
  return head == null || tail == null ? "" : edit.s.slice(head.start, tail.end);
}

function hoist(
  edit: Edit,
  element: Element,
  accepted: ReadonlyMap<string, string>,
): Set<Node> {
  const moved = new Set<Node>();
  const first = element.fragment.nodes[0];
  if (first == null) return moved;
  const groups = new Map<string, Array<string>>();
  for (const child of element.fragment.nodes) {
    const slot = slotOf(child, accepted);
    if (slot == null) continue;
    groups.set(slot, [...(groups.get(slot) ?? []), slotContent(edit, child)]);
    edit.s.remove(child.start, child.end);
    moved.add(child);
  }
  for (const slot of groups.keys()) {
    const attribute = attributeNamed(element, slot);
    if (attribute != null) edit.s.remove(attribute.start, attribute.end);
  }
  const snippets = [...groups]
    .map(([slot, parts]) => `{#snippet ${slot}()}${parts.join("")}{/snippet}`)
    .join("");
  if (snippets !== "") edit.s.appendLeft(first.start, snippets);
  return moved;
}

function wrapChildren(
  edit: Edit,
  fragment: AST.Fragment,
  skip: Set<Node>,
  wrapper: readonly [string, string],
): void {
  const [open, close] = wrapper;
  for (const node of fragment.nodes) {
    if (skip.has(node)) continue;
    const parts = fragmentsOf(node);
    for (const part of parts) wrapChildren(edit, part, skip, wrapper);
    if (parts.length > 0 || !isRow(node)) continue;
    edit.s.appendRight(node.start, open);
    edit.s.appendLeft(node.end, close);
    if (wrapper === rowWrapper) edit.used.set(row, `${folder}/SnRow.svelte`);
  }
}

const columnElements = new Set(["sn-screen", "sn-stack"]);

function sum(left: string, right: string): string {
  if (/^\d+$/.test(left) && /^\d+$/.test(right))
    return String(Number(left) + Number(right));
  if (left === "0") return right;
  if (right === "0") return left;
  return `${left} + ${right}`;
}

function ifColumns(
  edit: Edit,
  node: AST.IfBlock,
  at: string,
  columns: Map<Element, string>,
): string | null {
  const shown = columnsOf(edit, node.consequent, at, columns);
  const hidden =
    node.alternate == null ? "0" : columnsOf(edit, node.alternate, at, columns);
  if (shown == null || hidden == null) return null;
  return shown === hidden
    ? shown
    : `(${sourceOf(edit, node.test)} ? ${shown} : ${hidden})`;
}

function columnsAt(
  edit: Edit,
  node: AST.Fragment["nodes"][number],
  at: string,
  columns: Map<Element, string>,
): string | null {
  switch (node.type) {
    case "Text":
    case "Comment":
    case "SnippetBlock": {
      return "0";
    }
    case "RegularElement": {
      if (
        platformElement.test(node.name) ||
        !isSplitColumn(node.name, staticAttributes(edit, node))
      )
        return "0";
      if (columnElements.has(node.name)) columns.set(node, at);
      return "1";
    }
    case "Component":
    case "SvelteComponent":
    case "SvelteElement":
    case "AwaitBlock": {
      return "1";
    }
    case "IfBlock": {
      return ifColumns(edit, node, at, columns);
    }
    case "KeyBlock": {
      return columnsOf(edit, node.fragment, at, columns);
    }
    case "EachBlock": {
      return fragmentsOf(node).every(
        (fragment) => columnsOf(edit, fragment, at, columns) === "0",
      )
        ? "0"
        : null;
    }
    default: {
      return null;
    }
  }
}

function columnsOf(
  edit: Edit,
  fragment: AST.Fragment,
  start: string,
  columns: Map<Element, string>,
): string | null {
  let count = "0";
  for (const node of fragment.nodes) {
    const added = columnsAt(edit, node, sum(start, count), columns);
    if (added == null) return null;
    count = sum(count, added);
  }
  return count;
}

const fixed = new Set<Node["type"]>(["Text", "Comment", "SnippetBlock"]);

function countColumns(edit: Edit, element: Element): void {
  const columns = new Map<Element, string>();
  const attached: Array<string> = [];
  let count: string | null = "0";
  for (const node of element.fragment.nodes) {
    const added = columnsAt(edit, node, count ?? "0", columns);
    if (
      added === "0" &&
      !fixed.has(node.type) &&
      !(isElement(node) && platformElement.test(node.name))
    ) {
      attached.push(edit.s.slice(node.start, node.end));
      edit.s.remove(node.start, node.end);
    }
    count = added == null || count == null ? null : sum(count, added);
  }
  const first = element.fragment.nodes[0];
  if (first != null && attached.length > 0)
    edit.s.appendLeft(
      first.start,
      `{#snippet attachments()}${attached.join("")}{/snippet}`,
    );
  if (count == null) return;
  edit.s.appendRight(
    element.start + 1 + element.name.length,
    ` columns={${count}}`,
  );
  for (const [column, index] of columns)
    edit.s.appendRight(
      column.start + 1 + column.name.length,
      ` column={${index}}`,
    );
}

function renameTestID(edit: Edit, element: Element): void {
  for (const attribute of element.attributes) {
    if (attribute.type === "Attribute" && attribute.name === "testid")
      edit.s.overwrite(attribute.start, attribute.start + 6, "data-testid");
  }
}

const dynamic = Symbol("dynamic");

type Value = { source: string; value: unknown };

function isNode(
  node: unknown,
): node is { type: string } & Readonly<Record<string, unknown>> {
  return (
    typeof node === "object" &&
    node != null &&
    "type" in node &&
    typeof node.type === "string"
  );
}

function evaluateTemplate(node: Readonly<Record<string, unknown>>): unknown {
  if (!Array.isArray(node.quasis) || !Array.isArray(node.expressions))
    return dynamic;
  const quasi: unknown = node.quasis[0];
  return node.expressions.length === 0 && isNode(quasi) && isNode(quasi.value)
    ? quasi.value.cooked
    : dynamic;
}

function evaluateUnary(node: Readonly<Record<string, unknown>>): unknown {
  const argument = evaluate(node.argument);
  if (typeof argument !== "number") return dynamic;
  if (node.operator === "-") return -argument;
  return node.operator === "+" ? argument : dynamic;
}

function evaluateArray(node: Readonly<Record<string, unknown>>): unknown {
  if (!Array.isArray(node.elements)) return dynamic;
  const items: Array<unknown> = [];
  for (const item of node.elements) {
    const value = evaluate(item);
    if (value === dynamic) return dynamic;
    items.push(value);
  }
  return items;
}

function propertyOf(property: unknown): [string, unknown] | null {
  if (
    !isNode(property) ||
    property.type !== "Property" ||
    property.computed === true ||
    property.kind !== "init" ||
    !isNode(property.key)
  )
    return null;
  const key = property.key.name ?? property.key.value;
  if (typeof key !== "string" && typeof key !== "number") return null;
  const value = evaluate(property.value);
  return value === dynamic ? null : [String(key), value];
}

function evaluateObject(node: Readonly<Record<string, unknown>>): unknown {
  if (!Array.isArray(node.properties)) return dynamic;
  const result: Record<string, unknown> = {};
  for (const property of node.properties) {
    const entry = propertyOf(property);
    if (entry == null) return dynamic;
    result[entry[0]] = entry[1];
  }
  return result;
}

function evaluate(node: unknown): unknown {
  if (!isNode(node)) return dynamic;
  switch (node.type) {
    case "Literal": {
      return node.regex == null && node.bigint == null ? node.value : dynamic;
    }
    case "Identifier": {
      return node.name === "undefined" ? undefined : dynamic;
    }
    case "TemplateLiteral": {
      return evaluateTemplate(node);
    }
    case "UnaryExpression": {
      return evaluateUnary(node);
    }
    case "ArrayExpression": {
      return evaluateArray(node);
    }
    case "ObjectExpression": {
      return evaluateObject(node);
    }
    default: {
      return dynamic;
    }
  }
}

function valueOf(edit: Edit, attribute: Attribute): Value {
  const { value } = attribute;
  if (value === true) return { source: "true", value: true };
  if (!Array.isArray(value)) {
    return {
      source: `(${sourceOf(edit, value.expression)})`,
      value: evaluate(value.expression),
    };
  }
  const parts = value.map((part) =>
    part.type === "Text"
      ? JSON.stringify(part.data)
      : `String(${sourceOf(edit, part.expression)})`,
  );
  const isStatic = value.every((part) => part.type === "Text");
  return {
    source: parts.length === 0 ? '""' : parts.join(" + "),
    value: isStatic ? value.map((part) => part.data).join("") : dynamic,
  };
}

function staticAttributes(
  edit: Edit,
  element: Element,
): Record<string, unknown> {
  const values: Record<string, unknown> = {};
  for (const attribute of element.attributes) {
    if (attribute.type !== "Attribute") continue;
    const { value } = valueOf(edit, attribute);
    if (value !== dynamic) values[attribute.name] = value;
  }
  return values;
}

function textOf(attribute: Attribute): string | null {
  const { value } = attribute;
  if (value === true || !Array.isArray(value)) return null;
  const parts: Array<string> = [];
  for (const part of value) {
    if (part.type !== "Text") return null;
    parts.push(part.data);
  }
  return parts.join("");
}

function quoted(text: string): string {
  return `"${text.replaceAll("&", "&amp;").replaceAll('"', "&quot;").replaceAll("{", "&#123;")}"`;
}

function helperOf(edit: Edit): string {
  edit.used.set(helper, `${here}/modifiers.ts`);
  return helper;
}

function behaviorsOf(edit: Edit): string {
  edit.used.set(behaviorHelper, `${here}/behaviors.svelte.ts`);
  return behaviorHelper;
}

function controlsOf(edit: Edit): string {
  edit.used.set(controlHelper, `${here}/controls.svelte.ts`);
  return controlHelper;
}

function imagesOf(edit: Edit): string {
  edit.used.set(imagesHelper, `${here}/images.ts`);
  return imagesHelper;
}

function attributeNamed(element: Element, name: string): Attribute | null {
  return (
    element.attributes.find(
      (attribute): attribute is Attribute =>
        attribute.type === "Attribute" && attribute.name === name,
    ) ?? null
  );
}

const absent: Value = { source: "undefined", value: undefined };

function lowerSwitch(edit: Edit, element: Element): void {
  const attribute = attributeNamed(element, "switch");
  if (attribute == null) return;
  const value = valueOf(edit, attribute);
  const type = attributeNamed(element, "type");
  const typed = type == null ? absent : valueOf(edit, type);
  const hasRole = attributeNamed(element, "role") != null;
  if (value.value !== dynamic && typed.value !== dynamic) {
    if (!isSet(value.value) || typed.value !== "checkbox")
      edit.s.remove(attribute.start, attribute.end);
    else if (!hasRole)
      edit.s.overwrite(attribute.start, attribute.end, 'switch role="switch"');
    return;
  }
  const controls = controlsOf(edit);
  const role = hasRole
    ? ""
    : ` role={${controls}.switchRole(${value.source}, ${typed.source})}`;
  edit.s.overwrite(
    attribute.start,
    attribute.end,
    `switch={${controls}.on(${value.source}, ${typed.source})}${role}`,
  );
}

function valueReadOf(edit: Edit, element: Element): string {
  for (const attribute of element.attributes) {
    if (attribute.type === "Attribute" && attribute.name === "value")
      return valueOf(edit, attribute).source;
    if (attribute.type !== "BindDirective" || attribute.name !== "value")
      continue;
    const { expression } = attribute;
    if (expression.type !== "SequenceExpression")
      return `(${optionalRead(edit, expression)})`;
    return `(${sourceOf(edit, expression.expressions[0])})()`;
  }
  return "undefined";
}

function attach(
  edit: Edit,
  attribute: Attribute,
  call: (source: string) => string,
): void {
  const { source } = valueOf(edit, attribute);
  edit.s.overwrite(
    attribute.start,
    attribute.end,
    `{@attach ${controlsOf(edit)}.${call(source)}}`,
  );
}

function renameAttribute(edit: Edit, attribute: Attribute, name: string): void {
  const text = textOf(attribute);
  edit.s.overwrite(
    attribute.start,
    attribute.end,
    `${name}=${text == null ? `{${valueOf(edit, attribute).source}}` : quoted(text)}`,
  );
}

function append(edit: Edit, element: Element, text: string): void {
  edit.s.appendRight(element.start + 1 + element.name.length, ` ${text}`);
}

function lowerControl(edit: Edit, element: Element): void {
  if (!edit.isLowering) return;
  switch (element.name) {
    case "input": {
      lowerSwitch(edit, element);
      const format = attributeNamed(element, "format");
      if (format != null)
        attach(edit, format, (source) => `number(() => ${source})`);
      break;
    }
    case "select": {
      const variant = attributeNamed(element, "variant");
      const read = valueReadOf(edit, element);
      if (variant != null)
        attach(
          edit,
          variant,
          (source) => `select(() => ${source}, () => ${read})`,
        );
      else if (attributeNamed(element, "multiple") != null)
        append(
          edit,
          element,
          `{@attach ${controlsOf(edit)}.select(() => undefined, () => ${read})}`,
        );
      break;
    }
    case "form": {
      append(edit, element, `{@attach ${controlsOf(edit)}.form}`);
      break;
    }
    case "fieldset": {
      const disabled = attributeNamed(element, "disabled");
      if (disabled != null)
        append(
          edit,
          element,
          `{@attach ${helperOf(edit)}.disabledWithin(${valueOf(edit, disabled).source})}`,
        );
      break;
    }
  }
}

function lowerButtonRole(
  edit: Edit,
  element: Element,
  role: Attribute | null,
): void {
  const text = role == null ? null : textOf(role);
  const isAria = text != null && !buttonRoles.has(text);
  if (role != null && !isAria) {
    renameAttribute(edit, role, "data-role");
    if (text == null)
      append(
        edit,
        element,
        `role={${helperOf(edit)}.ariaRole(${valueOf(edit, role).source})}`,
      );
  }
  const selected = attributeNamed(element, "aria-selected");
  if (
    selected != null &&
    !isAria &&
    attributeNamed(element, "aria-pressed") == null
  )
    renameAttribute(edit, selected, "aria-pressed");
}

function lowerSemantics(edit: Edit, element: Element): void {
  if (!edit.isLowering) return;
  const hasAttribute = (name: string): boolean =>
    attributeNamed(element, name) != null;
  const role = attributeNamed(element, "role");
  switch (element.name) {
    case "div":
    case "vstack":
    case "hstack": {
      if (
        role == null &&
        (hasAttribute("aria-label") || hasAttribute("aria-labelledby"))
      )
        append(edit, element, 'role="group"');
      break;
    }
    case "button": {
      lowerButtonRole(edit, element, role);
      break;
    }
    case "iframe": {
      if (!hasAttribute("title"))
        append(edit, element, `{@attach ${controlsOf(edit)}.frame}`);
      break;
    }
    case "input": {
      const type = attributeNamed(element, "type");
      if (type != null && textOf(type) === "file")
        append(edit, element, `{@attach ${controlsOf(edit)}.file}`);
      break;
    }
  }
}

function checkAsset(edit: Edit, attribute: Attribute, value: Value): void {
  if (typeof value.value !== "string") return;
  const problem = assetProblem(edit.images(), value.value);
  if (problem == null) return;
  const before = edit.content.slice(0, attribute.start).split("\n");
  const line = before.length;
  const column = (before.at(-1)?.length ?? 0) + 1;
  throw new Error(
    `${edit.filename ?? "<unknown>"}:${String(line)}:${String(column)}: ${problem}`,
  );
}

function isLookedUp(edit: Edit, value: Value): boolean {
  return (
    value.value === dynamic ||
    (typeof value.value === "string" && edit.images().images.has(value.value))
  );
}

function imageSourceOf(edit: Edit, element: Element): Value {
  const src = attributeNamed(element, "src");
  if (src == null) return absent;
  const value = valueOf(edit, src);
  if (element.name !== "img" || !isLookedUp(edit, value)) return value;
  return { source: `${imagesOf(edit)}.url(${value.source})`, value: dynamic };
}

function lowerImageSource(edit: Edit, element: Element): void {
  if (
    !edit.isLowering ||
    (element.name !== "img" && element.name !== "sn-label")
  )
    return;
  const src = attributeNamed(element, "src");
  if (src == null) return;
  const value = valueOf(edit, src);
  checkAsset(edit, src, value);
  if (element.name !== "img" || !isLookedUp(edit, value)) return;
  const helper = imagesOf(edit);
  const srcset =
    attributeNamed(element, "srcset") == null
      ? ` srcset={${helper}.srcset(${value.source})}`
      : "";
  edit.s.overwrite(
    src.start,
    src.end,
    `src={${helper}.src(${value.source})}${srcset} data-sn-missing={${helper}.missing(${value.source})}`,
  );
}

function lowerFit(edit: Edit, element: Element, lowering: Lowering): void {
  const fit = element.name === "img" ? attributeNamed(element, "fit") : null;
  if (fit == null) return;
  const fitted = valueOf(edit, fit);
  const source = imageSourceOf(edit, element);
  const isStatic =
    fitted.value !== dynamic &&
    (fitted.value !== "tile" || source.value !== dynamic);
  lowering.removed.push(fit);
  lowering.values.push([
    "fit",
    {
      source: `{ fit: ${fitted.source}, src: ${source.source} }`,
      value: isStatic ? { fit: fitted.value, src: source.value } : dynamic,
    },
  ]);
}

function tabindexOf(edit: Edit, value: Value): string | null {
  if (value.value === dynamic)
    return `tabindex={${helperOf(edit)}.tabindex(${value.source})}`;
  const text = modifierHelpers.tabindex(value.value);
  return text == null ? null : `tabindex="${text}"`;
}

function disabledOf(edit: Edit, element: Element, value: Value): string | null {
  if (componentOf(edit, element.name) != null)
    return `disabled={${value.source}}`;
  if (value.value !== dynamic && !isSet(value.value)) return null;
  return `{...${helperOf(edit)}.disabled(${value.source})}`;
}

type Base = { text: string | null; source: string };

function isCSS(element: Element, attribute: Attribute): boolean {
  return attribute.name === "style" && element.name !== "time";
}

function baseOf(edit: Edit, element: Element): Base {
  let base: Base = { text: "", source: "undefined" };
  for (const attribute of element.attributes) {
    if (attribute.type === "SpreadAttribute") {
      const props = edit.content
        .slice(attribute.start + 1, attribute.end - 1)
        .trim()
        .slice(3);
      base = {
        text: null,
        source: `${helperOf(edit)}.ownStyle((${props}), ${base.source})`,
      };
    } else if (attribute.type === "Attribute" && isCSS(element, attribute)) {
      base = {
        text: textOf(attribute),
        source: valueOf(edit, attribute).source,
      };
    }
  }
  return base;
}

function styleOf(
  edit: Edit,
  element: Element,
  values: Array<[string, Value]>,
): string | null {
  const base = baseOf(edit, element);
  if (
    base.text != null &&
    values.every(([, value]) => value.value !== dynamic)
  ) {
    const css = cssOf(
      Object.fromEntries(values.map(([name, value]) => [name, value.value])),
    );
    const style = [base.text, css].filter((part) => part !== "").join("; ");
    return style === "" ? null : `style=${quoted(style)}`;
  }
  const entries = values
    .map(([name, value]) => `${JSON.stringify(name)}: ${value.source}`)
    .join(", ");
  return `style={${helperOf(edit)}.style(${base.source}, { ${entries} })}`;
}

const unstyled = new Set(["sn-table-column", "sn-table-row"]);

function isLowerable(edit: Edit, element: Element, name: string): boolean {
  return (
    !unstyled.has(element.name) &&
    modifierNames.has(name) &&
    isLowered(element.name, name) &&
    !(elementAttributes[element.name] ?? []).includes(name) &&
    !(edit.components.get(element.name)?.attributes ?? []).includes(name) &&
    !(markupElements[element.name] ?? []).includes(name)
  );
}

type Lowering = {
  removed: Array<Attribute>;
  values: Array<[string, Value]>;
  replacements: Array<string | null>;
};

function lowerAttribute(
  edit: Edit,
  element: Element,
  attribute: Attribute,
  lowering: Lowering,
): void {
  const { name } = attribute;
  const isFocusable =
    name === "focusable" && componentOf(edit, element.name) == null;
  if (!isFocusable && !styled.has(name)) return;
  const value = valueOf(edit, attribute);
  lowering.removed.push(attribute);
  if (styled.has(name)) lowering.values.push([name, value]);
  if (name === "disabled")
    lowering.replacements.push(disabledOf(edit, element, value));
  if (isFocusable) lowering.replacements.push(tabindexOf(edit, value));
}

function lowerModifiers(edit: Edit, element: Element): void {
  if (
    !edit.isLowering ||
    (!schema.has(element.name) && !edit.components.has(element.name))
  )
    return;
  const lowering: Lowering = { removed: [], values: [], replacements: [] };
  for (const attribute of element.attributes) {
    if (
      attribute.type === "Attribute" &&
      isLowerable(edit, element, attribute.name)
    )
      lowerAttribute(edit, element, attribute, lowering);
  }
  lowerFit(edit, element, lowering);
  const { removed, values, replacements } = lowering;
  const base = element.attributes.find(
    (attribute): attribute is Attribute =>
      attribute.type === "Attribute" && isCSS(element, attribute),
  );
  const anchor = base ?? removed[0];
  if (anchor == null || removed.length === 0) return;
  replacements.push(styleOf(edit, element, values));
  const text = replacements.filter((part) => part != null).join(" ");
  const spread = element.attributes.findLast(
    (attribute): attribute is Spread => attribute.type === "SpreadAttribute",
  );
  for (const attribute of [...removed, base]) {
    if (attribute != null && attribute !== anchor)
      edit.s.remove(attribute.start, attribute.end);
  }
  if (spread == null || spread.start < anchor.start) {
    edit.s.overwrite(anchor.start, anchor.end, text);
    return;
  }
  edit.s.remove(anchor.start, anchor.end);
  edit.s.appendLeft(spread.end, ` ${text}`);
}

const elementless = new Set(["SnActions", "SnSwipeActions"]);

type Behaviors = {
  edit: Edit;
  element: Element;
  consumed: Array<Attribute | AST.BindDirective>;
};

function takeBinding(behaviors: Behaviors, name: string): string | null {
  const { edit, element, consumed } = behaviors;
  for (const attribute of element.attributes) {
    if (
      (attribute.type !== "Attribute" && attribute.type !== "BindDirective") ||
      attribute.name !== name
    )
      continue;
    consumed.push(attribute);
    return attribute.type === "Attribute"
      ? `{ get: () => ${valueOf(edit, attribute).source} }`
      : bindingOf(edit, attribute.expression);
  }
  return null;
}

function takeValue(behaviors: Behaviors, name: string): string | null {
  const attribute = attributeNamed(behaviors.element, name);
  if (attribute == null) return null;
  behaviors.consumed.push(attribute);
  return `() => ${valueOf(behaviors.edit, attribute).source}`;
}

function optionsOf(entries: Array<[string, string | null]>): string | null {
  const present = entries.filter(
    (entry): entry is [string, string] => entry[1] != null,
  );
  if (present.length === 0) return null;
  return `{ ${present.map(([key, value]) => `${key}: ${value}`).join(", ")} }`;
}

const unbound = "{ get: () => undefined }";
const scrolling =
  /(?:^|\s)(?:[\w-]+:)*overflow(?:-[xy])?-(?:auto|scroll)(?=\s|$)/;

function scrollBehavior(
  behaviors: Behaviors,
  isNearest: boolean,
): string | null {
  const { element } = behaviors;
  const isGiven = (name: string): boolean =>
    attributeNamed(element, name) != null;
  const options = optionsOf([
    [
      "id",
      takeBinding(behaviors, "scrollid") ??
        (isGiven("onscrollidchange") ? unbound : null),
    ],
    ["disabled", takeValue(behaviors, "scrolldisabled")],
    ["phase", isGiven("onsnscrollphase") ? "true" : null],
  ]);
  if (options == null) return null;
  return isNearest ? `${options.slice(0, -2)}, isNearest: true }` : options;
}

function focusBehavior(behaviors: Behaviors): string | null {
  return optionsOf([
    [
      "scope",
      takeBinding(behaviors, "focus") ??
        (attributeNamed(behaviors.element, "onfocuschange") == null
          ? null
          : unbound),
    ],
    ["id", takeValue(behaviors, "focusid")],
    ["focused", takeBinding(behaviors, "focused")],
  ]);
}

function keyboardBehaviors(element: Element): Array<string> {
  const classes = attributeNamed(element, "class");
  const role = attributeNamed(element, "role");
  return [
    ...(classes != null && scrolling.test(textOf(classes) ?? "")
      ? ["scroller"]
      : []),
    ...(role != null && textOf(role) === "slider" && element.name !== "input"
      ? ["slider"]
      : []),
  ];
}

function lowerBehaviors(edit: Edit, element: Element): void {
  if (
    !edit.isLowering ||
    !schema.has(element.name) ||
    unstyled.has(element.name)
  )
    return;
  const component = componentOf(edit, element.name);
  if (
    component != null &&
    (component === "Placeholder" || elementless.has(component))
  )
    return;
  const own = new Set([
    ...(elementAttributes[element.name] ?? []),
    ...(markupElements[element.name] ?? []),
  ]);
  const behaviors: Behaviors = { edit, element, consumed: [] };
  const helper = (): string => behaviorsOf(edit);
  const attachments: Array<string> = [];
  if (own.has("scrollid")) {
    const scroll = scrollBehavior(behaviors, component != null);
    if (scroll != null) attachments.push(`${helper()}.scroll(${scroll})`);
  }
  if (!own.has("focus")) {
    const focus = focusBehavior(behaviors);
    if (focus != null) attachments.push(`${helper()}.focus(${focus})`);
  }
  const tag = own.has("tag") ? null : takeValue(behaviors, "tag");
  if (tag != null) attachments.push(`${helper()}.tag(${tag})`);
  if (!own.has("onresize") && attributeNamed(element, "onresize") != null)
    attachments.push(`${helper()}.resize`);
  attachments.push(
    ...keyboardBehaviors(element).map((name) => `${helper()}.${name}`),
  );
  for (const attribute of behaviors.consumed)
    edit.s.remove(attribute.start, attribute.end);
  for (const attachment of attachments)
    append(edit, element, `{@attach ${attachment}}`);
}

const patternParts: Readonly<Record<string, string>> = {
  ObjectPattern: "properties",
  Property: "value",
  ArrayPattern: "elements",
  RestElement: "argument",
  AssignmentPattern: "left",
};

function namesOf(pattern: unknown): Array<string> {
  const names: Array<string> = [];
  const pending: Array<unknown> = [pattern];
  while (pending.length > 0) {
    const node = pending.shift();
    if (!isNode(node)) continue;
    const key = patternParts[node.type];
    if (node.type === "Identifier" && typeof node.name === "string")
      names.push(node.name);
    else if (key != null) pending.push(...[node[key]].flat());
  }
  return names;
}

function childrenOf(node: unknown): Array<unknown> {
  if (Array.isArray(node)) return node as Array<unknown>;
  if (!isNode(node) || node.type === "Identifier") return [];
  const isStatic = node.computed !== true;
  return Object.entries(node)
    .filter(
      ([key]) =>
        key !== "loc" &&
        !(isStatic && key === "property" && node.type === "MemberExpression") &&
        !(isStatic && key === "key" && node.type === "Property"),
    )
    .map(([, child]) => child);
}

function eachPartsOf(edit: Edit, expression: unknown): Array<string> {
  const parts = new Set<string>();
  const pending: Array<unknown> = [expression];
  while (pending.length > 0) {
    const node = pending.shift();
    if (
      isNode(node) &&
      node.type === "Identifier" &&
      typeof node.name === "string" &&
      edit.each.has(node.name)
    )
      parts.add(node.name);
    pending.push(...childrenOf(node));
  }
  return [...parts];
}

function rangeOf(node: unknown): [number, number] | null {
  return isNode(node) &&
    typeof node.start === "number" &&
    typeof node.end === "number"
    ? [node.start, node.end]
    : null;
}

function sourceOf(edit: Edit, node: unknown): string {
  const range = rangeOf(node);
  return range == null ? "" : edit.content.slice(...range);
}

function optionalRead(edit: Edit, expression: unknown): string {
  const read = new MagicString(edit.content);
  let node = expression;
  while (isNode(node) && node.type === "MemberExpression") {
    const { object } = node;
    if (
      node.optional !== true &&
      isNode(object) &&
      typeof object.end === "number"
    ) {
      const at = edit.content.indexOf(
        node.computed === true ? "[" : ".",
        object.end,
      );
      if (node.computed === true) read.appendLeft(at, "?.");
      else read.overwrite(at, at + 1, "?.");
    }
    node = object;
  }
  const range = rangeOf(expression);
  return range == null ? "" : read.slice(...range);
}

function bindingOf(
  edit: Edit,
  expression: AST.BindDirective["expression"],
): string {
  const [getter, setter] =
    expression.type === "SequenceExpression" ? expression.expressions : [];
  const parts = eachPartsOf(edit, getter ?? expression).join(", ");
  const rest = parts === "" ? "" : `, ${parts}`;
  const get =
    getter == null
      ? optionalRead(edit, expression)
      : `(${sourceOf(edit, getter)})()`;
  const set =
    setter == null
      ? `${sourceOf(edit, expression)} = ${boundElement}`
      : `(${sourceOf(edit, setter)})(${boundElement})`;
  const tracked = parts === "" ? "" : `, parts: () => [${parts}]`;
  return `{ get: (${parts}) => ${get}, set: (${boundElement}${rest}) => (${set})${tracked} }`;
}

const domBindings = new Set([
  "activeElement",
  "borderBoxSize",
  "buffered",
  "checked",
  "clientHeight",
  "clientWidth",
  "contentBoxSize",
  "contentRect",
  "currentTime",
  "devicePixelContentBoxSize",
  "duration",
  "ended",
  "files",
  "focused",
  "group",
  "indeterminate",
  "innerHTML",
  "innerText",
  "muted",
  "naturalHeight",
  "naturalWidth",
  "offsetHeight",
  "offsetWidth",
  "open",
  "paused",
  "playbackRate",
  "played",
  "readyState",
  "seekable",
  "seeking",
  "textContent",
  "this",
  "value",
  "videoHeight",
  "videoWidth",
  "volume",
]);
const selectable = new Set(["input", "textarea"]);

function lowerBindings(edit: Edit, element: Element): void {
  if (element.name.includes("-")) return;
  for (const attribute of element.attributes) {
    if (attribute.type !== "BindDirective" || domBindings.has(attribute.name))
      continue;
    if (attribute.name === "selection" && selectable.has(element.name))
      edit.s.overwrite(
        attribute.start,
        attribute.end,
        `{@attach ${controlsOf(edit)}.selection(${bindingOf(edit, attribute.expression)})}`,
      );
    else edit.s.remove(attribute.start, attribute.end);
  }
}

function bindElement(edit: Edit, element: Element): void {
  for (const attribute of element.attributes) {
    if (attribute.type !== "BindDirective" || attribute.name !== "this")
      continue;
    edit.used.set(bindThis, `${here}/bind-this.svelte.ts`);
    edit.s.overwrite(
      attribute.start,
      attribute.end,
      `{@attach ${bindThis}(${bindingOf(edit, attribute.expression)})}`,
    );
  }
}

function isStub(component: string): boolean {
  return component === "Placeholder" || component === "Passthrough";
}

function stub(edit: Edit, element: Element, component: string): void {
  for (const attribute of element.attributes) {
    const isKept =
      component === "Passthrough" &&
      (attribute.type === "AttachTag" ||
        (attribute.type === "BindDirective" && attribute.name === "this"));
    if (!isKept) edit.s.remove(attribute.start, attribute.end);
  }
}

function renameTimeStyle(edit: Edit, element: Element): void {
  for (const attribute of element.attributes) {
    if (attribute.type !== "Attribute" || attribute.name !== "style") continue;
    if (edit.content.startsWith("style", attribute.start))
      edit.s.overwrite(attribute.start, attribute.start + 5, "format");
    else edit.s.overwrite(attribute.start, attribute.end, "format={style}");
  }
}

function placeholder(edit: Edit, element: Element): void {
  edit.used.set("SvelteNative_Placeholder", `${folder}/Placeholder.svelte`);
  edit.s.overwrite(
    element.start,
    element.end,
    `<SvelteNative_Placeholder name={${JSON.stringify(element.name)}} />`,
  );
}

function removePlatformAttributes(edit: Edit, element: Element): void {
  for (const attribute of element.attributes) {
    if (attribute.type === "Attribute" && platformElement.test(attribute.name))
      edit.s.remove(attribute.start, attribute.end);
  }
}

function transform(edit: Edit, element: Element): void {
  if (platformElement.test(element.name)) {
    if (edit.platformMarkup === "placeholder") placeholder(edit, element);
    else edit.s.remove(element.start, element.end);
    return;
  }
  removePlatformAttributes(edit, element);
  visit(edit, element.fragment);
  const component = componentOf(edit, element.name);
  if (component != null && isStub(component)) {
    stub(edit, element, component);
    if (component === "Passthrough") bindElement(edit, element);
    rename(edit, element, component);
    return;
  }
  lowerImageSource(edit, element);
  lowerControl(edit, element);
  lowerSemantics(edit, element);
  lowerModifiers(edit, element);
  lowerBehaviors(edit, element);
  if (component == null) {
    renameTestID(edit, element);
    lowerBindings(edit, element);
    return;
  }
  const accepted = slots.get(element.name);
  const moved =
    accepted == null ? new Set<Node>() : hoist(edit, element, accepted);
  const wrapper = wrappedChildren.get(element.name);
  if (wrapper != null) wrapChildren(edit, element.fragment, moved, wrapper);
  if (element.name === "sn-split") countColumns(edit, element);
  else if (element.name === "time") renameTimeStyle(edit, element);
  bindElement(edit, element);
  rename(edit, element, component);
}

function visit(edit: Edit, node: unknown): void {
  if (node == null || typeof node !== "object") return;
  if (Array.isArray(node)) {
    for (const child of node) visit(edit, child);
    return;
  }
  if ("type" in node && node.type === "RegularElement") {
    transform(edit, node as Element);
    return;
  }
  if ("type" in node && node.type === "EachBlock") {
    const block = node as AST.EachBlock;
    const outer = edit.each;
    edit.each = new Set([
      ...outer,
      ...namesOf(block.context),
      ...(block.index == null ? [] : [block.index]),
    ]);
    visit(edit, block.body);
    edit.each = outer;
    visit(edit, block.fallback);
    return;
  }
  for (const [key, child] of Object.entries(node)) {
    if (!skippedKeys.has(key)) visit(edit, child);
  }
}

function requestedEditing(
  edit: Edit,
  list: Element,
): string | null | undefined {
  let source: string | null | undefined;
  for (const attribute of list.attributes) {
    if (attribute.type === "SpreadAttribute") source = null;
    else if (attribute.type === "Attribute" && attribute.name === "editing")
      source = valueOf(edit, attribute).source;
    else if (attribute.type === "BindDirective" && attribute.name === "editing")
      source =
        attribute.expression.type === "SequenceExpression"
          ? `(${sourceOf(edit, attribute.expression.expressions[0])})()`
          : `(${sourceOf(edit, attribute.expression)})`;
  }
  return source;
}

function nestedFragments(node: Node): Array<AST.Fragment> {
  if (node.type === "SnippetBlock") return [node.body];
  if ("fragment" in node) return [node.fragment];
  return fragmentsOf(node);
}

type EditScope = { source: string | null | undefined };

function scanElement(
  edit: Edit,
  element: Element,
  isHoistable: boolean,
  scope: EditScope,
): void {
  if (editScopes.has(element.name)) {
    seedEditing(edit, element.fragment);
    return;
  }
  if (element.name === "sn-list") {
    const source = requestedEditing(edit, element);
    if (source !== undefined) scope.source = isHoistable ? source : null;
    scanEditing(edit, element.fragment, false, scope);
    return;
  }
  if (platformElement.test(element.name)) return;
  const component = componentOf(edit, element.name);
  const isTransparent = component == null || transparent.has(component);
  scanEditing(edit, element.fragment, isTransparent && isHoistable, scope);
}

function scanEditing(
  edit: Edit,
  fragment: AST.Fragment,
  isHoistable: boolean,
  scope: EditScope,
): void {
  let canHoist = isHoistable;
  for (const node of fragment.nodes) {
    if (node.type === "DeclarationTag" || node.type === "ConstTag")
      canHoist = false;
    if (isElement(node)) scanElement(edit, node, canHoist, scope);
    else
      for (const part of nestedFragments(node))
        scanEditing(edit, part, false, scope);
  }
}

function seedEditing(edit: Edit, fragment: AST.Fragment): void {
  const scope: EditScope = { source: undefined };
  scanEditing(edit, fragment, true, scope);
  const first = fragment.nodes[0];
  if (first == null || scope.source == null) return;
  edit.used.set(initialEditing, `${folder}/InitialEditing.svelte`);
  edit.s.appendLeft(
    first.start,
    `<${initialEditing} editing={${scope.source}} />`,
  );
}

function addImports(edit: Edit, root: AST.Root): void {
  if (edit.used.size === 0) return;
  const imports = [...edit.used]
    .map(([local, file]) => `import ${local} from ${JSON.stringify(file)};`)
    .join("\n");
  if (root.instance != null) {
    const start = edit.content.indexOf(">", root.instance.start) + 1;
    edit.s.appendLeft(start, `\n${imports}\n`);
    return;
  }
  const isTypeScript = root.module?.attributes.some(
    (attribute) => attribute.name === "lang",
  );
  edit.s.prepend(
    `<script${isTypeScript === true ? ' lang="ts"' : ""}>\n${imports}\n</script>\n`,
  );
}

export function svelteNativeWebPreprocess({
  platformMarkup = "error",
  images = () => emptyImages,
  components = [],
}: {
  platformMarkup?: PlatformMarkup;
  images?: () => ImageTable;
  components?: ReadonlyArray<WebComponent>;
} = {}): PreprocessorGroup {
  const added = new Map(components.map((entry) => [entry.name, entry]));
  const tags = tagsOf(added.keys());
  return {
    name: "sveltenative-web",
    markup({ content, filename }) {
      if (platformMarkup === "error")
        checkPlatformElements(content, filename, "web");
      if (
        !tags.test(content) &&
        !platformAttribute.test(content) &&
        !content.includes("testid") &&
        !loweredAttribute.test(content) &&
        !content.includes("bind:") &&
        !content.includes("<img") &&
        !controlPattern.test(content)
      )
        return;
      const root = parse(content, { modern: true });
      const edit: Edit = {
        content,
        s: new MagicString(content),
        used: new Map(),
        each: new Set(),
        platformMarkup,
        filename,
        images,
        components: added,
        isLowering:
          filename == null ||
          !path
            .resolve(filename)
            .split(path.sep)
            .join("/")
            .startsWith(`${here}/`),
      };
      visit(edit, root.fragment);
      seedEditing(edit, root.fragment);
      if (!edit.s.hasChanged()) return;
      addImports(edit, root);
      return {
        code: edit.s.toString(),
        map: edit.s.generateMap({ hires: true, source: filename }),
      };
    },
  };
}
