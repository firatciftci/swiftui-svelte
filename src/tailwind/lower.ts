import type { Attributes, ClassTable, State } from "./runtime.ts";
import { resolveClasses } from "./runtime.ts";

export const NEUTRAL_STATE: State = {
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

const CONTAINER_KEYS: ReadonlySet<string> = new Set([
  "css",
  "direction",
  "spacing",
  "columngap",
  "rowgap",
  "alignment",
  "justify",
  "framealignment",
  "padding",
]);

const EMITTED_KEYS: ReadonlySet<string> = new Set([
  "spacing",
  "alignment",
  "padding",
]);

const CHILD_BLOCKED_KEYS: ReadonlySet<string> = new Set([
  "basis",
  "order",
  "selfalign",
  "justifyself",
  "margin",
  "gridcolumnstart",
  "gridcolumnend",
  "gridrowstart",
  "gridrowend",
  "minwidth",
  "maxwidth",
  "minheight",
  "maxheight",
]);

const CHILD_BLOCKED_TOKENS = /^(?:absolute|fixed|sticky)$/;

const ALIGNMENTS: Readonly<Record<"hstack" | "vstack", ReadonlyArray<string>>> =
  {
    hstack: ["top", "center", "bottom"],
    vstack: ["leading", "center", "trailing"],
  };

const LOWERABLE_TAGS: ReadonlySet<string> = new Set(["hstack", "vstack"]);
const PLAIN_TAG = /^[a-z][a-z0-9]*$/;
const VOID_TAGS: ReadonlySet<string> = new Set([
  "area",
  "base",
  "br",
  "col",
  "embed",
  "hr",
  "img",
  "input",
  "link",
  "meta",
  "param",
  "source",
  "track",
  "wbr",
]);
const TRANSPARENT_BLOCKS: ReadonlySet<string> = new Set(["if", "each"]);

export function containerTag(
  table: ClassTable,
  classes: string,
  state: State = NEUTRAL_STATE,
): "hstack" | "vstack" {
  const { attrs } = resolveClasses(table, "vstack", classes, state);
  return attrs.grid === true || attrs.direction === "horizontal"
    ? "hstack"
    : "vstack";
}

function loweredAttributes(
  table: ClassTable,
  tag: "hstack" | "vstack",
  classes: string,
): Attributes | null {
  const { attrs, reactive, contextual } = resolveClasses(
    table,
    tag,
    classes,
    NEUTRAL_STATE,
  );
  if (reactive || contextual || !hasLoweredLayout(attrs, tag)) return null;
  const lowered: Attributes = { alignment: attrs.alignment };
  if (attrs.spacing != null) lowered.spacing = attrs.spacing;
  if (attrs.padding != null) lowered.padding = attrs.padding;
  return lowered;
}

function hasLoweredLayout(
  attrs: Attributes,
  tag: "hstack" | "vstack",
): boolean {
  if (
    attrs.css !== true ||
    attrs.direction !== (tag === "hstack" ? "horizontal" : "vertical") ||
    typeof attrs.alignment !== "string" ||
    !ALIGNMENTS[tag].includes(attrs.alignment)
  )
    return false;
  if (attrs.justify != null && attrs.justify !== "start") return false;
  return hasOnlyContainerKeys(attrs) && hasMatchingGaps(attrs);
}

function hasMatchingGaps(attrs: Attributes): boolean {
  return ["columngap", "rowgap"].every(
    (key) => attrs[key] == null || attrs[key] === attrs.spacing,
  );
}

function hasOnlyContainerKeys(attrs: Attributes): boolean {
  return Object.entries(attrs).every(
    ([key, value]) => CONTAINER_KEYS.has(key) || value === false,
  );
}

function isLoweredChild(
  table: ClassTable,
  tag: string,
  classes: string,
): boolean {
  const { attrs, reactive, contextual } = resolveClasses(
    table,
    tag,
    classes,
    NEUTRAL_STATE,
  );
  if (
    reactive ||
    contextual ||
    classes.split(/\s+/).some((token) => CHILD_BLOCKED_TOKENS.test(token))
  )
    return false;
  return Object.entries(attrs).every(([key, value]) =>
    isAllowedChildAttr(key, value),
  );
}

function isAllowedChildAttr(key: string, value: unknown): boolean {
  if (CHILD_BLOCKED_KEYS.has(key)) return false;
  if (key === "grow") return value === 0;
  if (key === "shrink") return value === 1;
  const isSized = key === "width" || key === "height";
  return !(typeof value === "string" && isSized);
}

class Unparsable extends Error {}

type Attribute = {
  name: string;
  value: string | null;
  dynamic: boolean;
  start: number;
  end: number;
};

type Element = {
  kind: "element";
  name: string;
  start: number;
  openEnd: number;
  attributes: Array<Attribute>;
  selfClosing: boolean;
  children: Array<Node>;
};

type Node =
  | Element
  | { kind: "block"; name: string; children: Array<Node> }
  | { kind: "opaque"; name: string };

type Token = { position: number; node?: Node; closed?: boolean };

const TAG_NAME = /<[A-Z][\w.:-]*/iy;
const BLOCK_NAME = /\{([#:/@])\s*(\w+)?/y;
const ATTRIBUTE_NAME = /[^\s"'>/=]+/y;
const UNQUOTED_VALUE = /[^\s>]+/y;

function matchAt(
  pattern: RegExp,
  source: string,
  position: number,
): RegExpExecArray | null {
  pattern.lastIndex = position;
  return pattern.exec(source);
}

function skipSpace(source: string, position: number): number {
  let index = position;
  while (/\s/.test(source[index] ?? "")) index++;
  return index;
}

function indexOrThrow(source: string, search: string, from: number): number {
  const index = source.indexOf(search, from);
  if (index === -1) throw new Unparsable();
  return index;
}

function matchBrace(source: string, start: number): number {
  let depth = 0;
  for (let index = start; index < source.length; index++) {
    const char = source[index];
    switch (char) {
      case "'":
      case '"':
      case "`": {
        index = skipString(source, index);

        break;
      }
      case "{": {
        depth++;

        break;
      }
      case "}": {
        depth--;
        if (depth === 0) return index + 1;

        break;
      }
      // No default
    }
  }
  throw new Unparsable();
}

function skipString(source: string, start: number): number {
  const quote = source[start];
  for (let index = start + 1; index < source.length; index++) {
    if (source[index] === "\\") index++;
    else if (source[index] === quote) return index;
  }
  throw new Unparsable();
}

function readQuoted(
  source: string,
  from: number,
): { value: string; dynamic: boolean; end: number } {
  const quote = source[from];
  let isDynamic = false;
  let position = from + 1;
  while (source[position] !== quote) {
    if (position >= source.length) throw new Unparsable();
    if (source[position] === "{") {
      isDynamic = true;
      position = matchBrace(source, position);
    } else position++;
  }
  return {
    value: source.slice(from + 1, position),
    dynamic: isDynamic,
    end: position + 1,
  };
}

function readValue(
  source: string,
  from: number,
): { value: string | null; dynamic: boolean; end: number } {
  const first = source[from];
  if (first === '"' || first === "'") return readQuoted(source, from);
  if (first === "{")
    return { value: null, dynamic: true, end: matchBrace(source, from) };
  const value = matchAt(UNQUOTED_VALUE, source, from)?.[0] ?? "";
  return { value, dynamic: false, end: from + value.length };
}

function readAttribute(
  source: string,
  start: number,
): { attribute: Attribute; end: number } {
  if (source[start] === "{") {
    const end = matchBrace(source, start);
    return {
      attribute: { name: "...", value: null, dynamic: true, start, end },
      end,
    };
  }
  const name = matchAt(ATTRIBUTE_NAME, source, start)?.[0];
  if (name == null) throw new Unparsable();
  const equals = start + name.length;
  if (source[equals] !== "=") {
    return {
      attribute: { name, value: null, dynamic: false, start, end: equals },
      end: equals,
    };
  }
  const value = readValue(source, equals + 1);
  return {
    attribute: {
      name,
      value: value.value,
      dynamic: value.dynamic,
      start,
      end: value.end,
    },
    end: value.end,
  };
}

function readAttributes(
  source: string,
  from: number,
): { attributes: Array<Attribute>; selfClosing: boolean; end: number } {
  const attributes: Array<Attribute> = [];
  let position = from;
  for (;;) {
    position = skipSpace(source, position);
    if (source.startsWith("/>", position))
      return { attributes, selfClosing: true, end: position + 2 };
    if (source[position] === ">")
      return { attributes, selfClosing: false, end: position + 1 };
    if (position >= source.length) throw new Unparsable();
    const { attribute, end } = readAttribute(source, position);
    attributes.push(attribute);
    position = end;
  }
}

function readComment(source: string, position: number): Token {
  return { position: indexOrThrow(source, "-->", position + 4) + 3 };
}

function readClose(source: string, position: number, closing: Closing): Token {
  const close = indexOrThrow(source, ">", position);
  const name = source.slice(position + 2, close).trim();
  if (closing?.kind !== "element" || closing.name !== name)
    throw new Unparsable();
  return { position: close + 1, closed: true };
}

function readElement(source: string, position: number): Token {
  const match = matchAt(TAG_NAME, source, position);
  if (match == null) throw new Unparsable();
  const name = match[0].slice(1);
  const { attributes, selfClosing, end } = readAttributes(
    source,
    position + match[0].length,
  );
  if (name === "script" || name === "style") {
    const close = indexOrThrow(source, `</${name}`, end);
    return {
      position: indexOrThrow(source, ">", close) + 1,
      node: { kind: "opaque", name },
    };
  }
  const base = {
    kind: "element" as const,
    name,
    start: position,
    openEnd: end,
    attributes,
  };
  if (selfClosing || VOID_TAGS.has(name))
    return {
      position: end,
      node: { ...base, selfClosing: true, children: [] },
    };
  const inner = parseNodes(source, end, { kind: "element", name });
  return {
    position: inner.end,
    node: { ...base, selfClosing: false, children: inner.nodes },
  };
}

function readMarkup(source: string, position: number, closing: Closing): Token {
  if (source.startsWith("<!--", position)) return readComment(source, position);
  if (source[position + 1] === "/") return readClose(source, position, closing);
  return readElement(source, position);
}

function readCurly(source: string, position: number, closing: Closing): Token {
  const match = matchAt(BLOCK_NAME, source, position);
  const kind = match?.[1];
  const name = match?.[2] ?? "";
  const end = matchBrace(source, position);
  if (kind === "#") {
    const inner = parseNodes(source, end, { kind: "block", name });
    return {
      position: inner.end,
      node: { kind: "block", name, children: inner.nodes },
    };
  }
  if (kind === "/") {
    if (closing?.kind !== "block" || closing.name !== name)
      throw new Unparsable();
    return { position: end, closed: true };
  }
  return {
    position: end,
    node: { kind: "opaque", name: kind === "@" ? name : "" },
  };
}

function readToken(source: string, position: number, closing: Closing): Token {
  const char = source[position];
  if (char === "<") return readMarkup(source, position, closing);
  if (char === "{") return readCurly(source, position, closing);
  return { position: position + 1 };
}

type Closing = { kind: "element" | "block"; name: string } | null;

function parseNodes(
  source: string,
  from: number,
  closing: Closing,
): { nodes: Array<Node>; end: number } {
  const nodes: Array<Node> = [];
  let position = from;
  while (position < source.length) {
    const token = readToken(source, position, closing);
    if (token.closed === true) return { nodes, end: token.position };
    if (token.node != null) nodes.push(token.node);
    position = token.position;
  }
  if (closing != null) throw new Unparsable();
  return { nodes, end: position };
}

function hasBlockingDirective(attribute: Attribute): boolean {
  return (
    attribute.name === "..." ||
    attribute.name === "style" ||
    attribute.name.startsWith("class:") ||
    attribute.name.startsWith("style:")
  );
}

function isLowerableChild(node: Element, table: ClassTable): boolean {
  if (
    !PLAIN_TAG.test(node.name) ||
    node.attributes.some((attribute) => hasBlockingDirective(attribute))
  )
    return false;
  const classAttribute = node.attributes.find(
    (attribute) => attribute.name === "class",
  );
  if (classAttribute == null) return true;
  return (
    classAttribute.value != null &&
    !classAttribute.dynamic &&
    isLoweredChild(table, node.name, classAttribute.value)
  );
}

function areLowerableChildren(nodes: Array<Node>, table: ClassTable): boolean {
  return nodes.every((node) => {
    if (node.kind === "opaque") return node.name === "";
    if (node.kind === "block")
      return (
        TRANSPARENT_BLOCKS.has(node.name) &&
        areLowerableChildren(node.children, table)
      );
    return isLowerableChild(node, table);
  });
}

function attributeText(key: string, value: unknown): string {
  if (typeof value === "string") return `${key}="${value}"`;
  return `${key}={${JSON.stringify(value)}}`;
}

function loweredOpenTag(
  source: string,
  node: Element,
  table: ClassTable,
): string | null {
  if (!LOWERABLE_TAGS.has(node.name)) return null;
  const classAttribute = node.attributes.find(
    (attribute) => attribute.name === "class",
  );
  if (
    classAttribute?.value == null ||
    classAttribute.dynamic ||
    node.attributes.some(
      (attribute) =>
        hasBlockingDirective(attribute) || EMITTED_KEYS.has(attribute.name),
    )
  )
    return null;
  const tag = node.name === "hstack" ? "hstack" : "vstack";
  const lowered = loweredAttributes(table, tag, classAttribute.value);
  if (lowered == null || !areLowerableChildren(node.children, table))
    return null;
  const parts = [`<${node.name}`];
  for (const attribute of node.attributes)
    if (attribute !== classAttribute)
      parts.push(source.slice(attribute.start, attribute.end));
  for (const key of EMITTED_KEYS) {
    const value = lowered[key];
    if (value != null) parts.push(attributeText(key, value));
  }
  return `${parts.join(" ")}${node.selfClosing ? " />" : ">"}`;
}

function collectEdits(
  source: string,
  nodes: Array<Node>,
  table: ClassTable,
  edits: Array<{ start: number; end: number; text: string }>,
): void {
  for (const node of nodes) {
    if (node.kind === "block")
      collectEdits(source, node.children, table, edits);
    if (node.kind !== "element") continue;
    collectEdits(source, node.children, table, edits);
    const text = loweredOpenTag(source, node, table);
    if (text != null)
      edits.push({ start: node.start, end: node.openEnd, text });
  }
}

export function lowerMarkup(source: string, table: ClassTable): string {
  let root: Array<Node>;
  try {
    root = parseNodes(source, 0, null).nodes;
  } catch (error) {
    if (error instanceof Unparsable) return source;
    throw error;
  }
  const edits: Array<{ start: number; end: number; text: string }> = [];
  collectEdits(source, root, table, edits);
  const ordered = edits.toSorted((a, b) => b.start - a.start);
  let output = source;
  for (const edit of ordered)
    output = `${output.slice(0, edit.start)}${edit.text}${output.slice(edit.end)}`;
  return output;
}
