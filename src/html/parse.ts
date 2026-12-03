import { markupElements } from "../known.ts";
import { markupTags, textContainers } from "../markup.ts";

export type HtmlElement = {
  tag: string;
  attributes: Record<string, string>;
  children: Array<HtmlNode>;
};

export type HtmlNode = string | HtmlElement;

const voids = new Set(
  "area base br col embed hr img input link meta param source track wbr".split(
    " ",
  ),
);
const dropped = new Set(
  "script style template noscript iframe object embed head title textarea select option button form input frame frameset".split(
    " ",
  ),
);
const inlineTags = new Set(
  "a b br code del em i img ins kbd mark s span strong sub sup u".split(" "),
);
const blocks = new Set(
  "address article aside blockquote details div dl fieldset figcaption figure footer form h1 h2 h3 h4 h5 h6 header hr main nav ol p pre section table ul".split(
    " ",
  ),
);
const closedBy: Readonly<Record<string, ReadonlySet<string>>> = {
  p: blocks,
  li: new Set(["li"]),
  dt: new Set(["dt", "dd"]),
  dd: new Set(["dt", "dd"]),
  tr: new Set(["tr", "tbody", "tfoot"]),
  td: new Set(["td", "th", "tr", "tbody", "tfoot"]),
  th: new Set(["td", "th", "tr", "tbody", "tfoot"]),
  thead: new Set(["tbody", "tfoot"]),
  tbody: new Set(["tbody", "tfoot"]),
};
const urlAttributes = new Set(["href", "src", "xlink:href"]);
const globalAttributes = new Set([
  "class",
  "style",
  "id",
  "title",
  "lang",
  "dir",
  "hidden",
  "role",
]);
const sharedAttributes: Readonly<Record<string, ReadonlyArray<string>>> = {
  img: ["width", "height"],
  svg: ["width", "height", "opacity"],
  rect: ["width", "height", "opacity"],
  g: ["opacity"],
  path: ["opacity"],
  circle: ["opacity"],
  ellipse: ["opacity"],
  line: ["opacity"],
  polyline: ["opacity"],
  polygon: ["opacity"],
  text: ["opacity"],
  tspan: ["opacity"],
  td: ["colspan"],
  th: ["colspan"],
};
const svgAttributes = new Map(
  "attributeName baseFrequency clipPathUnits gradientTransform gradientUnits lengthAdjust markerHeight markerUnits markerWidth maskContentUnits maskUnits pathLength patternContentUnits patternTransform patternUnits preserveAspectRatio refX refY spreadMethod startOffset stdDeviation textLength viewBox"
    .split(" ")
    .map((name) => [name.toLowerCase(), name]),
);
const named: Readonly<Record<string, string>> = {
  amp: "&",
  lt: "<",
  gt: ">",
  quot: '"',
  apos: "'",
  nbsp: "\u{A0}",
  shy: "­",
  ensp: "\u{2002}",
  emsp: "\u{2003}",
  thinsp: "\u{2009}",
  zwnj: "‌",
  zwj: "‍",
  ndash: "–",
  mdash: "\u{2014}",
  lsquo: "‘",
  rsquo: "’",
  sbquo: "‚",
  ldquo: "“",
  rdquo: "”",
  bdquo: "„",
  laquo: "«",
  raquo: "»",
  lsaquo: "‹",
  rsaquo: "›",
  hellip: "…",
  bull: "•",
  middot: "·",
  prime: "′",
  Prime: "″",
  copy: "©",
  reg: "®",
  trade: "™",
  deg: "°",
  plusmn: "±",
  times: "×",
  divide: "÷",
  minus: "−",
  frac12: "½",
  frac14: "¼",
  frac34: "¾",
  sup1: "¹",
  sup2: "²",
  sup3: "³",
  micro: "µ",
  para: "¶",
  sect: "§",
  euro: "€",
  pound: "£",
  yen: "¥",
  cent: "¢",
  curren: "¤",
  iexcl: "¡",
  iquest: "¿",
  larr: "←",
  uarr: "↑",
  rarr: "→",
  darr: "↓",
  harr: "↔",
  check: "✓",
  hearts: "♥",
  star: "☆",
};

const legacy = new Set(
  "amp lt gt quot nbsp shy laquo raquo middot copy reg deg plusmn times divide frac12 frac14 frac34 sup1 sup2 sup3 micro para sect pound yen cent curren iexcl iquest".split(
    " ",
  ),
);
const entityPattern = /&(?:#(?:x([\da-f]+)|(\d+));?|([a-z][a-z\d]*)(;?))/gi;
const defaultSchemes = ["http", "https", "mailto", "tel", "sms"];
const positioning =
  /^(?:position|z-index|inset(?:-.*)?|top|right|bottom|left)$/;

function decodeNumber(digits: string, radix: number): string {
  const code = Number.parseInt(digits, radix);
  return code > 0 && code <= 0x10_ff_ff && (code < 0xd8_00 || code > 0xdf_ff)
    ? String.fromCodePoint(code)
    : "\u{FFFD}";
}

function legacyPrefix(name: string): string | null {
  for (let length = Math.min(name.length, 6); length > 1; length--) {
    const prefix = name.slice(0, length);
    if (legacy.has(prefix)) return prefix;
  }
  return null;
}

function decodeEntities(text: string, isAttribute: boolean): string {
  if (!text.includes("&")) return text;
  return text.replaceAll(
    entityPattern,
    (
      entity: string,
      hex: string | undefined,
      decimal: string | undefined,
      name: string | undefined,
      semicolon: string | undefined,
      offset: number,
    ) => {
      if (hex != null) return decodeNumber(hex, 16);
      if (decimal != null) return decodeNumber(decimal, 10);
      if (name == null) return entity;
      const value = named[name];
      if (semicolon === ";" && value != null) return value;
      const prefix = legacyPrefix(name);
      if (prefix == null) return entity;
      if (
        isAttribute &&
        (prefix !== name || text[offset + entity.length] === "=")
      )
        return entity;
      return `${named[prefix] ?? ""}${entity.slice(prefix.length + 1)}`;
    },
  );
}

function isSafeUrl(value: string, schemes: ReadonlySet<string>): boolean {
  let start = 0;
  while (start < value.length && (value.codePointAt(start) ?? 0x21) <= 0x20)
    start++;
  const url = value.slice(start).replaceAll(/[\t\n\r]/g, "");
  const scheme = /^([a-z][a-z\d+.-]*):/i.exec(url)?.[1]?.toLowerCase();
  return scheme == null || schemes.has(scheme);
}

function declarationsOf(style: string): Array<string> {
  const declarations: Array<string> = [];
  let current = "";
  let quote: string | null = null;
  let depth = 0;
  for (const character of style.replaceAll(/\/\*[\s\S]*?(?:\*\/|$)/g, "")) {
    if (quote != null) {
      if (character === quote || "\n\r\f".includes(character)) quote = null;
      current += character;
      continue;
    }
    switch (character) {
      case '"':
      case "'": {
        quote = character;
        break;
      }
      case "(": {
        depth++;
        break;
      }
      case ")": {
        depth = Math.max(0, depth - 1);
        break;
      }
      case ";": {
        if (depth === 0) {
          declarations.push(current);
          current = "";
          continue;
        }
        break;
      }
    }
    current += character;
  }
  declarations.push(current);
  return declarations;
}

function safeStyle(style: string): string {
  const kept: Array<string> = [];
  for (const declaration of declarationsOf(style)) {
    const colon = declaration.indexOf(":");
    const name = declaration.slice(0, colon).trim().toLowerCase();
    if (
      colon !== -1 &&
      !declaration.includes(";") &&
      /^(?:--|-?[a-z])[a-z\d-]*$/.test(name) &&
      !positioning.test(name)
    )
      kept.push(`${name}:${declaration.slice(colon + 1)}`);
  }
  return kept.join(";");
}

function isAllowed(tag: string, name: string): boolean {
  return (
    globalAttributes.has(name) ||
    name.startsWith("aria-") ||
    name.startsWith("data-") ||
    markupElements[tag]?.includes(name) === true ||
    sharedAttributes[tag]?.includes(name) === true
  );
}

function readAttributes(
  tag: string,
  source: string,
  schemes: ReadonlySet<string>,
): Record<string, string> {
  const attributes: Record<string, string> = {};
  const pattern =
    /([^\s"'<>/=]+)(?:\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s"'=<>`]+)))?/g;
  for (const match of source.matchAll(pattern)) {
    const lower = match[1]?.toLowerCase();
    const name = lower == null ? null : (svgAttributes.get(lower) ?? lower);
    if (
      name == null ||
      lower?.startsWith("on") === true ||
      !isAllowed(tag, name) ||
      Object.hasOwn(attributes, name)
    )
      continue;
    const value = decodeEntities(match[2] ?? match[3] ?? match[4] ?? "", true);
    if (urlAttributes.has(name) && !isSafeUrl(value, schemes)) continue;
    attributes[name] = name === "style" ? safeStyle(value) : value;
  }
  return attributes;
}

type Tag = { name: string; rest: string; isEnd: boolean; end: number };

function readTag(html: string, start: number): Tag | null {
  const isEnd = html[start + 1] === "/";
  let index = start + (isEnd ? 2 : 1);
  const nameStart = index;
  while (index < html.length && !/[\s/>]/.test(html[index] ?? "")) index++;
  const name = html.slice(nameStart, index).toLowerCase();
  if (!/^[a-z]/.test(name)) return null;
  let quote: string | null = null;
  const restStart = index;
  for (; index < html.length; index++) {
    const character = html[index];
    if (quote != null) {
      if (character === quote) quote = null;
    } else if (character === '"' || character === "'") quote = character;
    else if (character === ">") break;
  }
  return { name, rest: html.slice(restStart, index), isEnd, end: index + 1 };
}

function skipped(html: string, start: number): number | null {
  if (html.startsWith("<!--", start)) {
    const end = html.indexOf("-->", start + 4);
    return end === -1 ? html.length : end + 3;
  }
  if (html[start + 1] !== "!" && html[start + 1] !== "?") return null;
  const end = html.indexOf(">", start);
  return end === -1 ? html.length : end + 1;
}

class Tree {
  private readonly open: Array<HtmlElement>;
  private readonly schemes: ReadonlySet<string>;
  readonly root: HtmlElement = { tag: "", attributes: {}, children: [] };

  constructor(schemes: ReadonlySet<string>) {
    this.open = [this.root];
    this.schemes = schemes;
  }

  get current(): HtmlElement {
    return this.open.at(-1) ?? this.root;
  }

  get isInSvg(): boolean {
    return this.open.some((element) => element.tag === "svg");
  }

  close(tag: string): void {
    const index = this.open.findLastIndex((element) => element.tag === tag);
    if (index > 0) this.open.length = index;
  }

  start({ name, rest }: Tag): void {
    while (closedBy[this.current.tag]?.has(name) === true) this.open.pop();
    if (!markupTags.has(name)) return;
    const element: HtmlElement = {
      tag: name,
      attributes: readAttributes(name, rest, this.schemes),
      children: [],
    };
    this.current.children.push(element);
    if (!voids.has(name) && !rest.trimEnd().endsWith("/"))
      this.open.push(element);
  }

  text(source: string): void {
    const { children } = this.current;
    const text = decodeEntities(source, false);
    const last = children.at(-1);
    if (typeof last === "string") children[children.length - 1] = last + text;
    else children.push(text);
  }
}

function isInline(node: HtmlNode | undefined): boolean {
  return typeof node === "string" || (node != null && inlineTags.has(node.tag));
}

function collapseWhitespace(element: HtmlElement, isInSvg: boolean): void {
  const isTextContainer = textContainers.has(element.tag);
  element.children = element.children.filter(
    (child, index, children) =>
      typeof child !== "string" ||
      isTextContainer ||
      child.trim() !== "" ||
      (!isInSvg &&
        isInline(children[index - 1]) &&
        isInline(children[index + 1])),
  );
  for (const child of element.children)
    if (typeof child !== "string")
      collapseWhitespace(child, isInSvg || child.tag === "svg");
}

type Source = { html: string; lower: string; tree: Tree };

function skipDropped({ html, lower }: Source, tag: Tag): number {
  if (voids.has(tag.name) || tag.rest.trimEnd().endsWith("/")) return tag.end;
  const close = lower.indexOf(`</${tag.name}`, tag.end);
  return close === -1
    ? html.length
    : (readTag(html, close)?.end ?? html.length);
}

function step(source: Source, index: number): number {
  const { html, tree } = source;
  const next = html.indexOf("<", index);
  if (next !== index) {
    const end = next === -1 ? html.length : next;
    tree.text(html.slice(index, end));
    return end;
  }
  const end = skipped(html, index);
  if (end != null) return end;
  const tag = readTag(html, index);
  if (tag == null) {
    tree.text("<");
    return index + 1;
  }
  if (tag.isEnd) tree.close(tag.name);
  else if (dropped.has(tag.name) && !(tag.name === "title" && tree.isInSvg))
    return skipDropped(source, tag);
  else tree.start(tag);
  return tag.end;
}

export function parseHtml(
  html: string,
  { schemes = [] }: { schemes?: ReadonlyArray<string> } = {},
): Array<HtmlNode> {
  const tree = new Tree(
    new Set([
      ...defaultSchemes,
      ...schemes.map((scheme) => scheme.toLowerCase()),
    ]),
  );
  const source: Source = {
    html,
    lower: html.replaceAll(/[A-Z]+/g, (letters) => letters.toLowerCase()),
    tree,
  };
  let index = 0;
  while (index < html.length) index = step(source, index);
  collapseWhitespace(tree.root, false);
  return tree.root.children;
}
