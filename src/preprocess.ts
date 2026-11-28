import type { PreprocessorGroup } from "svelte/compiler";
import MagicString from "magic-string";
import { parse } from "svelte/compiler";
import { bindings, elements, modifiers } from "./known.ts";

type Span = { start: number; end: number };
type Expression = Span & { type: string; expressions?: Array<Span> };
type Directive = Span & { type: string; name: string; expression: Expression };
type Element = Span & {
  type: string;
  name: string;
  attributes: Array<Directive>;
};

const helper = "__swiftuiBind";
const parameter = "__swiftuiValue";

function isElement(node: object): node is Element {
  return (
    "type" in node && node.type === "RegularElement" && "attributes" in node
  );
}

function elementsIn(node: unknown, found: Array<Element>): Array<Element> {
  if (node == null || typeof node !== "object") return found;
  if (Array.isArray(node)) {
    for (const child of node) elementsIn(child, found);
    return found;
  }
  if (isElement(node)) found.push(node);
  for (const [key, value] of Object.entries(node)) {
    if (key !== "loc" && key !== "name_loc") elementsIn(value, found);
  }
  return found;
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

function accessors(
  content: string,
  filename: string | undefined,
  directive: Directive,
): { get: string; set: string } {
  const { expression } = directive;
  const text = (span: Span): string => content.slice(span.start, span.end);
  if (expression.type === "SequenceExpression") {
    const [get, set, ...rest] = expression.expressions ?? [];
    if (get == null || set == null || rest.length > 0)
      fail(
        content,
        filename,
        directive.start,
        `bind:${directive.name} takes a variable, a property, or a getter and a setter, as in bind:${directive.name}={get, set}.`,
      );
    return { get: `(${text(get)})()`, set: `(${text(set)})` };
  }
  if (
    expression.type !== "Identifier" &&
    expression.type !== "MemberExpression"
  )
    fail(
      content,
      filename,
      directive.start,
      `bind:${directive.name} takes a variable, a property, or a getter and a setter, as in bind:${directive.name}={get, set}.`,
    );
  const target = text(expression);
  return { get: target, set: `(${parameter}) => {${target} = ${parameter};}` };
}

function rewriteElement(
  content: string,
  filename: string | undefined,
  code: MagicString,
  element: Element,
): void {
  const table = bindings[element.name];
  const own = elements[element.name];
  for (const directive of element.attributes) {
    if (directive.type !== "BindDirective") continue;
    if (directive.name === "this")
      fail(
        content,
        filename,
        directive.start,
        `bind:this doesn't work on <${element.name}>. Use ref() from "swiftui-svelte" with {@attach} instead.`,
      );
    const events = table?.[directive.name];
    if (events == null) {
      const supported = Object.keys(table ?? {}).map((name) => `bind:${name}`);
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
    const attach = `{@attach ${helper}(${JSON.stringify(directive.name)}, ${set})}`;
    const isAttribute =
      own?.includes(directive.name) === true || modifiers.has(directive.name);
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
}

export function rewriteBindings(
  content: string,
  filename?: string,
): { code: string; map: ReturnType<MagicString["generateMap"]> } | null {
  if (!content.includes("bind:")) return null;
  const root = parse(content, { modern: true, filename });
  const code = new MagicString(content);
  for (const element of elementsIn(root.fragment, [])) {
    if (Object.hasOwn(elements, element.name))
      rewriteElement(content, filename, code, element);
  }
  if (!code.hasChanged()) return null;
  const script = root.instance ?? root.module;
  const statement = `import { bind as ${helper} } from "swiftui-svelte/renderer";`;
  if (script == null) code.prepend(`<script>${statement}</script>\n`);
  else code.appendLeft(content.indexOf(">", script.start) + 1, statement);
  return {
    code: code.toString(),
    map: code.generateMap({ hires: true, source: filename }),
  };
}

export function swiftuiPreprocess(): PreprocessorGroup {
  return {
    name: "swiftui-svelte",
    markup: ({ content, filename }) =>
      rewriteBindings(content, filename) ?? {
        code: content,
        map: new MagicString(content).generateMap({
          hires: "boundary",
          source: filename,
        }),
      },
  };
}
