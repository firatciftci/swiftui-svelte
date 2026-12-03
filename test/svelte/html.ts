import { assert } from "vitest";
import { window } from "./host.ts";

const { document, Node } = window;

function clean(node: Element, preserveComments: boolean): void {
  let previous: ChildNode | null = null;
  let hasElements = false;
  const attributes = [...node.attributes].toSorted((a, b) =>
    a.name.localeCompare(b.name),
  );
  for (const { name } of attributes)
    if (name !== "xmlns") node.removeAttribute(name);
  for (const { name, value } of attributes) {
    if (name === "class") {
      const kept = value
        .split(/\s+/)
        .filter((token) => token !== "" && !/^svelte-\w+$/.test(token))
        .join(" ");
      if (kept !== "") node.setAttribute(name, kept);
    } else node.setAttribute(name, value);
  }
  const children = [...node.childNodes];
  for (const child of children) {
    if (child.nodeType === Node.TEXT_NODE) {
      const text = child as Text;
      if (
        node.namespaceURI === "http://www.w3.org/2000/svg" &&
        node.tagName !== "text" &&
        node.tagName !== "tspan"
      ) {
        text.remove();
        continue;
      }
      text.data = text.data.replaceAll(/\s+/g, " ");
      if (previous?.nodeType === Node.TEXT_NODE) {
        const before = previous as Text;
        before.data = `${before.data}${text.data}`.replaceAll(/\s+/g, " ");
        text.remove();
        continue;
      }
    }
    if (!preserveComments && child.nodeType === Node.COMMENT_NODE) {
      child.remove();
      continue;
    }
    if (
      child.nodeType === Node.ELEMENT_NODE ||
      child.nodeType === Node.COMMENT_NODE
    ) {
      if (previous?.nodeType === Node.TEXT_NODE) {
        const before = previous as Text;
        before.data = before.data.replace(/^\s+$/, "\n");
      } else if (
        previous?.nodeType === Node.ELEMENT_NODE ||
        previous?.nodeType === Node.COMMENT_NODE
      )
        child.before(document.createTextNode("\n"));
      if (child.nodeType === Node.ELEMENT_NODE) {
        hasElements = true;
        clean(child as Element, preserveComments);
      }
    }
    previous = child;
  }
  const { firstChild, lastChild } = node;
  if (firstChild?.nodeType === Node.TEXT_NODE)
    (firstChild as Text).data = (firstChild as Text).data.trimStart();
  if (lastChild?.nodeType === Node.TEXT_NODE)
    (lastChild as Text).data = (lastChild as Text).data.trimEnd();
  if (hasElements && node.parentNode != null)
    node.innerHTML = `\n  ${node.innerHTML.replaceAll("\n", "\n  ")}\n`;
}

function normalize(html: string, preserveComments = false): string {
  const node = document.createElement("div");
  node.innerHTML = html.trim();
  clean(node, preserveComments);
  return node.innerHTML;
}

function stripComments(html: string, preserveComments: boolean): string {
  return html
    .trim()
    .replaceAll("\r\n", "\n")
    .replaceAll(/<!(?:--.*?--|.*?)>/g, (comment) =>
      preserveComments ? comment : "",
    );
}

const relaxations: Array<[kind: string, relax: (html: string) => string]> = [
  ["class", (html) => html.replaceAll(/ class="[^"]*"/g, "")],
  ["style", (html) => html.replaceAll(/ style="[^"]*"/g, "")],
  ["attributes", (html) => html.replaceAll(/<([\w:-]+)(?: [^>]*)?>/g, "<$1>")],
  ["whitespace", (html) => html.replaceAll(/\s+/g, "")],
];

function differences(actual: string, expected: string): string {
  for (let mask = 1; mask < 2 ** relaxations.length; mask++) {
    const chosen = relaxations.filter(
      (_, index) => (mask & (2 ** index)) !== 0,
    );
    const relax = (html: string): string => {
      let relaxed = html;
      for (const [, change] of chosen) relaxed = change(relaxed);
      return relaxed;
    };
    if (relax(actual) === relax(expected))
      return `The host tree differs from the DOM only in ${chosen.map(([kind]) => kind).join(" and ")}.`;
  }
  return "The host tree differs from the DOM.";
}

function equal(actual: string, expected: string, message?: string): void {
  if (actual === expected) return;
  assert.deepEqual(actual, expected, message ?? differences(actual, expected));
}

export function htmlEqual(
  actual: string,
  expected: string,
  message?: string,
): void {
  equal(normalize(actual), normalize(expected), message);
}

export function htmlEqualWithOptions(
  actual: string,
  expected: string,
  options: { preserveComments?: boolean; withoutNormalizeHtml?: boolean },
  message?: string,
): void {
  const isPreserveComments = options.preserveComments ?? false;
  if (options.withoutNormalizeHtml === true)
    equal(
      stripComments(actual, options.preserveComments !== false),
      stripComments(expected, options.preserveComments !== false),
      message,
    );
  else
    equal(
      normalize(actual.trim(), isPreserveComments),
      normalize(expected.trim(), isPreserveComments),
      message,
    );
}
