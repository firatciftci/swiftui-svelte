import type { AST, PreprocessorGroup } from "svelte/compiler";
import MagicString from "magic-string";
import path from "node:path";
import { parse } from "svelte/compiler";

type Node = AST.Fragment["nodes"][number];
type Element = AST.RegularElement;

export const elements: Readonly<Record<string, string>> = {
  "sn-actions": "SnActions",
  "sn-context-menu": "SnContextMenu",
  "sn-drag-image": "SnDragImage",
  "sn-empty": "SnEmpty",
  "sn-icon": "SnIcon",
  "sn-label": "SnLabel",
  "sn-link": "SnLink",
  "sn-list": "SnList",
  "sn-menu": "SnMenu",
  "sn-screen": "SnScreen",
  "sn-search": "SnSearch",
  "sn-section": "SnSection",
  "sn-stack": "SnStack",
  "sn-tab": "SnTab",
  "sn-tabs": "SnTabs",
  "sn-toolbar": "SnToolbar",
  "sn-toolbar-spacer": "SnToolbarSpacer",
  vstack: "SnVStack",
  hstack: "SnHStack",
};

const slots: Readonly<Record<string, Readonly<Record<string, string>>>> = {
  "sn-label": { "sn-icon": "sn_icon" },
  "sn-menu": { label: "sn_label" },
  "sn-section": { header: "sn_header", footer: "sn_footer" },
};

const wrappers = new Set(["header", "footer", "label"]);
const rowContainers = new Set(["sn-list", "sn-section"]);
const notRows = new Set([
  "sn-toolbar",
  "sn-search",
  "sn-swipe-actions",
  "sn-section-actions",
  "dialog",
]);

const folder = path
  .join(import.meta.dirname, "elements")
  .split(path.sep)
  .join("/");

function componentOf(name: string): string | null {
  if (Object.hasOwn(elements, name)) return elements[name] ?? null;
  return name.startsWith("sn-") || name.startsWith("ios:")
    ? "Passthrough"
    : null;
}

function isElement(node: Node): node is Element {
  return node.type === "RegularElement";
}

function isBlank(node: Node): boolean {
  return (
    (node.type === "Text" && node.data.trim() === "") || node.type === "Comment"
  );
}

function fragmentsOf(node: Node): Array<AST.Fragment> {
  switch (node.type) {
    case "IfBlock": {
      return [node.consequent, node.alternate].filter((part) => part != null);
    }
    case "EachBlock": {
      return [node.body, node.fallback].filter((part) => part != null);
    }
    case "AwaitBlock": {
      return [node.pending, node.then, node.catch].filter(
        (part) => part != null,
      );
    }
    case "KeyBlock": {
      return [node.fragment];
    }
    default: {
      return [];
    }
  }
}

function slotOf(
  node: Node,
  accepted: Readonly<Record<string, string>>,
): string | null {
  if (isElement(node)) return accepted[node.name] ?? null;
  if (node.type !== "IfBlock") return null;
  const names = new Set<string | null>();
  for (const fragment of fragmentsOf(node)) {
    for (const child of fragment.nodes) {
      if (!isBlank(child)) names.add(slotOf(child, accepted));
    }
  }
  const [only] = names;
  return only != null && names.size === 1 ? only : null;
}

const tags = new RegExp(
  `<(?:sn-|ios:|${Object.keys(elements)
    .filter((name) => !name.startsWith("sn-"))
    .join("|")})`,
);

const skippedKeys = new Set(["metadata", "loc", "expression"]);

type Edit = { content: string; s: MagicString; used: Map<string, string> };

function rename(edit: Edit, element: Element, component: string): void {
  const local = `SvelteNative_${component}`;
  edit.used.set(local, `${folder}/${component}.svelte`);
  const open = element.start + 1;
  edit.s.overwrite(open, open + element.name.length, local);
  if (edit.content.slice(element.start, element.end).endsWith("/>")) return;
  const close = edit.content.lastIndexOf(`</${element.name}`, element.end);
  edit.s.overwrite(close + 2, close + 2 + element.name.length, local);
}

function isWrapper(element: Element): boolean {
  if (element.name !== "sn-icon") return wrappers.has(element.name);
  return element.attributes.every(
    (attribute) =>
      !(attribute.type === "Attribute" && attribute.name === "name"),
  );
}

function isRow(node: Node): boolean {
  switch (node.type) {
    case "RegularElement": {
      return !notRows.has(node.name) && !node.name.startsWith("ios:");
    }
    case "Component":
    case "SvelteComponent":
    case "SvelteElement":
    case "RenderTag":
    case "ExpressionTag":
    case "HtmlTag": {
      return true;
    }
    case "Text": {
      return node.data.trim() !== "";
    }
    default: {
      return false;
    }
  }
}

function slotContent(edit: Edit, node: Node): string {
  if (!isElement(node) || !isWrapper(node))
    return edit.s.slice(node.start, node.end);
  const head = node.fragment.nodes[0];
  const tail = node.fragment.nodes.at(-1);
  return head == null || tail == null ? "" : edit.s.slice(head.start, tail.end);
}

function hoist(
  edit: Edit,
  element: Element,
  accepted: Readonly<Record<string, string>>,
): Set<Node> {
  const moved = new Set<Node>();
  const first = element.fragment.nodes[0];
  if (first == null) return moved;
  const groups = new Map<string, Array<string>>();
  for (const child of element.fragment.nodes) {
    const slot = slotOf(child, accepted);
    if (slot == null) continue;
    groups.set(slot, [...(groups.get(slot) ?? []), slotContent(edit, child)]);
    edit.s.remove(child.start, child.end);
    moved.add(child);
  }
  const snippets = [...groups]
    .map(([slot, parts]) => `{#snippet ${slot}()}${parts.join("")}{/snippet}`)
    .join("");
  if (snippets !== "") edit.s.appendLeft(first.start, snippets);
  return moved;
}

function wrapRows(edit: Edit, fragment: AST.Fragment, skip: Set<Node>): void {
  for (const node of fragment.nodes) {
    if (skip.has(node)) continue;
    const parts = fragmentsOf(node);
    for (const part of parts) wrapRows(edit, part, skip);
    if (parts.length > 0 || !isRow(node)) continue;
    edit.s.appendRight(node.start, '<li class="sn-row">');
    edit.s.appendLeft(node.end, "</li>");
  }
}

function renameTestID(edit: Edit, element: Element): void {
  for (const attribute of element.attributes) {
    if (attribute.type === "Attribute" && attribute.name === "testid")
      edit.s.overwrite(attribute.start, attribute.start + 6, "data-testid");
  }
}

function transform(edit: Edit, element: Element): void {
  visit(edit, element.fragment);
  const component = componentOf(element.name);
  if (component == null) {
    renameTestID(edit, element);
    return;
  }
  const accepted = slots[element.name];
  const moved =
    accepted == null ? new Set<Node>() : hoist(edit, element, accepted);
  if (rowContainers.has(element.name)) wrapRows(edit, element.fragment, moved);
  rename(edit, element, component);
}

function visit(edit: Edit, node: unknown): void {
  if (node == null || typeof node !== "object") return;
  if (Array.isArray(node)) {
    for (const child of node) visit(edit, child);
    return;
  }
  if ("type" in node && node.type === "RegularElement") {
    transform(edit, node as Element);
    return;
  }
  for (const [key, child] of Object.entries(node)) {
    if (!skippedKeys.has(key)) visit(edit, child);
  }
}

function addImports(edit: Edit, root: AST.Root): void {
  if (edit.used.size === 0) return;
  const imports = [...edit.used]
    .map(([local, file]) => `import ${local} from ${JSON.stringify(file)};`)
    .join("\n");
  if (root.instance != null) {
    const start = edit.content.indexOf(">", root.instance.start) + 1;
    edit.s.appendLeft(start, `\n${imports}\n`);
    return;
  }
  const isTypeScript = root.module?.attributes.some(
    (attribute) => attribute.name === "lang",
  );
  edit.s.prepend(
    `<script${isTypeScript === true ? ' lang="ts"' : ""}>\n${imports}\n</script>\n`,
  );
}

export function svelteNativeWebPreprocess(): PreprocessorGroup {
  return {
    name: "sveltenative-web",
    markup({ content, filename }) {
      if (!tags.test(content) && !content.includes("testid")) return;
      const root = parse(content, { modern: true });
      const edit: Edit = {
        content,
        s: new MagicString(content),
        used: new Map(),
      };
      visit(edit, root.fragment);
      if (!edit.s.hasChanged()) return;
      addImports(edit, root);
      return {
        code: edit.s.toString(),
        map: edit.s.generateMap({ hires: true, source: filename }),
      };
    },
  };
}
