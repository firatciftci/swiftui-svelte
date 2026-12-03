import type { SourceMap } from "magic-string";
import type { AST } from "svelte/compiler";
import MagicString from "magic-string";
import { parse } from "svelte/compiler";
import type { Attributes, ClassTable, State } from "./runtime.ts";
import { resolveClasses } from "./runtime.ts";
import { BOXES } from "./utilities.ts";

export const LOWERING_STATE: State = {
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

export type LoweredMarkup = { code: string; map: SourceMap };

type Layout = Map<number, Array<number>>;
type Stack = {
  tag: "vstack" | "hstack";
  spacing: number;
  alignment: string;
  frame: string;
};

const DISPLAY = 1;
const POSITION = 2;
const DIRECTION = 6;
const JUSTIFY = 8;
const ITEMS = 10;
const SELF = 11;
const SHRINK = 15;
const WIDTH = 19;
const HEIGHT = 20;
const ROW_GAP = 41;
const COLUMN_GAP = 42;
const LENGTH = 1;
const PERCENT = 2;
const RELATIVE = 1;
const ABSOLUTE = 2;
const BORDERS = new Set([33, 34, 35, 36]);
const INSETS = { vertical: [37, 39], horizontal: [38, 40] };
const CONTAINER_TAGS: ReadonlySet<number> = new Set([
  DISPLAY,
  DIRECTION,
  JUSTIFY,
  ITEMS,
  ROW_GAP,
  COLUMN_GAP,
]);
const CHILD_BLOCKED_TAGS: ReadonlySet<number> = new Set([
  POSITION,
  SELF,
  14,
  16,
  17,
  25,
  26,
  27,
  28,
  37,
  38,
  39,
  40,
]);
const EMITTED: ReadonlySet<string> = new Set([
  "spacing",
  "alignment",
  "maxwidth",
  "framealignment",
  "boxstyle",
]);
const START = new Set([0, 1, 3, 7]);
const CENTER = 5;
const END = new Set([2, 4]);

function decode(layout: unknown): Layout | null {
  if (layout == null) return new Map();
  if (!Array.isArray(layout)) return null;
  const values: Array<number> = [];
  for (const value of layout) {
    if (typeof value !== "number") return null;
    values.push(value);
  }
  const entries: Layout = new Map();
  let index = 0;
  while (index < values.length) {
    const tag = values[index] ?? 0;
    const arity = tag >= 1 && tag <= 18 ? 1 : tag >= 19 && tag <= 42 ? 2 : 0;
    if (arity === 0 || index + arity >= values.length) return null;
    entries.set(tag, values.slice(index + 1, index + 1 + arity));
    index += 1 + arity;
  }
  return entries;
}

export type Subjects = Array<ReadonlyArray<string>>;

type Found = { scoped: Subjects; global: Subjects };

function parseMarkup(source: string, filename?: string): AST.Root | null {
  try {
    return parse(source, { modern: true, filename });
  } catch {
    return null;
  }
}

function isGlobalPseudo(
  selector: AST.CSS.SimpleSelector,
): selector is AST.CSS.PseudoClassSelector {
  return selector.type === "PseudoClassSelector" && selector.name === "global";
}

function hasBareGlobal(
  complexes: ReadonlyArray<AST.CSS.ComplexSelector>,
): boolean {
  return complexes.some((complex) =>
    complex.children.some((relative) =>
      relative.selectors.some(
        (selector) => isGlobalPseudo(selector) && selector.args == null,
      ),
    ),
  );
}

function collectRelative(
  relative: AST.CSS.RelativeSelector,
  isGlobal: boolean,
  found: Found,
): void {
  const classes: Array<string> = [];
  let type: string | null = null;
  for (const selector of relative.selectors) {
    if (selector.type === "TypeSelector") type = selector.name;
    else if (selector.type === "ClassSelector") classes.push(selector.name);
    else if (selector.type === "PseudoClassSelector" && selector.args != null)
      collectSubjects(
        selector.args,
        isGlobal || selector.name === "global",
        found,
      );
  }
  if (relative.selectors.some((selector) => isGlobalPseudo(selector))) return;
  if (type != null && type !== "div" && type !== "*") return;
  if (isGlobal) found.global.push(classes);
  else if (type === "div") found.scoped.push(classes);
}

function collectSubjects(
  list: AST.CSS.SelectorList,
  isGlobal: boolean,
  found: Found,
): void {
  for (const complex of list.children) {
    const isGlobalComplex = isGlobal || hasBareGlobal([complex]);
    for (const relative of complex.children)
      collectRelative(relative, isGlobalComplex, found);
  }
}

function collectRules(
  children: Array<AST.CSS.Declaration | AST.CSS.Rule | AST.CSS.Atrule>,
  isGlobal: boolean,
  found: Found,
): void {
  for (const node of children) {
    if (node.type === "Rule") {
      collectSubjects(node.prelude, isGlobal, found);
      collectRules(
        node.block.children,
        isGlobal || hasBareGlobal(node.prelude.children),
        found,
      );
    } else if (node.type === "Atrule" && node.block != null)
      collectRules(node.block.children, isGlobal, found);
  }
}

function subjectsOf({ css }: AST.Root): Found {
  const found: Found = { scoped: [], global: [] };
  if (css != null) collectRules(css.children, false, found);
  return found;
}

export function globalSubjects(source: string): Subjects {
  const root = parseMarkup(source);
  return root == null ? [] : subjectsOf(root).global;
}

type TemplateNode = AST.Fragment["nodes"][number];

const boxes = new Set(BOXES);
const sectionSlots = new Set(["header", "footer"]);

function resolved(
  table: ClassTable,
  classes: string,
): { attrs: Attributes; layout: Layout } | null {
  const resolution = resolveClasses(table, "div", classes, LOWERING_STATE);
  if (
    resolution.reactive ||
    resolution.contextual ||
    resolution.attrs.container !== undefined ||
    resolution.unmatched.length > 0 ||
    resolution.misplaced.length > 0
  )
    return null;
  const layout = decode(resolution.attrs.boxstyle);
  return layout == null ? null : { attrs: resolution.attrs, layout };
}

function textOf(value: AST.Attribute["value"]): string | undefined {
  if (!Array.isArray(value)) return undefined;
  let text = "";
  for (const part of value) {
    if (part.type !== "Text") return undefined;
    text += part.data;
  }
  return text;
}

function staticClass(element: AST.RegularElement): string | null | undefined {
  let classes: string | null = null;
  for (const attribute of element.attributes) {
    if (
      attribute.type !== "Attribute" ||
      attribute.name === "style" ||
      EMITTED.has(attribute.name)
    )
      return undefined;
    if (attribute.name !== "class") continue;
    const text = textOf(attribute.value);
    if (text == null) return undefined;
    classes = text;
  }
  return classes;
}

function length(layout: Layout, tag: number): number | null {
  const value = layout.get(tag);
  if (value == null) return 0;
  return value[0] === LENGTH ? (value[1] ?? 0) : null;
}

function hasAnyTag(layout: Layout, tags: ReadonlySet<number>): boolean {
  for (const tag of layout.keys()) if (tags.has(tag)) return true;
  return false;
}

function hasOnlyTags(layout: Layout, tags: ReadonlySet<number>): boolean {
  for (const tag of layout.keys()) if (!tags.has(tag)) return false;
  return true;
}

function isSized(
  layout: Layout,
  tag: number,
  units: ReadonlyArray<number>,
): boolean {
  const unit = layout.get(tag)?.[0];
  return unit != null && units.includes(unit);
}

function present(
  fragments: Array<AST.Fragment | null | undefined>,
): Array<AST.Fragment> {
  const found: Array<AST.Fragment> = [];
  for (const fragment of fragments) if (fragment != null) found.push(fragment);
  return found;
}

function nestedFragments(node: TemplateNode): Array<AST.Fragment> {
  switch (node.type) {
    case "IfBlock": {
      return present([node.consequent, node.alternate]);
    }
    case "EachBlock": {
      return present([node.body, node.fallback]);
    }
    case "AwaitBlock": {
      return present([node.pending, node.then, node.catch]);
    }
    case "SnippetBlock": {
      return [node.body];
    }
    default: {
      return "fragment" in node ? [node.fragment] : [];
    }
  }
}

function isElementList(
  fragment: AST.Fragment,
  elements: Array<AST.RegularElement>,
): boolean {
  for (const node of fragment.nodes) {
    switch (node.type) {
      case "Comment": {
        break;
      }
      case "Text": {
        if (node.data.trim() !== "") return false;
        break;
      }
      case "RegularElement": {
        elements.push(node);
        break;
      }
      case "IfBlock":
      case "EachBlock":
      case "KeyBlock": {
        const inner = nestedFragments(node);
        if (inner.some((child) => !isElementList(child, elements)))
          return false;
        break;
      }
      default: {
        return false;
      }
    }
  }
  return true;
}

function isPositioned(table: ClassTable, element: AST.RegularElement): boolean {
  const classes = staticClass(element);
  if (classes == null) return false;
  const layout = resolved(table, classes)?.layout;
  return layout?.get(POSITION)?.[0] === ABSOLUTE;
}

function isLayer(table: ClassTable, element: AST.RegularElement): boolean {
  if (!boxes.has(element.name)) return false;
  const classes = staticClass(element);
  const layout = classes == null ? null : resolved(table, classes)?.layout;
  if (layout == null || layout.get(DISPLAY)?.[0] === 3) return false;
  const isSet = (tag: number): boolean => {
    const unit = layout.get(tag)?.[0];
    return unit === LENGTH || unit === PERCENT;
  };
  return (
    INSETS.vertical.some((tag) => isSet(tag)) &&
    INSETS.horizontal.some((tag) => isSet(tag))
  );
}

function isLowerableChild(
  table: ClassTable,
  element: AST.RegularElement,
  isColumn: boolean,
  isAligned: boolean,
): boolean {
  if (!boxes.has(element.name)) return false;
  const classes = staticClass(element);
  const child = classes === undefined ? null : resolved(table, classes ?? "");
  if (child == null) return false;
  const { layout } = child;
  const isPlain =
    layout.get(DISPLAY)?.[0] !== 3 &&
    !hasAnyTag(layout, CHILD_BLOCKED_TAGS) &&
    [HEIGHT, 22, 24].every((tag) => !isSized(layout, tag, [PERCENT]));
  if (!isPlain) return false;
  if (isColumn) return !isAligned || isSized(layout, WIDTH, [LENGTH, PERCENT]);
  return (
    isSized(layout, WIDTH, [LENGTH]) &&
    layout.get(SHRINK)?.[0] === 0 &&
    (isAligned || isSized(layout, HEIGHT, [LENGTH]))
  );
}

function alignmentOf(
  items: number,
  [start, center, end]: [string, string, string],
): string | null {
  if (items === CENTER) return center;
  if (END.has(items)) return end;
  return START.has(items) ? start : null;
}

function isContainer(layout: Layout, isLayered: boolean): boolean {
  if (layout.get(DISPLAY)?.[0] !== 1) return false;
  if (isLayered && layout.get(POSITION)?.[0] !== RELATIVE) return false;
  for (const [tag, value] of layout)
    if (
      !CONTAINER_TAGS.has(tag) &&
      !(tag === POSITION && value[0] === RELATIVE) &&
      !(tag >= 29 && tag <= 36 && value[0] === LENGTH)
    )
      return false;
  if (isLayered && [...BORDERS].some((tag) => (layout.get(tag)?.[1] ?? 0) > 0))
    return false;
  return (
    (layout.get(DIRECTION)?.[0] ?? 0) <= 1 &&
    [0, 1, 3].includes(layout.get(JUSTIFY)?.[0] ?? 0)
  );
}

function stackOf(
  table: ClassTable,
  classes: string,
  children: Array<AST.RegularElement>,
): Stack | null {
  const layers = children.filter((child) => isPositioned(table, child));
  const flow = children.filter((child) => !layers.includes(child));
  const layout = resolved(table, classes)?.layout;
  if (
    layout == null ||
    !isContainer(layout, layers.length > 0) ||
    layers.some((layer) => !isLayer(table, layer))
  )
    return null;
  const isColumn = layout.get(DIRECTION)?.[0] === 1;
  const items = layout.get(ITEMS)?.[0] ?? 0;
  const isAligned = items !== 0 && items !== 7;
  const spacing = length(layout, isColumn ? ROW_GAP : COLUMN_GAP);
  const alignment = alignmentOf(
    items,
    isColumn ? ["leading", "center", "trailing"] : ["top", "center", "bottom"],
  );
  if (
    spacing == null ||
    alignment == null ||
    flow.some((child) => !isLowerableChild(table, child, isColumn, isAligned))
  )
    return null;
  return isColumn
    ? { tag: "vstack", spacing, alignment, frame: alignment }
    : { tag: "hstack", spacing, alignment, frame: "leading" };
}

function keptClasses(table: ClassTable, classes: string): string | null {
  const kept: Array<string> = [];
  for (const token of classes.split(/\s+/)) {
    if (token === "") continue;
    const single = resolved(table, token);
    if (single == null) return null;
    const isContainerOnly =
      Object.keys(single.attrs).every((key) => key === "boxstyle") &&
      (hasOnlyTags(single.layout, CONTAINER_TAGS) ||
        (single.layout.size === 1 &&
          single.layout.get(POSITION)?.[0] === RELATIVE));
    if (isContainerOnly) continue;
    if (hasAnyTag(single.layout, CONTAINER_TAGS)) return null;
    kept.push(token);
  }
  return kept.join(" ");
}

function isSelected(subjects: Subjects, classes: string): boolean {
  const tokens = new Set(classes.split(/\s+/));
  return subjects.some((subject) => subject.every((name) => tokens.has(name)));
}

function lowerElement(
  table: ClassTable,
  element: AST.RegularElement,
  output: MagicString,
  { source, subjects }: { source: string; subjects: Subjects },
): void {
  const classes = staticClass(element);
  const children: Array<AST.RegularElement> = [];
  if (
    classes == null ||
    !isElementList(element.fragment, children) ||
    isSelected(subjects, classes)
  )
    return;
  const stack = stackOf(table, classes, children);
  const kept = stack == null ? null : keptClasses(table, classes);
  if (stack == null || kept == null) return;
  const nameStart = element.start + 1;
  output.overwrite(nameStart, nameStart + element.name.length, stack.tag);
  const closing = `</${element.name}>`;
  if (source.slice(element.end - closing.length, element.end) === closing)
    output.overwrite(
      element.end - closing.length + 2,
      element.end - 1,
      stack.tag,
    );
  for (const attribute of element.attributes) {
    if (attribute.type !== "Attribute" || attribute.name !== "class") continue;
    if (kept === "")
      output.remove(
        attribute.start - (source[attribute.start - 1] === " " ? 1 : 0),
        attribute.end,
      );
    else output.overwrite(attribute.start, attribute.end, `class="${kept}"`);
  }
  output.appendLeft(
    nameStart + element.name.length,
    ` spacing={${String(stack.spacing)}} alignment="${stack.alignment}" maxwidth="infinity" framealignment="${stack.frame}"`,
  );
}

function visit(
  table: ClassTable,
  fragment: AST.Fragment,
  output: MagicString,
  {
    source,
    subjects,
    parent,
  }: { source: string; subjects: Subjects; parent?: string },
): void {
  for (const node of fragment.nodes) {
    const isElement = node.type === "RegularElement";
    if (
      isElement &&
      boxes.has(node.name) &&
      !(parent === "sn-section" && sectionSlots.has(node.name))
    )
      lowerElement(table, node, output, { source, subjects });
    for (const inner of nestedFragments(node))
      visit(table, inner, output, {
        source,
        subjects,
        parent: isElement ? node.name : parent,
      });
  }
}

export function lowerMarkup(
  source: string,
  table: ClassTable,
  filename?: string,
  globals: Subjects = [],
): LoweredMarkup | null {
  const root = parseMarkup(source, filename);
  const output = new MagicString(source);
  if (root != null) {
    const own = subjectsOf(root);
    visit(table, root.fragment, output, {
      source,
      subjects: [...globals, ...own.global, ...own.scoped],
    });
  }
  if (!output.hasChanged()) return null;
  return {
    code: output.toString(),
    map: output.generateMap({
      hires: "boundary",
      source: filename,
      includeContent: true,
    }),
  };
}
