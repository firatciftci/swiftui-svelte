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

export function decodeEntities(text: string): string {
  if (!text.includes("&")) return text;
  return text.replaceAll(
    /&(#x[\da-f]{1,6}|#\d{1,7}|[a-z][a-z\d]{1,31});?/gi,
    (entity, body: string) => {
      if (body.startsWith("#")) {
        const isHex = body[1] === "x" || body[1] === "X";
        const code = Number.parseInt(
          body.slice(isHex ? 2 : 1),
          isHex ? 16 : 10,
        );
        return code > 0 &&
          code <= 0x10_ff_ff &&
          (code < 0xd8_00 || code > 0xdf_ff)
          ? String.fromCodePoint(code)
          : "�";
      }
      return named[body] ?? entity;
    },
  );
}

function isSafeUrl(value: string): boolean {
  const scheme = /^\s*([a-z][a-z\d+.-]*):/i.exec(value)?.[1]?.toLowerCase();
  return (
    scheme == null || ["http", "https", "mailto", "tel", "sms"].includes(scheme)
  );
}

function readAttributes(source: string): Record<string, string> {
  const attributes: Record<string, string> = {};
  const pattern =
    /([^\s"'<>/=]+)(?:\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s"'=<>`]+)))?/g;
  for (const match of source.matchAll(pattern)) {
    const lower = match[1]?.toLowerCase();
    const name = lower == null ? null : (svgAttributes.get(lower) ?? lower);
    if (
      name == null ||
      lower?.startsWith("on") === true ||
      Object.hasOwn(attributes, name)
    )
      continue;
    const value = decodeEntities(match[2] ?? match[3] ?? match[4] ?? "");
    if (urlAttributes.has(name) && !isSafeUrl(value)) continue;
    attributes[name] = value;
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
  readonly root: HtmlElement = { tag: "", attributes: {}, children: [] };

  constructor() {
    this.open = [this.root];
  }

  get current(): HtmlElement {
    return this.open.at(-1) ?? this.root;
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
      attributes: readAttributes(rest),
      children: [],
    };
    this.current.children.push(element);
    if (!voids.has(name) && !rest.trimEnd().endsWith("/"))
      this.open.push(element);
  }

  text(source: string): void {
    const parent = this.current;
    const text = decodeEntities(source);
    if (!textContainers.has(parent.tag) && text.trim() === "") return;
    const last = parent.children.at(-1);
    if (typeof last === "string")
      parent.children[parent.children.length - 1] = last + text;
    else parent.children.push(text);
  }
}

function skipDropped(html: string, tag: Tag): number {
  if (voids.has(tag.name) || tag.rest.trimEnd().endsWith("/")) return tag.end;
  const close = html.toLowerCase().indexOf(`</${tag.name}`, tag.end);
  return close === -1
    ? html.length
    : (readTag(html, close)?.end ?? html.length);
}

function step(html: string, index: number, tree: Tree): number {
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
  else if (dropped.has(tag.name)) return skipDropped(html, tag);
  else tree.start(tag);
  return tag.end;
}

export function parseHtml(html: string): Array<HtmlNode> {
  const tree = new Tree();
  let index = 0;
  while (index < html.length) index = step(html, index, tree);
  return tree.root.children;
}
