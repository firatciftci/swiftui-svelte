import type MagicString from "magic-string";
import type { AST } from "svelte/compiler";
import { binaryOperators, mathFunctions } from "./signals-ir.ts";

type Node = {
  type: string;
  start: number;
  end: number;
  [key: string]: unknown;
};

type Kind = "drag" | "scroll";

type Source = { name: string; kind: Kind; call: Node; isLive: boolean };

type Derived = {
  statement: Node;
  expression: Node | null;
  body: Node;
  isAssigned: boolean;
};

class Failure extends Error {
  readonly reason: string;

  constructor(reason: string) {
    super(reason);
    this.reason = reason;
  }
}

type Lowered = {
  ir: unknown;
  sources: Array<string>;
  params: Array<string>;
  isFallible: boolean;
};

type Site =
  | { kind: "script" }
  | { kind: "text" }
  | { kind: "block"; block: string }
  | { kind: "attach"; expression: Node }
  | {
      kind: "attribute";
      element: Node;
      attribute: Node;
      isComponent: boolean;
      failure?: string;
    };

type Reference = {
  name: string;
  node: Node;
  ancestors: Array<Node>;
  site: Site;
};

export type Warning = { offset: number; message: string };

export const signalsModule = "@sveltenative/swiftui/signals";
const environmentModule = "@sveltenative/swiftui/env";
const boundHelper = "__sveltenativeBound";
const placedHelper = "__sveltenativePlaced";

const channels: Readonly<Record<Kind, ReadonlySet<string>>> = {
  drag: new Set([
    "active",
    ...["translation", "location", "start", "velocity", "predictedEnd"].flatMap(
      (name) => [name, `${name}.x`, `${name}.y`],
    ),
  ]),
  scroll: new Set([
    "active",
    "x",
    "y",
    "width",
    "height",
    "contentWidth",
    "contentHeight",
  ]),
};

const environmentKeys = new Set([
  "keyboardHeight",
  "viewportWidth",
  "viewportHeight",
  "fontScale",
  "pixelRatio",
  "reduceMotion",
  "layoutDirection",
  "colorScheme",
  "safeAreaInsets.top",
  "safeAreaInsets.bottom",
  "safeAreaInsets.leading",
  "safeAreaInsets.trailing",
]);

const resolvedInJavaScript = new Set([
  "class",
  "style",
  "disabled",
  "container",
  "transition",
  "in",
  "out",
  "listens",
  "signals",
]);

const unaryOperators: Readonly<Record<string, string>> = {
  "-": "neg",
  "+": "pos",
  "!": "!",
};

const typeWrappers = new Set([
  "TSAsExpression",
  "TSNonNullExpression",
  "TSSatisfiesExpression",
  "TSTypeAssertion",
]);

const functionTypes = new Set([
  "ArrowFunctionExpression",
  "FunctionExpression",
  "FunctionDeclaration",
]);

const declarationTypes = new Set(["FunctionDeclaration", "ClassDeclaration"]);

const skippedKeys = new Set([
  "loc",
  "metadata",
  "name_loc",
  "typeAnnotation",
  "returnType",
  "typeParameters",
  "typeArguments",
  "superTypeParameters",
  "implements",
]);

const reactiveRunes = new Set([
  "$effect",
  "$effect.pre",
  "$inspect",
  "$inspect.trace",
]);

const signs = new Set(["-", "+"]);

const mathConstants = new Set([
  "E",
  "LN10",
  "LN2",
  "LOG10E",
  "LOG2E",
  "PI",
  "SQRT1_2",
  "SQRT2",
]);

const notConstant = Symbol("not constant");

function isNode(value: unknown): value is Node {
  return (
    typeof value === "object" &&
    value != null &&
    typeof Reflect.get(value, "type") === "string" &&
    typeof Reflect.get(value, "start") === "number"
  );
}

function field(node: Node, key: string): Node | null {
  const value = node[key];
  return isNode(value) ? value : null;
}

function fields(node: Node, key: string): Array<Node> {
  const value = node[key];
  return Array.isArray(value) ? value.filter((item) => isNode(item)) : [];
}

function part(node: object, key: string): Node | null {
  const value: unknown = Reflect.get(node, key);
  return typeof value === "object" &&
    value != null &&
    Array.isArray(Reflect.get(value, "nodes"))
    ? { type: "Fragment", start: 0, end: 0, nodes: Reflect.get(value, "nodes") }
    : null;
}

function nameOf(node: Node | null): string | null {
  return node?.type === "Identifier" && typeof node.name === "string"
    ? node.name
    : null;
}

function unwrap(node: Node): Node {
  let current = node;
  while (typeWrappers.has(current.type)) {
    const inner = field(current, "expression");
    if (inner == null) break;
    current = inner;
  }
  return current;
}

function calleeName(call: Node): string | null {
  const callee = unwrap(field(call, "callee") ?? call);
  if (callee.type !== "MemberExpression") return nameOf(callee);
  const object = nameOf(field(callee, "object"));
  const property = nameOf(field(callee, "property"));
  return object == null || property == null ? null : `${object}.${property}`;
}

function patternNames(pattern: Node | null, names: Set<string>): Set<string> {
  if (pattern == null) return names;
  switch (pattern.type) {
    case "Identifier": {
      names.add(String(pattern.name));
      break;
    }
    case "ObjectPattern": {
      for (const property of fields(pattern, "properties"))
        patternNames(
          field(
            property,
            property.type === "RestElement" ? "argument" : "value",
          ),
          names,
        );
      break;
    }
    case "ArrayPattern": {
      for (const element of fields(pattern, "elements"))
        patternNames(element, names);
      break;
    }
    case "AssignmentPattern": {
      patternNames(field(pattern, "left"), names);
      break;
    }
    case "RestElement": {
      patternNames(field(pattern, "argument"), names);
      break;
    }
  }
  return names;
}

function blockNames(statements: Array<Node>): Set<string> {
  const names = new Set<string>();
  for (const statement of statements) {
    if (statement.type === "VariableDeclaration") {
      for (const declarator of fields(statement, "declarations"))
        patternNames(field(declarator, "id"), names);
      continue;
    }
    const name = nameOf(field(statement, "id"));
    if (name != null && declarationTypes.has(statement.type)) names.add(name);
  }
  return names;
}

function extend(
  shadow: ReadonlySet<string>,
  names: ReadonlySet<string>,
): ReadonlySet<string> {
  if (names.size === 0) return shadow;
  const merged = new Set(shadow);
  for (const name of names) merged.add(name);
  return merged;
}

type Visit = (
  identifier: Node,
  ancestors: Array<Node>,
  shadow: ReadonlySet<string>,
) => void;

type Walker = {
  node: Node;
  inside: Array<Node>;
  shadow: ReadonlySet<string>;
  visit: Visit;
  into: (child: Node | null, scope?: ReadonlySet<string>) => void;
};

function walkFunction({ node, inside, shadow, visit, into }: Walker): void {
  const names = new Set<string>();
  for (const param of fields(node, "params")) patternNames(param, names);
  const own = nameOf(field(node, "id"));
  if (own != null && node.type !== "FunctionDeclaration") names.add(own);
  const scope = extend(shadow, names);
  for (const param of fields(node, "params"))
    walkPatternDefaults(param, inside, scope, visit);
  into(field(node, "body"), scope);
}

function walkBlock({ node, shadow, into }: Walker): void {
  const body = fields(node, "body");
  const scope =
    node.type === "Program" ? shadow : extend(shadow, blockNames(body));
  for (const statement of body) into(statement, scope);
}

function walkLoop({ node, shadow, into }: Walker): void {
  const init = field(node, node.type === "ForStatement" ? "init" : "left");
  const scope =
    init?.type === "VariableDeclaration"
      ? extend(shadow, blockNames([init]))
      : shadow;
  for (const key of ["init", "left", "test", "update", "right", "body"])
    into(field(node, key), scope);
}

function walkProperty({ node, into }: Walker): void {
  if (node.computed === true) into(field(node, "key"));
  into(field(node, "value"));
}

function walkClass({ node, into }: Walker): void {
  into(field(node, "superClass"));
  into(field(node, "body"));
}

function skip(): void {}

const walkers = new Map<string, (walker: Walker) => void>([
  [
    "Identifier",
    ({ node, inside, shadow, visit }) => {
      visit(node, inside.slice(0, -1), shadow);
    },
  ],
  ["ImportDeclaration", skip],
  ["BreakStatement", skip],
  ["ContinueStatement", skip],
  [
    "LabeledStatement",
    ({ node, into }) => {
      into(field(node, "body"));
    },
  ],
  [
    "MemberExpression",
    ({ node, into }) => {
      into(field(node, "object"));
      if (node.computed === true) into(field(node, "property"));
    },
  ],
  ["Property", walkProperty],
  ["PropertyDefinition", walkProperty],
  ["MethodDefinition", walkProperty],
  [
    "VariableDeclarator",
    ({ node, inside, shadow, visit, into }) => {
      walkPatternDefaults(field(node, "id"), inside, shadow, visit);
      into(field(node, "init"));
    },
  ],
  ["ArrowFunctionExpression", walkFunction],
  ["FunctionExpression", walkFunction],
  ["FunctionDeclaration", walkFunction],
  ["BlockStatement", walkBlock],
  ["Program", walkBlock],
  ["StaticBlock", walkBlock],
  ["ForStatement", walkLoop],
  ["ForInStatement", walkLoop],
  ["ForOfStatement", walkLoop],
  [
    "CatchClause",
    ({ node, shadow, into }) => {
      into(
        field(node, "body"),
        extend(shadow, patternNames(field(node, "param"), new Set())),
      );
    },
  ],
  ["ClassDeclaration", walkClass],
  ["ClassExpression", walkClass],
]);

function walkChildren({ node, into }: Walker): void {
  if (node.type.startsWith("TS") && !typeWrappers.has(node.type)) return;
  for (const [key, value] of Object.entries(node)) {
    if (skippedKeys.has(key)) continue;
    const children: Array<unknown> = Array.isArray(value) ? value : [value];
    for (const child of children) if (isNode(child)) into(child);
  }
}

function walk(
  node: Node,
  ancestors: Array<Node>,
  shadow: ReadonlySet<string>,
  visit: Visit,
): void {
  const inside = [...ancestors, node];
  const into = (child: Node | null, scope = shadow): void => {
    if (child != null) walk(child, inside, scope, visit);
  };
  (walkers.get(node.type) ?? walkChildren)({
    node,
    inside,
    shadow,
    visit,
    into,
  });
}

function walkPatternDefaults(
  pattern: Node | null,
  ancestors: Array<Node>,
  shadow: ReadonlySet<string>,
  visit: Visit,
): void {
  if (pattern == null) return;
  const inside = [...ancestors, pattern];
  const into = (child: Node | null): void => {
    walkPatternDefaults(child, inside, shadow, visit);
  };
  switch (pattern.type) {
    case "AssignmentPattern": {
      into(field(pattern, "left"));
      walk(field(pattern, "right") ?? pattern, inside, shadow, visit);
      return;
    }
    case "ObjectPattern": {
      for (const property of fields(pattern, "properties")) {
        if (property.computed === true)
          walk(field(property, "key") ?? property, inside, shadow, visit);
        into(
          field(
            property,
            property.type === "RestElement" ? "argument" : "value",
          ),
        );
      }
      return;
    }
    case "ArrayPattern": {
      for (const element of fields(pattern, "elements")) into(element);
      return;
    }
    case "RestElement": {
      into(field(pattern, "argument"));
    }
  }
}

type Expressions = (
  expression: Node,
  site: Site,
  ancestors: Array<Node>,
  shadow: ReadonlySet<string>,
) => void;

type TemplateWalker = {
  node: Node;
  shadow: ReadonlySet<string>;
  fragment: (child: Node | null, scope?: ReadonlySet<string>) => void;
  expression: (key: string, site: Site, scope?: ReadonlySet<string>) => void;
  defaults: (
    pattern: Node | null,
    site: Site,
    scope: ReadonlySet<string>,
  ) => void;
};

const textSite: Site = { kind: "text" };

function fragmentNames(nodes: Array<Node>): Set<string> {
  const names = new Set<string>();
  for (const item of nodes) {
    const declaration = field(item, "declaration");
    if (declaration != null)
      for (const name of blockNames([declaration])) names.add(name);
    const snippet =
      item.type === "SnippetBlock" ? nameOf(field(item, "expression")) : null;
    if (snippet != null) names.add(snippet);
  }
  return names;
}

function templateTag(key: string): (walker: TemplateWalker) => void {
  return ({ expression }) => {
    expression(key, textSite);
  };
}

function patternDefaults(
  pattern: Node | null,
  found: Array<Node>,
): Array<Node> {
  if (pattern == null) return found;
  switch (pattern.type) {
    case "AssignmentPattern": {
      const right = field(pattern, "right");
      if (right != null) found.push(right);
      patternDefaults(field(pattern, "left"), found);
      break;
    }
    case "ObjectPattern": {
      for (const property of fields(pattern, "properties")) {
        const key = field(property, "key");
        if (key != null && property.computed === true) found.push(key);
        patternDefaults(
          field(
            property,
            property.type === "RestElement" ? "argument" : "value",
          ),
          found,
        );
      }
      break;
    }
    case "ArrayPattern": {
      for (const element of fields(pattern, "elements"))
        patternDefaults(element, found);
      break;
    }
    case "RestElement": {
      patternDefaults(field(pattern, "argument"), found);
    }
  }
  return found;
}

function walkEach({
  node,
  shadow,
  fragment,
  expression,
  defaults,
}: TemplateWalker): void {
  const site: Site = { kind: "block", block: "{#each}" };
  expression("expression", site);
  const context = field(node, "context");
  const names = patternNames(context, new Set());
  if (typeof node.index === "string") names.add(node.index);
  const scope = extend(shadow, names);
  defaults(context, site, scope);
  expression("key", site, scope);
  fragment(part(node, "body"), scope);
  fragment(part(node, "fallback"));
}

function walkAwait({
  node,
  shadow,
  fragment,
  expression,
  defaults,
}: TemplateWalker): void {
  const scoped = (key: string): ReadonlySet<string> =>
    extend(shadow, patternNames(field(node, key), new Set()));
  const site: Site = { kind: "block", block: "{#await}" };
  expression("expression", site);
  defaults(field(node, "value"), site, scoped("value"));
  defaults(field(node, "error"), site, scoped("error"));
  fragment(part(node, "pending"));
  fragment(part(node, "then"), scoped("value"));
  fragment(part(node, "catch"), scoped("error"));
}

const templateWalkers = new Map<string, (walker: TemplateWalker) => void>([
  [
    "Fragment",
    ({ node, fragment }) => {
      fragment(node);
    },
  ],
  ["ExpressionTag", templateTag("expression")],
  ["HtmlTag", templateTag("expression")],
  ["RenderTag", templateTag("expression")],
  ["ConstTag", templateTag("declaration")],
  ["DeclarationTag", templateTag("declaration")],
  [
    "IfBlock",
    ({ node, fragment, expression }) => {
      expression("test", { kind: "block", block: "{#if}" });
      fragment(part(node, "consequent"));
      fragment(part(node, "alternate"));
    },
  ],
  [
    "KeyBlock",
    ({ node, fragment, expression }) => {
      expression("expression", { kind: "block", block: "{#key}" });
      fragment(part(node, "fragment"));
    },
  ],
  ["EachBlock", walkEach],
  ["AwaitBlock", walkAwait],
  [
    "SnippetBlock",
    ({ node, shadow, fragment, defaults }) => {
      const names = new Set<string>();
      const parameters = fields(node, "parameters");
      for (const parameter of parameters) patternNames(parameter, names);
      const scope = extend(shadow, names);
      const site: Site = { kind: "block", block: "{#snippet}" };
      for (const parameter of parameters) defaults(parameter, site, scope);
      fragment(part(node, "body"), scope);
    },
  ],
]);

function attributeExpressions(attribute: Node): Array<Node> {
  const direct = field(attribute, "expression");
  if (direct != null) return [direct];
  const { value } = attribute;
  const parts: Array<unknown> = Array.isArray(value) ? value : [value];
  const found: Array<Node> = [];
  for (const item of parts) {
    const inner =
      isNode(item) && item.type === "ExpressionTag"
        ? field(item, "expression")
        : null;
    if (inner != null) found.push(inner);
  }
  return found;
}

function walkElement(
  node: Node,
  inside: Array<Node>,
  shadow: ReadonlySet<string>,
  each: Expressions,
): ReadonlySet<string> {
  const isComponent = node.type !== "RegularElement";
  const names = new Set<string>();
  for (const attribute of fields(node, "attributes")) {
    if (attribute.type === "LetDirective") {
      names.add(String(attribute.name));
      continue;
    }
    if (attribute.type === "AttachTag") {
      const attached = field(attribute, "expression") ?? attribute;
      each(attached, { kind: "attach", expression: attached }, inside, shadow);
      continue;
    }
    const site: Site = {
      kind: "attribute",
      element: node,
      attribute,
      isComponent,
    };
    for (const expression of attributeExpressions(attribute))
      each(expression, site, [...inside, attribute], shadow);
  }
  return extend(shadow, names);
}

function walkTemplate(
  node: Node,
  ancestors: Array<Node>,
  shadow: ReadonlySet<string>,
  each: Expressions,
): void {
  const inside = [...ancestors, node];
  const fragment = (child: Node | null, scope = shadow): void => {
    if (child == null) return;
    const nodes = fields(child, "nodes");
    const inner = extend(scope, fragmentNames(nodes));
    for (const item of nodes) walkTemplate(item, inside, inner, each);
  };
  const expression = (key: string, site: Site, scope = shadow): void => {
    const value = field(node, key);
    if (value != null) each(value, site, inside, scope);
  };
  const defaults = (
    pattern: Node | null,
    site: Site,
    scope: ReadonlySet<string>,
  ): void => {
    for (const value of patternDefaults(pattern, []))
      each(value, site, inside, scope);
  };
  const walker = templateWalkers.get(node.type);
  if (walker != null) {
    walker({ node, shadow, fragment, expression, defaults });
    return;
  }
  if (!Array.isArray(node.attributes)) return;
  fragment(part(node, "fragment"), walkElement(node, inside, shadow, each));
}

function position(content: string, offset: number): string {
  const before = content.slice(0, offset).split("\n");
  return `${String(before.length)}:${String((before.at(-1)?.length ?? 0) + 1)}`;
}

function constant(raw: Node, shadow: ReadonlySet<string>): unknown {
  const node = unwrap(raw);
  switch (node.type) {
    case "Literal": {
      const { value } = node;
      return typeof value === "number" ||
        typeof value === "string" ||
        typeof value === "boolean" ||
        value === null
        ? value
        : notConstant;
    }
    case "Identifier": {
      return node.name === "undefined" && !shadow.has("undefined")
        ? null
        : notConstant;
    }
    case "UnaryExpression": {
      const value = constant(field(node, "argument") ?? node, shadow);
      if (typeof value !== "number" || !signs.has(String(node.operator)))
        return notConstant;
      if (node.operator === "+") return value;
      return value === 0 ? ["neg", 0] : -value;
    }
    case "MemberExpression": {
      const object = nameOf(field(node, "object"));
      const property = nameOf(field(node, "property"));
      return object === "Math" &&
        property != null &&
        node.computed !== true &&
        !shadow.has("Math") &&
        mathConstants.has(property)
        ? Reflect.get(Math, property)
        : notConstant;
    }
    case "ArrayExpression": {
      return constantArray(node, shadow);
    }
  }
  return notConstant;
}

function constantArray(node: Node, shadow: ReadonlySet<string>): unknown {
  const elements = fields(node, "elements");
  if (elements.length !== (node.elements as Array<unknown>).length)
    return notConstant;
  const items: Array<unknown> = ["arr"];
  for (const element of elements) {
    const value = constant(element, shadow);
    if (value === notConstant) return notConstant;
    items.push(value);
  }
  return items;
}

const textEnvironmentKeys = new Set(["colorScheme", "layoutDirection"]);

function isText(ir: unknown): boolean {
  if (typeof ir === "string") return true;
  return (
    Array.isArray(ir) && ir[0] === "e" && textEnvironmentKeys.has(String(ir[1]))
  );
}

function describe(node: Node): string {
  const names: Readonly<Record<string, string>> = {
    AssignmentExpression: "an assignment",
    UpdateExpression: "an increment or a decrement",
    AwaitExpression: "await",
    NewExpression: "new",
    SequenceExpression: "a comma expression",
    ChainExpression: "optional chaining",
    TaggedTemplateExpression: "a tagged template",
    TemplateLiteral: "a template string",
    Identifier: String(node.name),
    ThisExpression: "this",
  };
  return names[node.type] ?? `a ${node.type}`;
}

function propertyKey(property: Node): string | null {
  const key = field(property, "key");
  if (key == null || property.computed === true || property.type !== "Property")
    return null;
  if (key.type === "Identifier") return String(key.name);
  return typeof key.value === "string" ? key.value : null;
}

class Placement {
  readonly content: string;
  readonly code: MagicString;
  readonly locals = new Map<string, string>();
  environment: string | null = null;
  readonly sources = new Map<string, Source>();
  readonly deriveds = new Map<string, Derived>();
  readonly lazy = new Set<string>();
  readonly functions = new Map<string, Node>();
  readonly lowered = new Map<string, Lowered | Failure>();
  readonly touches = new Map<string, Set<string>>();
  readonly emitted = new Set<string>();
  readonly references: Array<Reference> = [];
  readonly warnings: Array<Warning> = [];
  readonly helpers = new Set<string>();

  constructor(content: string, code: MagicString) {
    this.content = content;
    this.code = code;
  }

  text(node: Node): string {
    return this.content.slice(node.start, node.end);
  }

  isTime(name: string): boolean {
    return this.locals.get(name) === "time";
  }

  isSignal(name: string): boolean {
    return (
      this.sources.has(name) ||
      this.isTime(name) ||
      (this.deriveds.has(name) && this.touchesOf(name).size > 0)
    );
  }

  touchesOf(name: string, visiting = new Set<string>()): Set<string> {
    const known = this.touches.get(name);
    if (known != null) return known;
    const found = new Set<string>();
    if (this.sources.has(name)) found.add(name);
    else if (this.isTime(name)) found.add("time");
    const derived = this.deriveds.get(name);
    if (derived == null) {
      this.touches.set(name, found);
      return found;
    }
    if (visiting.has(name)) return found;
    visiting.add(name);
    walk(derived.body, [], new Set(), (identifier, _ancestors, shadow) => {
      const other = String(identifier.name);
      if (other === name || shadow.has(other) || !this.isKnown(other)) return;
      for (const item of this.touchesOf(other, visiting)) found.add(item);
    });
    visiting.delete(name);
    this.touches.set(name, found);
    return found;
  }

  isKnown(name: string): boolean {
    return (
      this.sources.has(name) || this.isTime(name) || this.deriveds.has(name)
    );
  }

  isNative(node: Node, shadow: ReadonlySet<string>): boolean {
    let isFound = false;
    walk(node, [], shadow, (identifier, ancestors, scope) => {
      const name = String(identifier.name);
      if (scope.has(name)) return;
      if (this.isSignal(name)) isFound = true;
      if (
        name === this.environment &&
        this.environmentKey(identifier, ancestors) != null
      )
        isFound = true;
    });
    return isFound;
  }

  hasSignal(node: Node, shadow: ReadonlySet<string>): boolean {
    let isFound = false;
    walk(node, [], shadow, (identifier, _ancestors, scope) => {
      const name = String(identifier.name);
      if (!scope.has(name) && this.isSignal(name)) isFound = true;
    });
    return isFound;
  }

  environmentKey(identifier: Node, ancestors: Array<Node>): string | null {
    const path: Array<string> = [];
    let child = identifier;
    for (const parent of ancestors.toReversed()) {
      if (
        parent.computed === true ||
        parent.type !== "MemberExpression" ||
        field(parent, "object") !== child
      )
        break;
      path.push(String(nameOf(field(parent, "property"))));
      child = parent;
    }
    for (let length = path.length; length > 0; length--) {
      const key = path.slice(0, length).join(".");
      if (environmentKeys.has(key)) return key;
    }
    return null;
  }

  lowerDerived(name: string, visiting = new Set<string>()): Lowered | Failure {
    const known = this.lowered.get(name);
    if (known != null) return known;
    const result = this.lowerFresh(name, visiting);
    this.lowered.set(name, result);
    return result;
  }

  lowerFresh(name: string, visiting: Set<string>): Lowered | Failure {
    const derived = this.deriveds.get(name);
    if (derived == null || visiting.has(name))
      return new Failure(`${name} depends on itself`);
    if (derived.isAssigned)
      return new Failure(
        `the code assigns to ${name}, and only JavaScript can apply that assignment`,
      );
    if (derived.expression == null)
      return new Failure(
        `${name} uses $derived.by with a function body, and only a single expression can run natively`,
      );
    visiting.add(name);
    const result = this.lower(derived.expression, new Set(), visiting);
    visiting.delete(name);
    return result;
  }

  lower(
    expression: Node,
    shadow: ReadonlySet<string>,
    visiting = new Set<string>(),
  ): Lowered | Failure {
    const lowered: Lowered = {
      ir: null,
      sources: [],
      params: [],
      isFallible: false,
    };
    try {
      lowered.ir = new Lowering(this, shadow, lowered, visiting).node(
        expression,
      );
      return lowered;
    } catch (error) {
      if (error instanceof Failure) return error;
      throw error;
    }
  }

  bound(lowered: Lowered): string {
    this.helpers.add(boundHelper);
    return `${boundHelper}(${JSON.stringify(lowered.ir)}, [${lowered.sources.join(", ")}], [${lowered.params.join(", ")}])`;
  }

  warn(offset: number, message: string): void {
    this.warnings.push({ offset, message });
  }
}

class Lowering {
  readonly placement: Placement;
  readonly shadow: ReadonlySet<string>;
  readonly lowered: Lowered;
  readonly visiting: Set<string>;
  isGuarded = false;

  constructor(
    placement: Placement,
    shadow: ReadonlySet<string>,
    lowered: Lowered,
    visiting: Set<string>,
  ) {
    this.placement = placement;
    this.shadow = shadow;
    this.lowered = lowered;
    this.visiting = visiting;
  }

  guarded(node: Node | null): unknown {
    const wasGuarded = this.isGuarded;
    this.isGuarded = true;
    try {
      return this.child(node);
    } finally {
      this.isGuarded = wasGuarded;
    }
  }

  fallible(isFallible: boolean, text: string): void {
    if (!isFallible) return;
    if (this.isGuarded)
      throw new Failure(`it computes ${text} in a branch that might not run`);
    this.lowered.isFallible = true;
  }

  param(text: string): unknown {
    const index = this.lowered.params.indexOf(text);
    if (index !== -1) return ["p", index];
    this.lowered.params.push(text);
    return ["p", this.lowered.params.length - 1];
  }

  source(name: string): number {
    const index = this.lowered.sources.indexOf(name);
    if (index !== -1) return index;
    this.lowered.sources.push(name);
    return this.lowered.sources.length - 1;
  }

  child(node: Node | null): unknown {
    if (node == null) throw new Failure("it is incomplete");
    return this.node(node);
  }

  node(raw: Node): unknown {
    const node = unwrap(raw);
    if (!this.placement.isNative(node, this.shadow)) {
      const fixed = constant(node, this.shadow);
      if (fixed !== notConstant) return fixed;
      const name = nameOf(node);
      this.fallible(
        name == null ||
          (this.placement.lazy.has(name) && !this.shadow.has(name)),
        this.placement.text(raw),
      );
      return this.param(this.placement.text(raw));
    }
    switch (node.type) {
      case "Identifier": {
        return this.identifier(String(node.name));
      }
      case "MemberExpression": {
        return this.member(node);
      }
      case "BinaryExpression":
      case "LogicalExpression": {
        return this.binary(node);
      }
      case "UnaryExpression": {
        const operator = unaryOperators[String(node.operator)];
        if (operator == null)
          throw new Failure(
            `it uses the ${String(node.operator)} operator, which doesn't run natively`,
          );
        return [operator, this.child(field(node, "argument"))];
      }
      case "ConditionalExpression": {
        return [
          "?",
          this.child(field(node, "test")),
          this.guarded(field(node, "consequent")),
          this.guarded(field(node, "alternate")),
        ];
      }
      case "CallExpression": {
        return this.call(node);
      }
      case "ObjectExpression": {
        return this.object(node);
      }
      case "ArrayExpression": {
        return this.array(node);
      }
    }
    throw new Failure(`it uses ${describe(node)}`);
  }

  identifier(name: string): unknown {
    if (this.placement.deriveds.has(name)) {
      const result = this.placement.lowerDerived(name, this.visiting);
      if (result instanceof Failure) throw result;
      this.fallible(result.isFallible, name);
      this.placement.emitted.add(name);
      return this.param(`__sveltenativeDerived_${name}`);
    }
    const source = this.placement.sources.get(name);
    const example = source?.kind === "drag" ? "translation.x" : "y";
    throw new Failure(
      source == null
        ? `it uses ${name} itself, and only its fields can run natively`
        : `it uses ${name} itself, and only its fields, such as ${name}.${example}, can run natively`,
    );
  }

  binary(node: Node): unknown {
    const operator = String(node.operator);
    if (!binaryOperators.has(operator))
      throw new Failure(
        operator === "==" || operator === "!="
          ? `it compares with ${operator}, and only === and !== run natively`
          : `it uses the ${operator} operator, which doesn't run natively`,
      );
    const left = this.child(field(node, "left"));
    const right =
      node.type === "LogicalExpression"
        ? this.guarded(field(node, "right"))
        : this.child(field(node, "right"));
    if (operator === "+" && isText(left) !== isText(right))
      throw new Failure(
        "it joins text and a value with +, and numbers turn into text differently on each platform",
      );
    return [operator, left, right];
  }

  object(node: Node): unknown {
    const entries: Array<unknown> = ["obj"];
    for (const property of fields(node, "properties")) {
      const key = propertyKey(property);
      if (key == null)
        throw new Failure(
          "it builds an object with a spread or a computed key",
        );
      entries.push(key, this.child(field(property, "value")));
    }
    return entries;
  }

  array(node: Node): unknown {
    const elements = fields(node, "elements");
    if (
      elements.length !== (node.elements as Array<unknown>).length ||
      elements.some((element) => element.type === "SpreadElement")
    )
      throw new Failure("it builds an array with a spread or a hole");
    return ["arr", ...elements.map((element) => this.node(element))];
  }

  member(node: Node): unknown {
    const path: Array<string> = [];
    let current: Node = node;
    while (current.type === "MemberExpression") {
      const property = field(current, "property");
      if (property == null || current.computed === true)
        throw new Failure("it reads a field with a computed key");
      path.unshift(String(nameOf(property) ?? property.value));
      current = unwrap(field(current, "object") ?? current);
    }
    const root = nameOf(current);
    if (root == null || this.shadow.has(root))
      throw new Failure(`it uses ${describe(current)}`);
    return this.channel(root, path.join("."));
  }

  channel(root: string, channel: string): unknown {
    const source = this.placement.sources.get(root);
    if (source != null) {
      if (!channels[source.kind].has(channel))
        throw new Failure(
          `a ${source.kind} signal has no field named ${channel}`,
        );
      return ["s", this.source(root), channel];
    }
    if (this.placement.isTime(root)) {
      if (channel !== "seconds")
        throw new Failure(`time has no field named ${channel}`);
      return ["t"];
    }
    if (root === this.placement.environment && environmentKeys.has(channel))
      return ["e", channel];
    throw new Failure(
      `it reads ${root}.${channel}, which doesn't run natively`,
    );
  }

  call(node: Node): unknown {
    const args = fields(node, "arguments");
    if (args.some((arg) => arg.type === "SpreadElement"))
      throw new Failure("it spreads arguments into a call");
    const callee = calleeName(node);
    const [head = "", method] = callee?.split(".") ?? [];
    const helper = this.shadow.has(head)
      ? null
      : this.placement.locals.get(head);
    const lowered = args.map((arg) => this.node(arg));
    if (helper === "clamp" && method == null) {
      if (args.length !== 3)
        throw new Failure("clamp takes a value, a minimum, and a maximum");
      return ["clamp", ...lowered];
    }
    if (helper === "interpolate" && method == null) {
      if (args.length !== 3 && args.length !== 4)
        throw new Failure(
          "interpolate takes a value, an input range, an output range, and an optional mode",
        );
      return [
        "interpolate",
        ...lowered,
        ...(args.length === 3 ? ["clamp"] : []),
      ];
    }
    if (head === "Math" && method != null && !this.shadow.has("Math"))
      return this.math(method, lowered);
    throw new Failure(
      `it calls ${callee ?? "a function"}(), and only arithmetic, comparisons, Math functions, clamp, and interpolate run natively`,
    );
  }

  math(method: string, lowered: Array<unknown>): unknown {
    const arity = mathFunctions.get(method);
    if (arity === undefined)
      throw new Failure(`it calls Math.${method}, which doesn't run natively`);
    if (arity != null && lowered.length !== arity)
      throw new Failure(
        `it calls Math.${method} with ${String(lowered.length)} arguments instead of ${String(arity)}`,
      );
    return [method, ...lowered];
  }
}

function statements(root: AST.Root): Array<Node> {
  const body: Array<unknown> = root.instance?.content.body ?? [];
  return body.filter((statement) => isNode(statement));
}

function program(root: AST.Root): Node | null {
  const content: unknown = root.instance?.content;
  return isNode(content) ? content : null;
}

function collectImports(placement: Placement, root: AST.Root): void {
  for (const statement of statements(root)) {
    const from = field(statement, "source")?.value;
    if (from !== signalsModule && from !== environmentModule) continue;
    for (const specifier of fields(statement, "specifiers")) {
      if (specifier.type !== "ImportSpecifier") continue;
      const imported = field(specifier, "imported");
      const name = String(nameOf(imported) ?? imported?.value);
      const local = String(nameOf(field(specifier, "local")));
      if (from === signalsModule) placement.locals.set(local, name);
      else if (name === "env") placement.environment = local;
    }
  }
}

function derivedExpression(call: Node): Node | null | undefined {
  const args = fields(call, "arguments");
  const name = calleeName(call);
  if (name === "$derived") return args[0] ?? null;
  if (name !== "$derived.by") return undefined;
  const [body] = args;
  return body?.type === "ArrowFunctionExpression" &&
    body.expression === true &&
    fields(body, "params").length === 0
    ? field(body, "body")
    : null;
}

function collectDeclarator(
  placement: Placement,
  statement: Node,
  declarator: Node,
): void {
  const id = field(declarator, "id");
  const name = nameOf(id);
  const init = field(declarator, "init");
  if (init == null) return;
  const value = unwrap(init);
  const expression =
    value.type === "CallExpression" ? derivedExpression(value) : undefined;
  if (expression !== undefined) patternNames(id, placement.lazy);
  if (name == null) return;
  const isConstant = statement.kind === "const";
  if (isConstant && functionTypes.has(value.type))
    placement.functions.set(name, value);
  if (value.type !== "CallExpression") return;
  const kind = placement.locals.get(calleeName(value) ?? "");
  if (isConstant && (kind === "drag" || kind === "scroll")) {
    placement.sources.set(name, { name, kind, call: value, isLive: false });
    return;
  }
  if (expression !== undefined)
    placement.deriveds.set(name, {
      statement,
      expression,
      body: value,
      isAssigned: false,
    });
}

function collectDeclarations(placement: Placement, root: AST.Root): void {
  for (const statement of statements(root)) {
    const name = nameOf(field(statement, "id"));
    if (name != null && statement.type === "FunctionDeclaration")
      placement.functions.set(name, statement);
    for (const declarator of fields(statement, "declarations"))
      collectDeclarator(placement, statement, declarator);
  }
}

function collectAssignments(placement: Placement, root: AST.Root): void {
  const script = program(root);
  if (script == null) return;
  walk(script, [], new Set(), (identifier, ancestors, shadow) => {
    const parent = ancestors.at(-1);
    const name = String(identifier.name);
    const derived = placement.deriveds.get(name);
    if (derived == null || parent == null || shadow.has(name)) return;
    const target = field(
      parent,
      parent.type === "AssignmentExpression" ? "left" : "argument",
    );
    if (
      target === identifier &&
      (parent.type === "AssignmentExpression" ||
        parent.type === "UpdateExpression")
    )
      derived.isAssigned = true;
  });
}

function isLowerable(attribute: Node, isComponent: boolean): boolean {
  const name = String(attribute.name);
  const { value } = attribute;
  return (
    !isComponent &&
    attribute.type === "Attribute" &&
    (!Array.isArray(value) || value.length === 1) &&
    !name.startsWith("on") &&
    !name.startsWith("data-") &&
    !resolvedInJavaScript.has(name)
  );
}

function replacement(
  placement: Placement,
  expression: Node,
  lowered: Lowered,
): string {
  const single = nameOf(unwrap(expression));
  return single != null &&
    lowered.sources.length === 0 &&
    lowered.params.length === 1 &&
    placement.deriveds.has(single)
    ? `__sveltenativeDerived_${single}`
    : placement.bound(lowered);
}

function hasLoweredAttribute(
  placement: Placement,
  expression: Node,
  site: Extract<Site, { kind: "attribute" }>,
  shadow: ReadonlySet<string>,
): boolean {
  const { attribute } = site;
  if (
    !isLowerable(attribute, site.isComponent) ||
    !placement.hasSignal(expression, shadow)
  )
    return false;
  const lowered = placement.lower(expression, shadow);
  if (lowered instanceof Failure) {
    site.failure = lowered.reason;
    return false;
  }
  const value = replacement(placement, expression, lowered);
  if (placement.content[attribute.start] === "{")
    placement.code.overwrite(
      attribute.start,
      attribute.end,
      `${String(attribute.name)}={${value}}`,
    );
  else placement.code.overwrite(expression.start, expression.end, value);
  return true;
}

function lowerTemplate(placement: Placement, root: AST.Root): void {
  const fragment = part(root, "fragment");
  if (fragment == null) return;
  walkTemplate(
    fragment,
    [],
    new Set(),
    (expression, site, ancestors, shadow) => {
      const isLowered =
        site.kind === "attribute" &&
        hasLoweredAttribute(placement, expression, site, shadow);
      collectReferences(
        placement,
        expression,
        site,
        ancestors,
        shadow,
        isLowered,
      );
    },
  );
}

function collectReferences(
  placement: Placement,
  expression: Node,
  site: Site,
  ancestors: Array<Node>,
  shadow: ReadonlySet<string>,
  isLowered: boolean,
): void {
  walk(expression, ancestors, shadow, (identifier, path, scope) => {
    const name = String(identifier.name);
    if (scope.has(name)) return;
    if (
      placement.functions.has(name) ||
      (!isLowered && placement.isSignal(name))
    )
      placement.references.push({
        name,
        node: identifier,
        ancestors: path,
        site,
      });
  });
}

function isDeclaredName(identifier: Node, parent: Node | undefined): boolean {
  return (
    parent != null &&
    (parent.type === "VariableDeclarator" ||
      parent.type === "FunctionDeclaration") &&
    field(parent, "id") === identifier
  );
}

function collectScriptReferences(placement: Placement, root: AST.Root): void {
  const script = program(root);
  if (script == null) return;
  walk(script, [], new Set(), (identifier, ancestors, shadow) => {
    const name = String(identifier.name);
    if (
      shadow.has(name) ||
      isDeclaredName(identifier, ancestors.at(-1)) ||
      (!placement.isSignal(name) && !placement.functions.has(name))
    )
      return;
    placement.references.push({
      name,
      node: identifier,
      ancestors,
      site: { kind: "script" },
    });
  });
}

function ownerOf(placement: Placement, ancestors: Array<Node>): string | null {
  for (const node of ancestors) {
    if (
      node.type !== "VariableDeclarator" &&
      node.type !== "FunctionDeclaration"
    )
      continue;
    const name = nameOf(field(node, "id"));
    if (
      name != null &&
      (placement.deriveds.has(name) ||
        placement.functions.has(name) ||
        placement.sources.has(name))
    )
      return name;
  }
  return null;
}

function isInsideFunction(ancestors: Array<Node>, from: number): boolean {
  return ancestors.slice(from).some((node) => functionTypes.has(node.type));
}

function isHandlerSite(
  site: Site,
): site is Extract<Site, { kind: "attribute" }> {
  return (
    site.kind === "attribute" && String(site.attribute.name).startsWith("on")
  );
}

function isInsideReactiveRune(ancestors: Array<Node>): boolean {
  return ancestors.some(
    (node) =>
      node.type === "CallExpression" &&
      reactiveRunes.has(calleeName(node) ?? ""),
  );
}

function isQuietScript(
  placement: Placement,
  reference: Reference,
  fine: ReadonlySet<string>,
): boolean {
  const { ancestors } = reference;
  if (isInsideReactiveRune(ancestors)) return false;
  const owner = ownerOf(placement, ancestors);
  if (owner == null)
    return ancestors.every(
      (node) => !functionTypes.has(node.type) && node.type !== "ClassBody",
    );
  if (placement.sources.has(owner)) return true;
  if (placement.deriveds.has(owner)) return false;
  return owner !== reference.name && fine.has(owner);
}

function isCalled(reference: Reference): boolean {
  const parent = reference.ancestors.at(-1);
  return (
    parent?.type === "CallExpression" &&
    field(parent, "callee") === reference.node
  );
}

function isFinePosition(
  placement: Placement,
  reference: Reference,
  fine: ReadonlySet<string>,
): boolean {
  const { site } = reference;
  if (isHandlerSite(site)) return true;
  return (
    site.kind === "script" &&
    isCalled(reference) &&
    isQuietScript(placement, reference, fine)
  );
}

function resolveFunctions(placement: Placement): Set<string> {
  const fine = new Set(placement.functions.keys());
  let isChanged = true;
  while (isChanged) {
    isChanged = false;
    for (const reference of placement.references) {
      if (
        !fine.has(reference.name) ||
        isFinePosition(placement, reference, fine)
      )
        continue;
      fine.delete(reference.name);
      isChanged = true;
    }
  }
  return fine;
}

function attributeReason(site: Extract<Site, { kind: "attribute" }>): string {
  const name = String(site.attribute.name);
  if (site.isComponent)
    return `passes it to <${String(site.element.name)}> as ${name}, and values that cross into a component stay in JavaScript`;
  if (resolvedInJavaScript.has(name))
    return `sets ${name}, which Svelte Native resolves in JavaScript`;
  return site.failure == null
    ? `sets ${name} in JavaScript`
    : `sets ${name} with an expression that can't run natively because ${site.failure}`;
}

function reasonOf(reference: Reference): string {
  const { site } = reference;
  switch (site.kind) {
    case "text": {
      return "shows it as text, which updates in JavaScript";
    }
    case "block": {
      return `uses it in ${site.block}, which runs in JavaScript`;
    }
    case "attach": {
      return "passes it to an attachment, which runs in JavaScript";
    }
    case "script": {
      return isInsideReactiveRune(reference.ancestors)
        ? "reads it in an effect, which runs in JavaScript"
        : "reads it in a function that template code or a $derived can call";
    }
    case "attribute": {
      return attributeReason(site);
    }
  }
}

function isQuietReference(
  placement: Placement,
  reference: Reference,
  fine: ReadonlySet<string>,
): boolean {
  const { name, site, ancestors } = reference;
  if (!placement.isSignal(name)) return true;
  if (site.kind === "attach")
    return site.expression === reference.node && placement.sources.has(name);
  if (isHandlerSite(site))
    return isInsideFunction(ancestors, ancestors.indexOf(site.attribute) + 1);
  if (site.kind !== "script") return false;
  const owner = ownerOf(placement, ancestors);
  if (
    owner != null &&
    placement.deriveds.has(owner) &&
    !isInsideReactiveRune(ancestors)
  )
    return true;
  return isQuietScript(placement, reference, fine);
}

function warnLive(placement: Placement, reference: Reference): void {
  const touched = placement.touchesOf(reference.name);
  const kinds = new Set<string>();
  for (const name of touched) {
    const source = placement.sources.get(name);
    if (source != null) source.isLive = true;
    kinds.add(source?.kind ?? "time");
  }
  const subjects = [...kinds].map((kind) =>
    kind === "time" ? "time" : `the ${kind}`,
  );
  const verb =
    kinds.size > 1 || kinds.has("time") ? "update" : "sends its values to";
  placement.warn(
    reference.node.start,
    `This code reads ${reference.name} and ${reasonOf(reference)}, so ${subjects.join(" and ")} ${verb} JavaScript on every frame.`,
  );
}

function classify(placement: Placement, root: AST.Root): void {
  collectScriptReferences(placement, root);
  const fine = resolveFunctions(placement);
  const reported = new Set<number>();
  for (const reference of placement.references) {
    if (
      reported.has(reference.node.start) ||
      isQuietReference(placement, reference, fine)
    )
      continue;
    reported.add(reference.node.start);
    warnLive(placement, reference);
  }
}

function emit(placement: Placement, root: AST.Root): void {
  for (const name of placement.emitted) {
    const lowered = placement.lowerDerived(name);
    const derived = placement.deriveds.get(name);
    if (derived == null || lowered instanceof Failure) continue;
    placement.code.appendLeft(
      derived.statement.end,
      `\nconst __sveltenativeDerived_${name} = $derived(${placement.bound(lowered)});`,
    );
  }
  for (const source of placement.sources.values()) {
    if (source.isLive) continue;
    placement.helpers.add(placedHelper);
    placement.code.appendLeft(source.call.start, `${placedHelper}(`);
    placement.code.appendRight(source.call.end, ")");
  }
  const script = root.instance;
  if (script == null || placement.helpers.size === 0) return;
  const helpers = [...placement.helpers].map((helper) =>
    helper === boundHelper
      ? `bound as ${boundHelper}`
      : `placed as ${placedHelper}`,
  );
  placement.code.appendLeft(
    placement.content.indexOf(">", script.start) + 1,
    `import { ${helpers.join(", ")} } from "${signalsModule}";`,
  );
}

export function placeExecution(
  content: string,
  root: AST.Root,
  code: MagicString,
): Array<Warning> {
  const placement = new Placement(content, code);
  collectImports(placement, root);
  if (placement.locals.size === 0) return [];
  collectDeclarations(placement, root);
  collectAssignments(placement, root);
  lowerTemplate(placement, root);
  classify(placement, root);
  emit(placement, root);
  return placement.warnings.map((warning) => ({
    offset: warning.offset,
    message: `${position(content, warning.offset)}: ${warning.message}`,
  }));
}
