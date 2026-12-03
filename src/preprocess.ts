import type { AST, PreprocessorGroup } from "svelte/compiler";
import MagicString from "magic-string";
import { parse } from "svelte/compiler";
import type { Platform } from "./platform.ts";
import { isMarkup, isNative, warnOnce } from "./dev.ts";
import {
  bindings,
  elements,
  modifiers,
  sharedBindings,
  typedBindings,
} from "./known.ts";
import { placeExecution, signalsModule } from "./placement.ts";
import { checkPlatformElements } from "./platform.ts";

type Span = { start: number; end: number };
type Expression = Span & { type: string; expressions?: Array<Span> };
type Part = Span & { type: string; data?: string };
type Directive = Span & {
  type: string;
  name: string;
  expression: Expression | null;
  modifiers?: Array<string>;
  intro?: boolean;
  outro?: boolean;
  value?: true | Part | Array<Part>;
};
type Element = Span & {
  type: string;
  name: string;
  attributes: Array<Directive>;
};
type Node = Span & { type: string };

const bindHelper = "__sveltenativeBind";
const onHelper = "__sveltenativeOn";
const forwarderHelper = "__sveltenativeForwarder";
const forwardHelper = "__sveltenativeForward";
const componentTypes = new Set(["Component", "SvelteComponent", "SvelteSelf"]);
const listenerTypes = new Set(["RegularElement", "SvelteElement"]);
const ignoredModifiers = new Set(["capture", "passive", "nonpassive"]);
const motionHelper = "__sveltenativeMotion";
const windowHelper = "SvelteNativeWindow";
const htmlHelper = "SvelteNativeHtml";
const windowEvents = new Set(["onresize", "onkeydown", "onkeyup"]);
const windowBindings = new Set([
  "innerWidth",
  "innerHeight",
  "online",
  "devicePixelRatio",
]);
const parameter = "__sveltenativeValue";
const transitions = new Set(["fade", "fly", "scale", "slide", "blur"]);
const triggers = [
  "bind:",
  "transition:",
  "in:",
  "out:",
  "animate:",
  "@html",
  "svelte:window",
  "svelte:document",
  "svelte:head",
  "svelte:body",
  signalsModule,
];

const unsupported: Readonly<Record<string, string>> = {
  SvelteDocument:
    "<svelte:document> needs the DOM. For app lifecycle events, such as the app going to the background, use onActive, onInactive, and onBackground from @sveltenative/swiftui/app.",
  SvelteBody:
    "<svelte:body> needs the DOM. Put ontap or another handler on an element instead.",
};

function isNode(value: unknown): value is Node {
  return (
    value != null &&
    typeof value === "object" &&
    "type" in value &&
    typeof value.type === "string" &&
    "start" in value
  );
}

function isElement(node: Node): node is Element {
  return node.type === "RegularElement" && "attributes" in node;
}

function visit(
  value: unknown,
  ancestors: Array<Node>,
  each: (node: Node, ancestors: Array<Node>) => void,
): void {
  if (value == null || typeof value !== "object") return;
  if (Array.isArray(value)) {
    for (const child of value) visit(child, ancestors, each);
    return;
  }
  const inside = isNode(value) ? [...ancestors, value] : ancestors;
  if (isNode(value)) each(value, ancestors);
  for (const [key, child] of Object.entries(value)) {
    if (key !== "loc" && key !== "name_loc" && key !== "metadata")
      visit(child, inside, each);
  }
}

function position(content: string, offset: number): string {
  const before = content.slice(0, offset).split("\n");
  return `${before.length}:${(before.at(-1)?.length ?? 0) + 1}`;
}

function fail(
  content: string,
  filename: string | undefined,
  offset: number,
  message: string,
): never {
  throw new Error(
    `${filename ?? "<unknown>"}:${position(content, offset)}: ${message}`,
  );
}

const motionModules = new Set<unknown>(["svelte/transition", "svelte/animate"]);

function imports(root: AST.Root): Map<string, string> {
  const statements = [root.instance, root.module].flatMap(
    (script) => script?.content.body ?? [],
  );
  const found = new Map<string, string>();
  for (const statement of statements) {
    if (
      statement.type !== "ImportDeclaration" ||
      !motionModules.has(statement.source.value)
    )
      continue;
    for (const specifier of statement.specifiers) {
      if (specifier.type !== "ImportSpecifier") continue;
      const { imported } = specifier;
      found.set(
        specifier.local.name,
        imported.type === "Identifier" ? imported.name : String(imported.value),
      );
    }
  }
  return found;
}

function accessors(
  content: string,
  filename: string | undefined,
  directive: Directive,
): { get: string; set: string } {
  const { expression } = directive;
  const text = (span: Span): string => content.slice(span.start, span.end);
  const message = `bind:${directive.name} takes a variable, a property, or a getter and a setter, as in bind:${directive.name}={get, set}.`;
  if (expression?.type === "SequenceExpression") {
    const [get, set, ...rest] = expression.expressions ?? [];
    if (get == null || set == null || rest.length > 0)
      fail(content, filename, directive.start, message);
    return { get: `(${text(get)})()`, set: `(${text(set)})` };
  }
  if (
    expression == null ||
    (expression.type !== "Identifier" && expression.type !== "MemberExpression")
  )
    fail(content, filename, directive.start, message);
  const target = text(expression);
  return { get: target, set: `(${parameter}) => {${target} = ${parameter};}` };
}

function rewriteBinding(
  content: string,
  filename: string | undefined,
  code: MagicString,
  element: Element,
  directive: Directive,
): void {
  if (directive.name === "this") {
    if (!isMarkup(element.name))
      fail(
        content,
        filename,
        directive.start,
        `bind:this doesn't work on <${element.name}>. Use ref() from "@sveltenative/swiftui" with {@attach} instead.`,
      );
    const { get, set } = accessors(content, filename, directive);
    code.overwrite(
      directive.start,
      directive.end,
      `{@attach ${bindHelper}("this", ${set}, () => ${get})}`,
    );
    return;
  }
  const isNativeElement = isNative(element.name);
  const table = isNativeElement
    ? {
        [directive.name]: sharedBindings[directive.name] ?? {
          [`${directive.name}change`]: null,
        },
      }
    : {
        ...(typedBindings[element.name]?.[
          staticValue(element, "type") ?? "text"
        ] ?? bindings[element.name]),
        ...(elements[element.name] != null && sharedBindings),
      };
  const events = table[directive.name];
  if (events == null) {
    const supported = Object.keys(table).map((name) => `bind:${name}`);
    fail(
      content,
      filename,
      directive.start,
      supported.length === 0
        ? `<${element.name}> has no bindable attributes, so bind:${directive.name} doesn't work on it.`
        : `<${element.name}> supports ${new Intl.ListFormat("en", { type: "disjunction" }).format(supported)}, not bind:${directive.name}.`,
    );
  }
  const { get, set } = accessors(content, filename, directive);
  const attach = `{@attach ${bindHelper}(${JSON.stringify(directive.name)}, ${set})}`;
  const isAttribute =
    isNativeElement ||
    elements[element.name]?.includes(directive.name) === true ||
    modifiers.has(directive.name);
  if (isAttribute) {
    code.overwrite(
      directive.start,
      directive.end,
      `${directive.name}={${get}} ${attach}`,
    );
  } else {
    code.overwrite(directive.start, directive.end, attach);
    code.prependLeft(element.start, `{#if ${get}}`);
    code.appendRight(element.end, "{/if}");
  }
}

function rewriteWindow(
  content: string,
  filename: string | undefined,
  code: MagicString,
  element: Element,
): void {
  for (const attribute of element.attributes) {
    const isSupported =
      attribute.type === "BindDirective"
        ? windowBindings.has(attribute.name)
        : (attribute.type === "Attribute" ||
            attribute.type === "OnDirective") &&
          windowEvents.has(
            attribute.type === "OnDirective"
              ? `on${attribute.name}`
              : attribute.name,
          );
    if (isSupported) continue;
    const name =
      attribute.type === "SpreadAttribute"
        ? "a spread"
        : (content.slice(attribute.start, attribute.end).split("=", 1)[0] ??
          "");
    const hint = name.toLowerCase().includes("scroll")
      ? " For scrolling, use onscrollphase or bind:scrollid on a scrollview or sn-list."
      : "";
    fail(
      content,
      filename,
      attribute.start,
      `<svelte:window> supports onresize, onkeydown, onkeyup, bind:innerWidth, bind:innerHeight, bind:online, and bind:devicePixelRatio, not ${name}.${hint}`,
    );
  }
  const tag = "<svelte:window";
  const closing = "</svelte:window>";
  code.overwrite(element.start, element.start + tag.length, `<${windowHelper}`);
  if (content.slice(element.end - closing.length, element.end) === closing)
    code.overwrite(
      element.end - closing.length,
      element.end,
      `</${windowHelper}>`,
    );
}

function removeHead(
  content: string,
  filename: string | undefined,
  code: MagicString,
  head: Node,
): void {
  code.remove(head.start, head.end);
  if (filename == null || /(?:^|\/)node_modules\//.test(filename)) return;
  warnOnce(
    `svelte:head ${filename}`,
    `${filename}:${position(content, head.start)}: <svelte:head> renders nothing in a native app. To set a screen's title, use <sn-screen title> or useScreen() from @sveltenative/swiftui/kit.`,
  );
}

function staticValue(element: Element, name: string): string | undefined {
  for (const attribute of element.attributes) {
    if (attribute.type !== "Attribute" || attribute.name !== name) continue;
    if (attribute.value === true) return "";
    if (!Array.isArray(attribute.value) || attribute.value.length !== 1)
      return undefined;
    const [part] = attribute.value;
    return part?.type === "Text" ? part.data : undefined;
  }
  return undefined;
}

function hasAttribute(element: Element, name: string): boolean {
  return element.attributes.some(
    (attribute) => attribute.type === "Attribute" && attribute.name === name,
  );
}

const boundaries = new Set([
  "Component",
  "SvelteComponent",
  "SvelteElement",
  "SnippetBlock",
]);

function surrounding(ancestors: Array<Node>): Element | undefined {
  const index = ancestors.findLastIndex((node) => node.type === "EachBlock");
  for (const node of ancestors.slice(0, index).toReversed()) {
    if (isElement(node))
      return Object.hasOwn(elements, node.name) ? node : undefined;
    if (boundaries.has(node.type)) return undefined;
  }
  return undefined;
}

type Rewrite = {
  content: string;
  filename: string | undefined;
  code: MagicString;
  imported: Map<string, string>;
  animated: Set<Element>;
};

function motionCall(
  { content, imported }: Rewrite,
  directive: Directive,
  field: string,
): string {
  const kind = imported.get(directive.name) ?? "";
  const params =
    directive.expression == null
      ? "undefined"
      : content.slice(directive.expression.start, directive.expression.end);
  return `{${motionHelper}(${JSON.stringify(kind)}, ${params}).${field}}`;
}

function rewriteAnimation(
  rewrite: Rewrite,
  directive: Directive,
  ancestors: Array<Node>,
): void {
  const { content, filename, code, imported, animated } = rewrite;
  if (imported.get(directive.name) !== "flip")
    fail(
      content,
      filename,
      directive.start,
      `animate:${directive.name} has no native equivalent. Use flip from svelte/animate, or set animated on the element around the {#each} block.`,
    );
  const parent = surrounding(ancestors);
  if (parent == null)
    fail(
      content,
      filename,
      directive.start,
      "animate:flip needs an element around its {#each} block, such as a vstack or a list. The element animates the reordering in its place.",
    );
  code.remove(directive.start, directive.end);
  if (animated.has(parent)) return;
  animated.add(parent);
  const additions = [
    hasAttribute(parent, "animated") ? "" : " animated",
    hasAttribute(parent, "animation")
      ? ""
      : ` animation=${motionCall(rewrite, directive, "animation")}`,
  ].join("");
  code.appendLeft(parent.start + 1 + parent.name.length, additions);
}

function rewriteTransition(
  rewrite: Rewrite,
  element: Element,
  directive: Directive,
  isFirst: boolean,
): void {
  const { content, filename, code, imported } = rewrite;
  let attribute = "out";
  if (directive.intro === true)
    attribute = directive.outro === true ? "transition" : "in";
  if (!transitions.has(imported.get(directive.name) ?? ""))
    fail(
      content,
      filename,
      directive.start,
      `${attribute}:${directive.name} has no native equivalent. Use fade, fly, scale, slide, or blur from svelte/transition, or the transition attribute, which takes opacity, scale, slide, blur, move, and push.`,
    );
  const timing =
    isFirst && !hasAttribute(element, "animation")
      ? ` animation=${motionCall(rewrite, directive, "animation")}`
      : "";
  code.overwrite(
    directive.start,
    directive.end,
    `${attribute}=${motionCall(rewrite, directive, "transition")}${timing}`,
  );
}

function htmlTag(expression: string, schemes: ReadonlyArray<string>): string {
  const attribute =
    schemes.length > 0 ? ` schemes={${JSON.stringify(schemes)}}` : "";
  return `<${htmlHelper} html={${expression}}${attribute} />`;
}

function handlerEntry(
  content: string,
  directive: Directive,
  helpers: Set<string>,
): string {
  const { expression } = directive;
  if (expression == null) helpers.add(forwarderHelper);
  const handler =
    expression == null
      ? forwardHelper
      : content.slice(expression.start, expression.end);
  const modifiers = (directive.modifiers ?? [])
    .filter((modifier) => !ignoredModifiers.has(modifier))
    .join("|");
  return `[${handler}, ${JSON.stringify(modifiers)}, ${directive.start}]`;
}

function attributeExpression(
  content: string,
  attribute: Directive,
  key: string,
): string | null {
  const { expression, value } = attribute;
  if (expression != null && attribute.type === "SpreadAttribute")
    return `(${content.slice(expression.start, expression.end)})?.${key}`;
  if (
    value == null ||
    value === true ||
    attribute.type !== "Attribute" ||
    attribute.name !== key ||
    Array.isArray(value) ||
    value.type !== "ExpressionTag" ||
    !("expression" in value)
  )
    return null;
  const span = value.expression as Span;
  return content.slice(span.start, span.end);
}

function eventKey(directive: Directive, isComponent: boolean): string {
  if (isComponent) return directive.name;
  const isCapture = directive.modifiers?.includes("capture") === true;
  return `on${directive.name}${isCapture ? "capture" : ""}`;
}

function attributeHandlers(
  content: string,
  node: Element,
  key: string,
  merged: Set<Directive>,
): Array<string> {
  const candidates: Array<string> = [];
  for (const attribute of node.attributes) {
    const value = attributeExpression(content, attribute, key);
    if (value == null) continue;
    if (attribute.type === "Attribute") merged.add(attribute);
    candidates.push(value);
  }
  return candidates.length > 0 ? [`[[${candidates.join(", ")}], "", -1]`] : [];
}

function rewriteEvents(
  content: string,
  code: MagicString,
  node: Element,
  helpers: Set<string>,
): void {
  const directives = node.attributes.filter(
    (attribute) => attribute.type === "OnDirective",
  );
  if (directives.length === 0) return;
  helpers.add(onHelper);
  const isComponent = componentTypes.has(node.type);
  const groups = new Map<string, Array<Directive>>();
  for (const directive of directives) {
    const key = eventKey(directive, isComponent);
    groups.set(key, [...(groups.get(key) ?? []), directive]);
  }
  const merged = new Set<Directive>();
  const handlers = [...groups].map(([key, group]) => {
    const entries = [
      ...group.map((directive) => handlerEntry(content, directive, helpers)),
      ...(isComponent ? [] : attributeHandlers(content, node, key, merged)),
    ];
    return [key, `${onHelper}(${entries.join(", ")})`] as const;
  });
  const replacement = isComponent
    ? `{...{ $$events: { ${handlers.map(([name, handler]) => `${JSON.stringify(name)}: ${handler}`).join(", ")} } }}`
    : handlers.map(([name, handler]) => `${name}={${handler}}`).join(" ");
  for (const attribute of [...directives, ...merged])
    code.remove(attribute.start, attribute.end);
  const last = node.attributes.at(-1);
  if (last != null) code.appendRight(last.end, ` ${replacement}`);
}

function hasEvents(node: Node): node is Element {
  return (
    "attributes" in node &&
    (componentTypes.has(node.type) || listenerTypes.has(node.type))
  );
}

const helperExports: ReadonlyArray<
  [helper: string, name: string, module: string]
> = [
  [bindHelper, "bind", "renderer"],
  [motionHelper, "motion", "motion"],
  [onHelper, "on", "on"],
  [forwarderHelper, "forwarder", "on"],
  [windowHelper, "Window", "window"],
  [htmlHelper, "Html", "html"],
];

function helperImports(helpers: Set<string>): string {
  const modules = new Map<string, Array<string>>();
  for (const [helper, name, module] of helperExports)
    if (helpers.has(helper))
      modules.set(module, [
        ...(modules.get(module) ?? []),
        `${name} as ${helper}`,
      ]);
  return [...modules]
    .map(
      ([module, names]) =>
        `import { ${names.join(", ")} } from "@sveltenative/swiftui/${module}";`,
    )
    .join("");
}

function addScripts(
  content: string,
  code: MagicString,
  root: AST.Root,
  helpers: Set<string>,
): void {
  const imports = helperImports(helpers);
  const forward = helpers.has(forwarderHelper)
    ? `const ${forwardHelper} = ${forwarderHelper}();`
    : "";
  const script = root.instance ?? root.module;
  if (script == null) {
    if (imports !== "" || forward !== "")
      code.prepend(`<script>${imports}${forward}</script>\n`);
    return;
  }
  code.appendLeft(content.indexOf(">", script.start) + 1, imports);
  if (forward === "") return;
  if (root.instance == null) code.prepend(`<script>${forward}</script>\n`);
  else code.appendLeft(content.indexOf(">", root.instance.start) + 1, forward);
}

export function rewriteMarkup(
  content: string,
  filename?: string,
  { htmlSchemes = [] }: { htmlSchemes?: ReadonlyArray<string> } = {},
): { code: string; map: ReturnType<MagicString["generateMap"]> } | null {
  if (
    triggers.every((trigger) => !content.includes(trigger)) &&
    !/\bon:\w/.test(content)
  )
    return null;
  const root = parse(content, { modern: true, filename });
  const code = new MagicString(content);
  const rewrite: Rewrite = {
    content,
    filename,
    code,
    imported: imports(root),
    animated: new Set(),
  };
  const helpers = new Set<string>();
  for (const warning of placeExecution(content, root, code))
    warnOnce(
      `${filename ?? ""}:${warning.message}`,
      `${filename ?? "<unknown>"}:${warning.message}`,
    );
  visit(root.fragment, [], (node, ancestors) => {
    if (ancestors.some((ancestor) => ancestor.type === "SvelteHead")) return;
    if (node.type === "SvelteHead") {
      removeHead(content, filename, code, node);
      return;
    }
    if (node.type === "SvelteWindow" && "attributes" in node) {
      helpers.add(windowHelper);
      rewriteWindow(content, filename, code, node as Element);
      rewriteEvents(content, code, node as Element, helpers);
      return;
    }
    if (node.type === "HtmlTag" && "expression" in node) {
      const expression = node.expression as Span;
      helpers.add(htmlHelper);
      code.overwrite(
        node.start,
        node.end,
        htmlTag(content.slice(expression.start, expression.end), htmlSchemes),
      );
      return;
    }
    const message = unsupported[node.type];
    if (message != null) fail(content, filename, node.start, message);
    if (hasEvents(node)) rewriteEvents(content, code, node, helpers);
    if (!isElement(node)) return;
    const isCore = Object.hasOwn(elements, node.name);
    let isFirst = true;
    for (const directive of node.attributes) {
      if (!isCore && directive.type !== "BindDirective") continue;
      switch (directive.type) {
        case "BindDirective": {
          helpers.add(bindHelper);
          rewriteBinding(content, filename, code, node, directive);
          break;
        }
        case "AnimateDirective": {
          helpers.add(motionHelper);
          rewriteAnimation(rewrite, directive, ancestors);
          break;
        }
        case "TransitionDirective": {
          helpers.add(motionHelper);
          rewriteTransition(rewrite, node, directive, isFirst);
          isFirst = false;
          break;
        }
      }
    }
  });
  if (!code.hasChanged()) return null;
  addScripts(content, code, root, helpers);
  return {
    code: code.toString(),
    map: code.generateMap({ hires: true, source: filename }),
  };
}

const webFolder = `${import.meta.dirname.replaceAll("\\", "/")}/dom/`;

export function svelteNativePreprocess({
  platform,
  ...options
}: {
  htmlSchemes?: ReadonlyArray<string>;
  platform?: Platform;
} = {}): PreprocessorGroup {
  return {
    name: "sveltenative",
    markup: ({ content, filename }) => {
      if (filename?.replaceAll("\\", "/").startsWith(webFolder) === true)
        return;
      if (platform != null) checkPlatformElements(content, filename, platform);
      return (
        rewriteMarkup(content, filename, options) ?? {
          code: content,
          map: new MagicString(content).generateMap({
            hires: "boundary",
            source: filename,
          }),
        }
      );
    },
  };
}
