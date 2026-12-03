import type { AST } from "svelte/compiler";

const lazyThreshold = 20;

const boxNames = new Set([
  "div",
  "section",
  "header",
  "footer",
  "nav",
  "main",
  "article",
  "aside",
]);
const gridTokens = new Set(["grid", "inline-grid", "flex-wrap"]);

function field(value: unknown, key: string): unknown {
  return value != null && typeof value === "object"
    ? Reflect.get(value, key)
    : undefined;
}

function list(value: unknown): Array<unknown> {
  return Array.isArray(value) ? value : [];
}

function attribute(
  element: AST.RegularElement,
  name: string,
): AST.Attribute | undefined {
  for (const entry of element.attributes) {
    if (entry.type === "Attribute" && entry.name === name) return entry;
  }
  return undefined;
}

function staticText(element: AST.RegularElement, name: string): string {
  const value = attribute(element, name)?.value;
  if (!Array.isArray(value)) return "";
  let text = "";
  for (const part of value) {
    if (part.type === "Text") text += part.data;
  }
  return text;
}

function tokens(element: AST.RegularElement): Array<string> {
  return staticText(element, "class")
    .split(/\s+/)
    .filter((token) => token !== "" && !token.includes(":"));
}

function scrollAxes(element: AST.RegularElement): Set<string> {
  const axes = new Set<string>();
  for (const token of tokens(element)) {
    const match = /^overflow-(?:([xy])-)?(?:auto|scroll)$/.exec(token);
    if (match == null) continue;
    if (match[1] !== "y") axes.add("x");
    if (match[1] !== "x") axes.add("y");
  }
  for (const declaration of staticText(element, "style").split(";")) {
    const [property = "", value = ""] = declaration
      .split(":")
      .map((part) => part.trim().toLowerCase());
    if (value !== "auto" && value !== "scroll") continue;
    if (property === "overflow" || property === "overflow-x") axes.add("x");
    if (property === "overflow" || property === "overflow-y") axes.add("y");
  }
  return axes;
}

function literalLength(value: unknown): number | undefined {
  if (field(value, "type") !== "ObjectExpression") return undefined;
  const properties = list(field(value, "properties"));
  for (const property of properties) {
    const key = field(property, "key");
    const length = field(field(property, "value"), "value");
    const isLength =
      field(key, "name") === "length" || field(key, "value") === "length";
    if (typeof length === "number" && isLength) return length;
  }
  return undefined;
}

function resolved(
  expression: unknown,
  constants: ReadonlyMap<string, unknown>,
): unknown {
  const seen = new Set<string>();
  let current = expression;
  while (field(current, "type") === "Identifier") {
    const name = String(field(current, "name"));
    if (seen.has(name) || !constants.has(name)) return undefined;
    seen.add(name);
    current = constants.get(name);
  }
  return current;
}

function boundedLength(expression: unknown): number | undefined {
  switch (field(expression, "type")) {
    case "ArrayExpression": {
      return list(field(expression, "elements")).some(
        (element) => field(element, "type") === "SpreadElement",
      )
        ? undefined
        : list(field(expression, "elements")).length;
    }
    case "ObjectExpression": {
      return literalLength(expression);
    }
    case "CallExpression": {
      const callee = field(expression, "callee");
      const isArrayFrom =
        field(field(callee, "object"), "name") === "Array" &&
        field(field(callee, "property"), "name") === "from";
      return isArrayFrom
        ? literalLength(list(field(expression, "arguments"))[0])
        : undefined;
    }
    default: {
      return undefined;
    }
  }
}

function constantsOf(root: AST.Root): Map<string, unknown> {
  const found = new Map<string, unknown>();
  const statements = [root.module, root.instance].flatMap(
    (script) => script?.content.body ?? [],
  );
  for (const statement of statements) {
    if (statement.type !== "VariableDeclaration" || statement.kind !== "const")
      continue;
    for (const declarator of statement.declarations) {
      if (declarator.id.type === "Identifier")
        found.set(declarator.id.name, declarator.init);
    }
  }
  return found;
}

function isLongEach(
  node: AST.BaseNode,
  constants: ReadonlyMap<string, unknown>,
): boolean {
  if (node.type !== "EachBlock") return false;
  const length = boundedLength(resolved(field(node, "expression"), constants));
  return length == null || length > lazyThreshold;
}

function isRegularElement(value: unknown): value is AST.RegularElement {
  return field(value, "type") === "RegularElement";
}

function isInferredLazy(
  element: AST.RegularElement,
  constants: ReadonlyMap<string, unknown>,
): boolean {
  return (
    boxNames.has(element.name) &&
    attribute(element, "lazy") == null &&
    scrollAxes(element).size === 1 &&
    tokens(element).every((token) => !gridTokens.has(token)) &&
    element.fragment.nodes.some((node) => isLongEach(node, constants))
  );
}

export function lazyScrollers(root: AST.Root): Array<number> {
  const constants = constantsOf(root);
  const found: Array<number> = [];
  const visit = (value: unknown): void => {
    if (value == null || typeof value !== "object") return;
    if (Array.isArray(value)) {
      for (const child of value) visit(child);
      return;
    }
    if (isRegularElement(value) && isInferredLazy(value, constants))
      found.push(value.start + 1 + value.name.length);
    for (const [key, child] of Object.entries(value)) {
      if (key !== "loc" && key !== "metadata") visit(child);
    }
  };
  visit(root.fragment);
  return found;
}
