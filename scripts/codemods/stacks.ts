import type { AST } from "svelte/compiler";
import MagicString from "magic-string";
import { globSync, readFileSync, statSync, writeFileSync } from "node:fs";
import path from "node:path";
import process from "node:process";
import { parse } from "svelte/compiler";

type Stack = "vstack" | "hstack";
type Context = "stretch" | "column" | "row" | "native";
type Expression = AST.ExpressionTag["expression"];
type PropertyValue = Extract<
  Extract<Expression, { type: "ObjectExpression" }>["properties"][number],
  { type: "Property" }
>["value"];
type Literal = boolean | number | string | Readonly<Record<string, number>>;
type Edge = "top" | "leading" | "bottom" | "trailing";
type Placement = "start" | "center" | "end";
type Conversion = {
  leading: Array<string>;
  hug: Array<string>;
  trailing: Array<string>;
  removed: Array<AST.Attribute>;
  reason: string | null;
  context: Context;
  hasWidth: boolean;
  isContentBox: boolean;
};

const BOXES: ReadonlySet<string> = new Set([
  "div",
  "section",
  "header",
  "footer",
  "nav",
  "main",
  "article",
  "aside",
]);
const SHAPES: ReadonlySet<string> = new Set([
  "rectangle",
  "roundedrectangle",
  "unevenroundedrectangle",
  "circleshape",
  "ellipseshape",
  "capsule",
  "pathshape",
]);
const FLEXIBLE: ReadonlySet<string> = new Set([
  ...SHAPES,
  "input",
  "textarea",
  "progress",
  "meter",
  "hr",
  "sn-list",
  "sn-table",
  "mapview",
  "chart",
  "canvasview",
  "iframe",
  "video",
  "svg",
  "label",
  "output",
  "form",
  "fieldset",
  "details",
  "sn-control-group",
  "sn-stack",
  "sn-tabs",
  "sn-split",
  "ios:arrangement",
]);
const DEFAULT_SPACING: Readonly<Record<Stack, number>> = {
  vstack: 2,
  hstack: 8,
};
const DEFAULT_PADDING = 16;
const EDGES: ReadonlyArray<Edge> = ["top", "leading", "bottom", "trailing"];
const EDGE_KEYS: Readonly<Record<string, ReadonlyArray<Edge>>> = {
  top: ["top"],
  leading: ["leading"],
  bottom: ["bottom"],
  trailing: ["trailing"],
  horizontal: ["leading", "trailing"],
  vertical: ["top", "bottom"],
};
const CROSS: Readonly<Record<Stack, Readonly<Record<string, string>>>> = {
  vstack: { leading: "start", center: "center", trailing: "end" },
  hstack: {
    top: "start",
    center: "center",
    bottom: "end",
    firstTextBaseline: "baseline",
  },
};
const FRAME_ALIGNMENTS: Readonly<
  Record<string, { horizontal: Placement; vertical: Placement }>
> = {
  center: { horizontal: "center", vertical: "center" },
  leading: { horizontal: "start", vertical: "center" },
  trailing: { horizontal: "end", vertical: "center" },
  top: { horizontal: "center", vertical: "start" },
  bottom: { horizontal: "center", vertical: "end" },
  topLeading: { horizontal: "start", vertical: "start" },
  topTrailing: { horizontal: "end", vertical: "start" },
  bottomLeading: { horizontal: "start", vertical: "end" },
  bottomTrailing: { horizontal: "end", vertical: "end" },
};
const IGNORED_ON_BOXES: ReadonlySet<string> = new Set([
  "linebox",
  "ios:ideal-width",
  "ios:ideal-height",
  "aspectratio",
  "ios:fixed-size",
  "ios:layout-priority",
  "ios:container-relative-frame",
  "grow",
  "shrink",
]);
const STACK_PLACED: ReadonlySet<string> = new Set([
  "width",
  "height",
  "minwidth",
  "minheight",
  "maxwidth",
  "maxheight",
  "ios:ideal-width",
  "ios:ideal-height",
  "framealignment",
  "aspectratio",
  "ios:fixed-size",
  "ios:layout-priority",
  "grow",
  "shrink",
  "ios:alignment-guide",
]);
const OPAQUE: ReadonlySet<string> = new Set([
  "Component",
  "RenderTag",
  "SvelteComponent",
  "SvelteElement",
  "SvelteSelf",
]);
const DISPLAY_CLASS =
  /^(?:flex|inline-flex|grid|inline-grid|block|inline-block|inline|contents|hidden|table)$|^(?:flex-(?:row|col|wrap|nowrap)|space-[xy]-|justify-)/;

function utilityOf(token: string): { variants: string; utility: string } {
  let depth = 0;
  let split = -1;
  for (const [index, character] of [...token].entries()) {
    if (character === "[" || character === "(") depth += 1;
    else if (character === "]" || character === ")") depth -= 1;
    else if (character === ":" && depth === 0) split = index;
  }
  return {
    variants: token.slice(0, split + 1),
    utility: token.slice(split + 1).replaceAll(/^!|!$/g, ""),
  };
}

function scaled(prefix: string, points: number): string {
  if (points === 0) return `${prefix}-0`;
  return Number.isSafeInteger(points)
    ? `${prefix}-${String(points / 4)}`
    : `${prefix}-[${String(points)}px]`;
}

function numberOf(value: PropertyValue): number | undefined {
  if (value.type === "Literal" && typeof value.value === "number")
    return value.value;
  if (
    value.type === "UnaryExpression" &&
    value.operator === "-" &&
    value.argument.type === "Literal" &&
    typeof value.argument.value === "number"
  )
    return -value.argument.value;
  return undefined;
}

function literalOf(expression: Expression): Literal | undefined {
  if (
    expression.type === "Literal" &&
    (typeof expression.value === "string" ||
      typeof expression.value === "boolean")
  )
    return expression.value;
  const number = numberOf(expression);
  if (number != null) return number;
  if (expression.type !== "ObjectExpression") return undefined;
  const object: Record<string, number> = {};
  for (const property of expression.properties) {
    if (property.type !== "Property" || property.computed) return undefined;
    const key =
      property.key.type === "Identifier"
        ? property.key.name
        : property.key.type === "Literal"
          ? String(property.key.value)
          : undefined;
    const value = numberOf(property.value);
    if (key == null || value == null) return undefined;
    object[key] = value;
  }
  return object;
}

function valueOf(attribute: AST.Attribute): Literal | undefined {
  const { value } = attribute;
  if (value === true) return true;
  if (!Array.isArray(value)) return literalOf(value.expression);
  let text = "";
  for (const part of value) {
    if (part.type !== "Text") return undefined;
    text += part.data;
  }
  return text;
}

const BARE: ReadonlySet<Literal> = new Set([true, "", "true"]);
const NONE: ReadonlySet<Literal> = new Set([false, "false"]);

function lengthOf(value: Literal): number {
  if (BARE.has(value)) return DEFAULT_PADDING;
  return NONE.has(value) ? 0 : Number(value);
}

function edgesOf(
  value: Readonly<Record<string, number>>,
): Record<Edge, number> | null {
  const edges: Record<Edge, number> = {
    top: 0,
    leading: 0,
    bottom: 0,
    trailing: 0,
  };
  for (const [key, length] of Object.entries(value)) {
    const sides = EDGE_KEYS[key];
    if (sides == null) return null;
    for (const side of sides)
      if (key === side || !Object.hasOwn(value, side)) edges[side] = length;
  }
  return edges;
}

function paddingOf(value: Literal | undefined): Record<Edge, number> | null {
  if (value == null) return null;
  const length = typeof value === "object" ? 0 : lengthOf(value);
  const edges =
    typeof value === "object"
      ? edgesOf(value)
      : { top: length, leading: length, bottom: length, trailing: length };
  if (edges == null) return null;
  return EDGES.every((edge) => Number.isFinite(edges[edge]) && edges[edge] >= 0)
    ? edges
    : null;
}

function pair(
  [single, start, end]: [string, string, string],
  first: number,
  second: number,
): Array<string> {
  if (first === second) return first === 0 ? [] : [scaled(single, first)];
  const classes: Array<string> = [];
  if (first !== 0) classes.push(scaled(start, first));
  if (second !== 0) classes.push(scaled(end, second));
  return classes;
}

function paddingClasses(edges: Record<Edge, number>): Array<string> {
  const { top, leading, bottom, trailing } = edges;
  if (top === bottom && leading === trailing && top === leading)
    return top === 0 ? [] : [scaled("p", top)];
  return [
    ...pair(["px", "ps", "pe"], leading, trailing),
    ...pair(["py", "pt", "pb"], top, bottom),
  ];
}

function attributeOf(
  element: AST.RegularElement,
  name: string,
): AST.Attribute | undefined {
  return element.attributes.find(
    (node): node is AST.Attribute =>
      node.type === "Attribute" && node.name === name,
  );
}

function contextOf(element: AST.RegularElement): Context {
  if (!BOXES.has(element.name)) return "native";
  const attribute = attributeOf(element, "class");
  const classes = attribute == null ? "" : valueOf(attribute);
  if (typeof classes !== "string") return "stretch";
  const tokens = classes
    .split(/\s+/)
    .filter((token) => token !== "" && utilityOf(token).variants === "");
  const isFlex = tokens.includes("flex") || tokens.includes("inline-flex");
  if (!isFlex) return "stretch";
  if (!tokens.includes("flex-col")) return "row";
  const isAligned = tokens.some(
    (token) => token !== "items-stretch" && token.startsWith("items-"),
  );
  return isAligned ? "column" : "stretch";
}

class Draft {
  readonly conversion: Conversion;
  readonly attributes = new Map<string, AST.Attribute>();
  readonly kept: Array<string> = [];
  readonly isColumn: boolean;
  alignment: string | null = null;
  hasSpacing: boolean;
  hasWidth = false;
  isWide = false;
  isTall = false;
  isContentBox = false;

  readonly name: Stack;
  readonly context: Context;

  constructor(element: AST.RegularElement, name: Stack, context: Context) {
    this.name = name;
    this.context = context;
    this.isColumn = name === "vstack";
    this.conversion = {
      leading: [],
      hug: [],
      trailing: [],
      removed: [],
      reason: null,
      context,
      hasWidth: false,
      isContentBox: false,
    };
    for (const attribute of element.attributes) {
      if (attribute.type === "SpreadAttribute")
        this.refuse("spread attributes");
      else if (attribute.type === "Attribute")
        this.attributes.set(attribute.name, attribute);
    }
    this.hasSpacing = this.attributes.has("spacing");
  }

  refuse(reason: string): void {
    this.conversion.reason ??= reason;
  }

  literal(key: string): Literal | undefined {
    const attribute = this.attributes.get(key);
    return attribute == null ? undefined : valueOf(attribute);
  }

  consume(key: string): Literal | undefined {
    const attribute = this.attributes.get(key);
    if (attribute == null) return undefined;
    this.conversion.removed.push(attribute);
    return valueOf(attribute);
  }
}

function readClass(draft: Draft, token: string): void {
  const { variants, utility } = utilityOf(token);
  if (DISPLAY_CLASS.test(utility)) draft.refuse(`the layout class ${token}`);
  if (variants !== "" && /^(?:gap|items)-/.test(utility))
    draft.refuse(`the responsive class ${token}`);
  if (draft.attributes.has("padding") && /^p[xytrblse]?-/.test(utility))
    draft.refuse(`the class ${token} next to a padding attribute`);
  if (utility.startsWith("items-")) {
    if (draft.attributes.has("alignment")) return;
    const placement = utility.slice("items-".length);
    draft.alignment =
      Object.entries(CROSS[draft.name]).find(
        ([, value]) => value === placement,
      )?.[0] ?? utility;
    return;
  }
  if (utility.startsWith("gap-")) {
    if (draft.attributes.has("spacing")) return;
    draft.hasSpacing = true;
  }
  if (/^(?:w|size)-/.test(utility)) draft.hasWidth = true;
  if (
    /^(?:w|h|size|min-w|min-h|max-w|max-h)-(?!full|screen|auto|fit)/.test(
      utility,
    )
  )
    draft.isContentBox = true;
  if (/^(?:w|size|min-w|max-w)-/.test(utility)) draft.isWide = true;
  if (/^(?:h|size|min-h|max-h)-/.test(utility)) draft.isTall = true;
  draft.kept.push(token);
}

function readClasses(draft: Draft): void {
  const value = draft.attributes.has("class") ? draft.consume("class") : "";
  if (typeof value !== "string") {
    draft.refuse("a dynamic class");
    return;
  }
  for (const token of value.split(/\s+/))
    if (token !== "") readClass(draft, token);
}

function checkAttributes(draft: Draft): void {
  const style = draft.literal("style");
  const isLayout =
    typeof style !== "string" ||
    /(?:^|;)\s*(?:display|flex|gap|row-gap|column-gap|align-items|justify-content|padding)/.test(
      style,
    );
  if (isLayout && draft.attributes.has("style"))
    draft.refuse("a style attribute that sets layout");
  for (const key of draft.attributes.keys())
    if (IGNORED_ON_BOXES.has(key))
      draft.refuse(`the ${key} attribute, which a div ignores`);
}

function crossOf(draft: Draft): string | undefined {
  if (draft.attributes.has("alignment")) {
    const value = draft.consume("alignment");
    draft.alignment = typeof value === "string" ? value : null;
    if (draft.alignment == null) draft.refuse("a dynamic alignment");
  }
  const cross = CROSS[draft.name][draft.alignment ?? "center"];
  if (cross == null) draft.refuse(`the alignment ${String(draft.alignment)}`);
  return cross;
}

function gapClasses(draft: Draft): Array<string> {
  if (!draft.attributes.has("spacing"))
    return draft.hasSpacing ? [] : [scaled("gap", DEFAULT_SPACING[draft.name])];
  const value = draft.consume("spacing");
  const points = typeof value === "string" ? Number(value) : value;
  if (typeof points === "number" && Number.isFinite(points) && points >= 0)
    return [scaled("gap", points)];
  draft.refuse("a dynamic or negative spacing");
  return [];
}

function paddingOfDraft(draft: Draft): Array<string> {
  if (!draft.attributes.has("padding")) return [];
  const edges = paddingOf(draft.consume("padding"));
  if (edges != null) return paddingClasses(edges);
  draft.refuse("a dynamic or negative padding");
  return [];
}

function stretchOf(context: Context, isContentBox: boolean): Array<string> {
  if (!isContentBox) return ["w-full"];
  if (context === "column") return ["self-stretch"];
  return context === "stretch" ? [] : ["w-full"];
}

function markContentBox(draft: Draft): void {
  for (const key of [
    "width",
    "height",
    "minwidth",
    "minheight",
    "maxwidth",
    "maxheight",
  ])
    if (draft.attributes.has(key) && draft.literal(key) !== "infinity")
      draft.isContentBox = true;
  const isPadded =
    draft.attributes.has("padding") ||
    draft.kept.some((token) => /^p[xytrblse]?-/.test(utilityOf(token).utility));
  draft.isContentBox &&= isPadded;
}

function widthFillOf(draft: Draft): Array<string> {
  if (draft.isContentBox && draft.context === "native") {
    draft.refuse(
      "a fill with padding around a fixed height in a native parent",
    );
    return [];
  }
  return stretchOf(draft.context, draft.isContentBox);
}

function fillClasses(draft: Draft): Array<string> {
  const classes: Array<string> = [];
  for (const [key, axis] of [
    ["maxwidth", "width"],
    ["maxheight", "height"],
  ] as const) {
    if (draft.literal(key) !== "infinity") continue;
    draft.consume(key);
    if (draft.context === (axis === "width" ? "row" : "column"))
      classes.push("flex-1");
    else if (axis === "width") classes.push(...widthFillOf(draft));
    else draft.refuse(`maxheight="infinity" outside a column`);
    if (axis === "width") draft.hasWidth = true;
  }
  const isSet = (key: string): boolean => draft.attributes.has(key);
  draft.hasWidth ||= isSet("width");
  draft.isWide ||= draft.hasWidth || isSet("minwidth") || isSet("maxwidth");
  draft.isTall ||= isSet("height") || isSet("minheight") || isSet("maxheight");
  return classes;
}

function justifyClasses(
  draft: Draft,
  cross: string | undefined,
): Array<string> {
  const frame = draft.attributes.has("framealignment")
    ? draft.consume("framealignment")
    : "center";
  const placed = typeof frame === "string" ? FRAME_ALIGNMENTS[frame] : null;
  if (placed == null) {
    draft.refuse("a dynamic or baseline frame alignment");
    return [];
  }
  const { isColumn, isWide, isTall } = draft;
  const main = isColumn ? placed.vertical : placed.horizontal;
  const across = isColumn ? placed.horizontal : placed.vertical;
  if (across !== cross && (isColumn ? isWide : isTall))
    draft.refuse("a frame alignment that differs from the stack's alignment");
  return main !== "start" && (isColumn ? isTall : isWide)
    ? [`justify-${main}`]
    : [];
}

function hugClasses(draft: Draft): Array<string> {
  if (draft.hasWidth) return [];
  if (draft.context !== "stretch") return ["w-fit"];
  if (draft.alignment === "center") return ["w-fit", "mx-auto"];
  if (draft.alignment === "trailing") return ["w-fit", "ms-auto"];
  return ["w-fit"];
}

function convert(
  element: AST.RegularElement,
  name: Stack,
  context: Context,
): Conversion {
  const draft = new Draft(element, name, context);
  readClasses(draft);
  checkAttributes(draft);
  const cross = crossOf(draft);
  const gap = gapClasses(draft);
  const padding = paddingOfDraft(draft);
  markContentBox(draft);
  const fill = fillClasses(draft);
  const justify = justifyClasses(draft, cross);
  const { conversion } = draft;
  conversion.leading.push(
    ...(draft.isColumn ? ["flex", "flex-col"] : ["flex"]),
    `items-${cross ?? "center"}`,
    ...justify,
    ...gap,
    ...fill,
  );
  conversion.hug.push(...hugClasses(draft));
  conversion.isContentBox = draft.isContentBox;
  conversion.trailing.push(
    ...(draft.isContentBox ? ["box-content"] : []),
    ...padding,
    ...draft.kept,
  );
  conversion.hasWidth = draft.hasWidth;
  return conversion;
}

function fragmentsOf(node: AST.Fragment["nodes"][number]): Array<AST.Fragment> {
  switch (node.type) {
    case "IfBlock": {
      return [node.consequent, node.alternate].filter((part) => part != null);
    }
    case "EachBlock": {
      return [node.body, node.fallback].filter((part) => part != null);
    }
    case "KeyBlock": {
      return [node.fragment];
    }
    case "AwaitBlock": {
      return [node.pending, node.then, node.catch].filter(
        (part) => part != null,
      );
    }
    default: {
      return [];
    }
  }
}

function hasOpaqueChild(fragment: AST.Fragment): boolean {
  return fragment.nodes.some(
    (node) =>
      OPAQUE.has(node.type) ||
      fragmentsOf(node).some((inner) => hasOpaqueChild(inner)),
  );
}

function childElements(fragment: AST.Fragment): Array<AST.RegularElement> {
  const found: Array<AST.RegularElement> = [];
  for (const node of fragment.nodes) {
    if (node.type === "RegularElement") found.push(node);
    for (const inner of fragmentsOf(node)) found.push(...childElements(inner));
  }
  return found;
}

type Decisions = ReadonlyMap<AST.RegularElement, Conversion>;

function isFlexible(
  element: AST.RegularElement,
  decisions: Decisions,
): boolean {
  if (decisions.has(element))
    return (
      decisions.get(element)?.reason != null &&
      childElements(element.fragment).some((child) =>
        isFlexible(child, decisions),
      )
    );
  if (FLEXIBLE.has(element.name)) return true;
  if (element.name === "img") return attributeOf(element, "fit") != null;
  if (
    childElements(element.fragment).some(
      (child) => BOXES.has(child.name) && !isSized(child),
    )
  )
    return true;
  const variant = attributeOf(element, "variant");
  return (
    element.name === "select" && variant != null && valueOf(variant) !== "menu"
  );
}

function classesOf(element: AST.RegularElement): Array<string> | null {
  const attribute = attributeOf(element, "class");
  const value = attribute == null ? "" : valueOf(attribute);
  return typeof value === "string"
    ? value.split(/\s+/).filter((token) => token !== "")
    : null;
}

function isSpacer(element: AST.RegularElement): boolean {
  const classes = classesOf(element) ?? [];
  return (
    element.fragment.nodes.length === 0 &&
    (classes.includes("flex-1") || classes.includes("grow"))
  );
}

function isSized(element: AST.RegularElement): boolean {
  return (
    classesOf(element)?.some(
      (token) =>
        token === "absolute" ||
        token === "fixed" ||
        /^(?:w|size)-(?!full|screen|auto)/.test(token),
    ) ?? false
  );
}

function boxBlockerOf(
  element: AST.RegularElement,
  parent: AST.RegularElement,
): string | undefined {
  if (isSpacer(element))
    return parent.name === "vstack"
      ? "a flex-1 spacer, which needs the column's height"
      : undefined;
  return isSized(element)
    ? undefined
    : `a <${element.name}> child, which fills a stack but not a div`;
}

function blockerOf(
  element: AST.RegularElement,
  parent: AST.RegularElement,
  decisions: Decisions,
): string | undefined {
  if (BOXES.has(element.name)) return boxBlockerOf(element, parent);
  const placed = element.attributes.filter(
    (attribute): attribute is AST.Attribute =>
      attribute.type === "Attribute" && STACK_PLACED.has(attribute.name),
  );
  const isSizedShape =
    SHAPES.has(element.name) &&
    placed.length === 2 &&
    placed.every(({ name }) => name === "width" || name === "height");
  if (isSizedShape) return undefined;
  const [first] = placed;
  if (first != null)
    return `a <${element.name}> child with ${first.name}, which a div places differently`;
  return isFlexible(element, decisions)
    ? `a <${element.name}> child, which fills a stack but not a div`
    : undefined;
}

function decide(
  root: AST.Root,
  refused: ReadonlyMap<AST.RegularElement, string>,
): Map<AST.RegularElement, Conversion> {
  const decisions = new Map<AST.RegularElement, Conversion>();
  const visitElement = (element: AST.RegularElement, context: Context) => {
    if (element.name !== "vstack" && element.name !== "hstack")
      return contextOf(element);
    const conversion = convert(element, element.name, context);
    conversion.reason = refused.get(element) ?? conversion.reason;
    decisions.set(element, conversion);
    if (conversion.reason != null) return "native";
    return element.name === "vstack" ? "column" : "row";
  };
  const visit = (node: unknown, context: Context): void => {
    if (node == null || typeof node !== "object") return;
    if (Array.isArray(node)) {
      for (const child of node) visit(child, context);
      return;
    }
    const { type } = node as { type?: unknown };
    if (type === "RegularElement") {
      const element = node as AST.RegularElement;
      visit(element.fragment, visitElement(element, context));
      return;
    }
    const isUnknown = type === "Component" || type === "SnippetBlock";
    for (const [key, value] of Object.entries(node))
      if (key !== "metadata" && key !== "attributes")
        visit(value, isUnknown ? "stretch" : context);
  };
  visit(root.fragment, "stretch");
  return decisions;
}

function refusals(
  decisions: Decisions,
  refused: Map<AST.RegularElement, string>,
): void {
  for (const [element, conversion] of decisions) {
    if (conversion.reason != null) {
      refused.set(element, conversion.reason);
      continue;
    }
    if (hasOpaqueChild(element.fragment))
      refused.set(
        element,
        "a component or snippet child, whose layout it can't see",
      );
    for (const child of childElements(element.fragment)) {
      if (decisions.get(child)?.reason === null) continue;
      const blocker = blockerOf(child, element, decisions);
      if (blocker != null) refused.set(element, blocker);
    }
  }
}

function settle(root: AST.Root, page: string): Decisions {
  const refused = new Map<AST.RegularElement, string>();
  let decisions = decide(root, refused);
  for (const element of decisions.keys())
    if (element.name === page)
      refused.set(element, `the catalog page that shows <${page}>`);
  let isSettled = false;
  while (!isSettled) {
    refusals(decisions, refused);
    const next = decide(root, refused);
    const previous = decisions;
    isSettled = [...next].every(
      ([element, { reason }]) => reason === previous.get(element)?.reason,
    );
    decisions = next;
  }
  return decisions;
}

function isGreedy(element: AST.RegularElement, decisions: Decisions): boolean {
  const conversion = decisions.get(element);
  if (conversion == null) return false;
  if (conversion.hasWidth)
    return ["w-full", "flex-1", "self-stretch"].some((token) =>
      conversion.leading.includes(token),
    );
  return childElements(element.fragment).some(
    (child) =>
      (element.name === "hstack" && BOXES.has(child.name) && isSpacer(child)) ||
      (decisions.get(child)?.reason === null && isGreedy(child, decisions)),
  );
}

function sizingOf(
  element: AST.RegularElement,
  conversion: Conversion,
  decisions: Decisions,
): Array<string> {
  if (conversion.hasWidth) return [];
  if (!isGreedy(element, decisions)) return conversion.hug;
  if (conversion.context === "row") return ["flex-1"];
  return stretchOf(conversion.context, conversion.isContentBox);
}

function rewrite(
  source: string,
  filename: string,
): { code: string; converted: number; left: Array<string> } {
  const output = new MagicString(source);
  const removeAttribute = (attribute: AST.Attribute): void => {
    let start = attribute.start;
    while (start > 0 && /\s/.test(source[start - 1] ?? "")) start -= 1;
    output.remove(start, attribute.end);
  };
  let converted = 0;
  const left: Array<string> = [];
  const decisions = settle(
    parse(source, { modern: true, filename }),
    path.basename(filename, ".svelte"),
  );
  for (const [element, conversion] of decisions) {
    const { removed, reason } = conversion;
    if (reason != null) {
      const line = source.slice(0, element.start).split("\n").length;
      left.push(`${String(line)} <${element.name}>: ${reason}`);
      continue;
    }
    converted += 1;
    const nameEnd = element.start + 1 + element.name.length;
    output.overwrite(element.start + 1, nameEnd, "div");
    for (const attribute of removed) removeAttribute(attribute);
    const classes = [
      ...conversion.leading,
      ...sizingOf(element, conversion, decisions),
      ...conversion.trailing,
    ];
    output.appendLeft(nameEnd, ` class="${classes.join(" ")}"`);
    const markup = source.slice(element.start, element.end);
    if (markup.endsWith("/>")) {
      let end = element.end - 2;
      while (/\s/.test(source[end - 1] ?? "")) end -= 1;
      output.overwrite(end, element.end, "></div>");
    } else {
      const closing = element.start + markup.lastIndexOf(`</${element.name}`);
      output.overwrite(closing + 2, closing + 2 + element.name.length, "div");
    }
  }
  return { code: output.toString(), converted, left };
}

function filesIn(target: string): Array<string> {
  if (statSync(target).isFile()) return [target];
  return globSync("**/*.svelte", {
    cwd: target,
    exclude: (name) => name === "node_modules" || name === "paraglide",
  }).map((file) => path.join(target, file));
}

const root = process.cwd();
const given = process.argv.slice(2);
const targets =
  given.length > 0
    ? given
    : ["example/src", "template", "documentation", "packages"];
let converted = 0;
const left: Array<string> = [];
for (const target of targets) {
  const files = filesIn(path.resolve(root, target));
  for (const file of files) {
    const source = readFileSync(file, "utf8");
    if (!/<[vh]stack\b/.test(source)) continue;
    const result = rewrite(source, file);
    converted += result.converted;
    for (const line of result.left)
      left.push(`  ${path.relative(root, file)}:${line}\n`);
    if (result.converted > 0) writeFileSync(file, result.code);
  }
}
process.stdout.write(`Converted ${String(converted)} stacks to divs.\n`);
if (left.length > 0)
  process.stdout.write(
    `Left ${String(left.length)} stacks as they are:\n${left.join("")}`,
  );
