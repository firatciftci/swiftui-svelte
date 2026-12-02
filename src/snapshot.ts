import { opcodes, protocol } from "./protocol.ts";

export type SnapshotValue = string | number | boolean | null;

export type SnapshotHeader = {
  format: 1;
  protocol: number;
  component: string;
  props: Record<string, unknown>;
  bundle: { bytes: number };
  storage: Record<string, Array<string | null>>;
  keys: Array<string>;
  variants: Array<Record<string, SnapshotValue>>;
};

export type Snapshot = { header: SnapshotHeader; commits: Array<string> };

export function formatSnapshot({ header, commits }: Snapshot): string {
  return `${[JSON.stringify(header), ...commits].join("\n")}\n`;
}

export function parseSnapshot(text: string): Snapshot {
  const [header = "", ...commits] = text.trimEnd().split("\n");
  return { header: JSON.parse(header) as SnapshotHeader, commits };
}

export type SnapshotNode = {
  id: number;
  name: string | null;
  text: string;
  attributes: Array<[string, unknown]>;
  children: Array<SnapshotNode>;
};

export type SnapshotTree = {
  root: number;
  mount: number;
  children: Array<SnapshotNode>;
};

const tabs = { container: "tabview", tab: "tab", group: "tabsection" };

class Reader {
  private readonly tokens: Array<unknown>;
  private index = 0;
  readonly names: Array<string> = [];

  constructor(tokens: Array<unknown>) {
    this.tokens = tokens;
  }

  get isDone(): boolean {
    return this.index >= this.tokens.length;
  }

  value(): unknown {
    if (this.isDone) throw new RangeError("The snapshot batch ends early.");
    return this.tokens[this.index++];
  }

  int(): number {
    const value = this.value();
    if (typeof value !== "number" || !Number.isSafeInteger(value))
      throw new TypeError(`Expected an integer, got ${JSON.stringify(value)}.`);
    return value;
  }

  string(): string {
    const value = this.value();
    if (typeof value !== "string")
      throw new TypeError(`Expected a string, got ${JSON.stringify(value)}.`);
    return value;
  }

  name(): string {
    const ref = this.int();
    const name = this.names[ref];
    if (name == null) throw new RangeError(`Unknown name ${String(ref)}.`);
    return name;
  }

  node(): SnapshotNode {
    const id = this.int();
    if (id < 0)
      return {
        id: -id,
        name: null,
        text: this.string(),
        attributes: [],
        children: [],
      };
    const name = this.name();
    const attributes: Array<[string, unknown]> = [];
    const attributeCount = this.int();
    for (let index = 0; index < attributeCount; index++)
      attributes.push([this.name(), this.value()]);
    const children: Array<SnapshotNode> = [];
    const childCount = this.int();
    for (let index = 0; index < childCount; index++) children.push(this.node());
    return { id, name, text: "", attributes, children };
  }
}

export function parseSnapshotCommit(commit: string): SnapshotTree {
  const tokens: unknown = JSON.parse(commit);
  if (!Array.isArray(tokens))
    throw new TypeError("The snapshot batch isn't an array.");
  const reader = new Reader(tokens);
  const tree: SnapshotTree = { root: 0, mount: 0, children: [] };
  while (!reader.isDone) {
    const opcode = reader.int();
    if (opcode === opcodes.name) {
      reader.names.push(reader.string());
    } else if (opcode === opcodes.root) {
      tree.root = reader.int();
      if (reader.int() !== protocol)
        throw new RangeError("The snapshot batch uses another protocol.");
      tree.mount = reader.int();
    } else if (opcode === opcodes.adopt && tree.root !== 0) {
      if (reader.int() !== tree.root || reader.int() !== 0)
        throw new RangeError("A snapshot adopts only children of its root.");
      tree.children.push(reader.node());
    } else {
      throw new RangeError(
        `A snapshot batch can't hold opcode ${String(opcode)}.`,
      );
    }
  }
  if (tree.root === 0) throw new RangeError("The snapshot batch has no root.");
  return tree;
}

export function encodeSnapshotCommit(tree: SnapshotTree): string {
  const names = new Map<string, number>();
  const tokens: Array<unknown> = [];
  const nameRef = (name: string): number => {
    let ref = names.get(name);
    if (ref == null) {
      ref = names.size;
      names.set(name, ref);
      tokens.push(opcodes.name, name);
    }
    return ref;
  };
  const encode = (node: SnapshotNode, record: Array<unknown>): void => {
    if (node.name == null) {
      record.push(-node.id, node.text);
      return;
    }
    record.push(node.id, nameRef(node.name), node.attributes.length);
    for (const [name, value] of node.attributes)
      record.push(nameRef(name), value);
    record.push(node.children.length);
    for (const child of node.children) encode(child, record);
  };
  tokens.push(opcodes.root, tree.root, protocol, tree.mount);
  for (const child of tree.children) {
    const record: Array<unknown> = [];
    encode(child, record);
    tokens.push(opcodes.adopt, tree.root, 0, ...record);
  }
  return JSON.stringify(tokens);
}

function attribute(node: SnapshotNode, name: string): unknown {
  return node.attributes.find(([key]) => key === name)?.[1];
}

function tabsIn(children: Array<SnapshotNode>): Array<SnapshotNode> {
  const found: Array<SnapshotNode> = [];
  for (const child of children) {
    if (child.name === tabs.tab) found.push(child);
    else if (child.name === tabs.group)
      found.push(...child.children.filter((tab) => tab.name === tabs.tab));
  }
  return found;
}

function selectedTab(
  node: SnapshotNode,
  all: Array<SnapshotNode>,
): SnapshotNode | undefined {
  const selected = attribute(node, "selection");
  if (selected == null) return all[0];
  const value = JSON.stringify(selected);
  return all.find(
    (tab, index) => JSON.stringify(attribute(tab, "value") ?? index) === value,
  );
}

function hideUnselectedTabs(node: SnapshotNode): SnapshotNode {
  const children = node.children.map((child) => hideUnselectedTabs(child));
  if (node.name !== tabs.container) return { ...node, children };
  const selected = selectedTab(node, tabsIn(children));
  const strip = (child: SnapshotNode): SnapshotNode =>
    child !== selected && child.name === tabs.tab
      ? { ...child, children: [] }
      : child;
  return {
    ...node,
    children: children.map((child) =>
      child.name === tabs.group
        ? { ...child, children: child.children.map((tab) => strip(tab)) }
        : strip(child),
    ),
  };
}

export function hideOffscreen(tree: SnapshotTree): SnapshotTree {
  return {
    ...tree,
    children: tree.children.map((child) => hideUnselectedTabs(child)),
  };
}
