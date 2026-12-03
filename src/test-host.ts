import type { Component } from "svelte";
import { env } from "./env.ts";
import { mountApp } from "./index.ts";
import { opcodes, protocol } from "./protocol.ts";
import { evaluate, isBinding, resting } from "./signals-ir.ts";
import { createStorage } from "./web/storage.ts";

type Kind = "fragment" | "element" | "text";
export type MirrorNode = {
  id: number;
  kind: Kind;
  name: string;
  text: string;
  attributes: Map<string, unknown>;
  children: Array<MirrorNode>;
  parent: MirrorNode | null;
};
export type NodeRecord = {
  id: number;
  kind: "element" | "text";
  name: string;
  text: string;
  attributes: Array<[string, unknown]>;
  children: Array<NodeRecord>;
};
export type Op =
  | { op: "root"; id: number; protocol: number; mount: number }
  | { op: "insert"; parent: number; before: number; node: NodeRecord }
  | { op: "adopt"; parent: number; before: number; node: NodeRecord }
  | { op: "move"; parent: number; before: number; id: number }
  | { op: "remove"; id: number }
  | { op: "attr"; id: number; name: string; value: unknown }
  | { op: "unattr"; id: number; name: string }
  | { op: "text"; id: number; text: string }
  | { op: "name"; name: string };
type Ended = Array<[id: number, type: string]>;
export type BatchResult = "applied" | "malformed" | "incompatible";

const nodes = new Map<number, MirrorNode>();
const signalValues = new Map<number, Record<string, unknown>>();
const names: Array<string> = [];
export const commits: Array<string> = [];
export const animations: Array<string | undefined> = [];
export const completions: Array<number> = [];
export const invocations: Array<{
  id: number;
  method: string;
  options: Record<string, unknown>;
  afterCommit: number;
  known: boolean;
}> = [];
export const ops: Array<Op> = [];
export const native = {
  root: null as MirrorNode | null,
  roots: new Map<number, MirrorNode>(),
  frameRequests: 0,
  actions: [] as Array<{ mountId: number; name: string; payload: unknown }>,
  error: null as string | null,
  incompatible: null as number | null,
  delivered: [] as Array<[id: number, type: string]>,
};

type Prerendered = {
  root: MirrorNode;
  pending: Set<number>;
  claimed: Set<number>;
};

const prerendered = new Map<number, Prerendered>();
const held: Array<[id: number, type: string]> = [];

const maximumValueDepth = 512;
const maximumRecordDepth = 1024;

class Incompatible {
  readonly version: number;

  constructor(version: number) {
    this.version = version;
  }
}

function depthOf(value: unknown): number {
  if (typeof value !== "object" || value == null) return 0;
  let deepest = 0;
  const items: Array<unknown> = Array.isArray(value)
    ? value
    : Object.values(value);
  for (const item of items) deepest = Math.max(deepest, depthOf(item));
  return deepest + 1;
}

class Cursor {
  index = 0;
  readonly tokens: Array<unknown>;
  readonly names: Array<string>;

  constructor(tokens: Array<unknown>, known: Array<string>) {
    this.tokens = tokens;
    this.names = [...known];
  }

  get isDone(): boolean {
    return this.index >= this.tokens.length;
  }

  value(): unknown {
    if (this.isDone) throw new RangeError("truncated batch");
    const value = this.tokens[this.index++];
    if (depthOf(value) > maximumValueDepth)
      throw new RangeError(
        `value nested more than ${maximumValueDepth} levels deep`,
      );
    return value;
  }

  int(): number {
    const value = this.value();
    if (typeof value !== "number" || !Number.isSafeInteger(value))
      throw new TypeError(`expected an integer, got ${JSON.stringify(value)}`);
    return value;
  }

  string(): string {
    const value = this.value();
    if (typeof value !== "string")
      throw new TypeError(`expected a string, got ${JSON.stringify(value)}`);
    return value;
  }

  name(): string {
    const ref = this.int();
    const name = this.names[ref];
    if (name == null) throw new RangeError(`unknown name ${ref}`);
    return name;
  }

  record(depth = 1): NodeRecord {
    if (depth > maximumRecordDepth)
      throw new RangeError(
        `node record nested more than ${maximumRecordDepth} levels deep`,
      );
    const id = this.int();
    if (id === 0) throw new RangeError("node record with ID 0");
    if (id < 0) {
      return {
        id: -id,
        kind: "text",
        name: "",
        text: this.string(),
        attributes: [],
        children: [],
      };
    }
    const name = this.name();
    const attributes: Array<[string, unknown]> = [];
    const attributeCount = this.int();
    for (let index = 0; index < attributeCount; index++)
      attributes.push([this.name(), this.value()]);
    const children: Array<NodeRecord> = [];
    const childCount = this.int();
    for (let index = 0; index < childCount; index++)
      children.push(this.record(depth + 1));
    return { id, kind: "element", name, text: "", attributes, children };
  }

  op(): Op {
    const opcode = this.int();
    switch (opcode) {
      case opcodes.root: {
        const id = this.int();
        const version = this.int();
        if (version !== protocol) throw new Incompatible(version);
        return { op: "root", id, protocol: version, mount: this.int() };
      }
      case opcodes.insert:
      case opcodes.adopt: {
        return {
          op: opcode === opcodes.insert ? "insert" : "adopt",
          parent: this.int(),
          before: this.int(),
          node: this.record(),
        };
      }
      case opcodes.move: {
        return {
          op: "move",
          parent: this.int(),
          before: this.int(),
          id: this.int(),
        };
      }
      case opcodes.remove: {
        return { op: "remove", id: this.int() };
      }
      case opcodes.attr: {
        return {
          op: "attr",
          id: this.int(),
          name: this.name(),
          value: this.value(),
        };
      }
      case opcodes.unattr: {
        return { op: "unattr", id: this.int(), name: this.name() };
      }
      case opcodes.text: {
        return { op: "text", id: this.int(), text: this.string() };
      }
      case opcodes.name: {
        const name = this.string();
        this.names.push(name);
        return { op: "name", name };
      }
      default: {
        throw new RangeError(`unknown opcode ${opcode}`);
      }
    }
  }
}

function isPrerendered(id: number): boolean {
  for (const { pending } of prerendered.values())
    if (pending.has(id)) return true;
  return false;
}

function unmark(id: number, undo: Undo, isClaimed: boolean): void {
  for (const { pending, claimed } of prerendered.values()) {
    if (!pending.delete(id)) continue;
    undo.push(() => pending.add(id));
    if (!isClaimed) continue;
    claimed.add(id);
    undo.push(() => claimed.delete(id));
  }
}

function checkFresh(record: NodeRecord, seen = new Set<number>()): void {
  if (
    (nodes.has(record.id) && !isPrerendered(record.id)) ||
    seen.has(record.id)
  )
    throw new Error(`node ${record.id} sent twice`);
  seen.add(record.id);
  for (const child of record.children) checkFresh(child, seen);
}

function release(id: number, undo: Undo): void {
  const node = nodes.get(id);
  unmark(id, undo, false);
  if (node == null) return;
  undo.push(restorer(node), () => nodes.set(id, node));
  detach(node);
  nodes.delete(id);
}

function releaseRecord(record: NodeRecord, undo: Undo): void {
  if (isPrerendered(record.id)) release(record.id, undo);
  for (const child of record.children) releaseRecord(child, undo);
}

function claim(record: NodeRecord, undo: Undo): MirrorNode | undefined {
  const node = nodes.get(record.id);
  if (node == null || !isPrerendered(record.id)) return undefined;
  if (node.kind !== record.kind || node.name !== record.name) {
    release(record.id, undo);
    return undefined;
  }
  unmark(record.id, undo, true);
  const { attributes, text } = node;
  const children = [...node.children];
  undo.push(() => {
    node.attributes = attributes;
    node.text = text;
    node.children = children;
    for (const child of children) child.parent = node;
  });
  node.attributes = new Map(
    record.attributes.filter(([, value]) => value !== null),
  );
  node.text = record.text;
  return node;
}

function adoptRecord(
  record: NodeRecord,
  undo: Undo,
  seen: Set<number>,
): MirrorNode {
  if (seen.has(record.id)) throw new Error(`node ${record.id} sent twice`);
  seen.add(record.id);
  const claimed = claim(record, undo);
  if (claimed == null && nodes.has(record.id))
    throw new Error(`adopt of node ${record.id}, which already exists`);
  const node: MirrorNode = claimed ?? {
    id: record.id,
    kind: record.kind,
    name: record.name,
    text: record.text,
    attributes: new Map(
      record.attributes.filter(([, value]) => value !== null),
    ),
    children: [],
    parent: null,
  };
  if (claimed == null) {
    nodes.set(node.id, node);
    undo.push(() => nodes.delete(node.id));
  }
  const children: Array<MirrorNode> = [];
  for (const child of record.children) {
    const adopted = adoptRecord(child, undo, seen);
    undo.push(restorer(adopted));
    detach(adopted);
    children.push(adopted);
  }
  for (const child of node.children) child.parent = null;
  node.children = children;
  for (const child of children) child.parent = node;
  return node;
}

function build(record: NodeRecord): MirrorNode {
  const node: MirrorNode = {
    id: record.id,
    kind: record.kind,
    name: record.name,
    text: record.text,
    attributes: new Map(
      record.attributes.filter(([, value]) => value !== null),
    ),
    children: [],
    parent: null,
  };
  nodes.set(node.id, node);
  for (const child of record.children) {
    const built = build(child);
    built.parent = node;
    node.children.push(built);
  }
  return node;
}

function forget(node: MirrorNode): void {
  nodes.delete(node.id);
  for (const child of node.children) forget(child);
}

function remember(node: MirrorNode): void {
  nodes.set(node.id, node);
  for (const child of node.children) remember(child);
}

function detach(node: MirrorNode): void {
  const { parent } = node;
  if (parent == null) return;
  parent.children.splice(parent.children.indexOf(node), 1);
  node.parent = null;
}

function existing(id: number): MirrorNode {
  const node = nodes.get(id);
  if (node == null) throw new Error(`unknown node ${id}`);
  return node;
}

function place(parent: MirrorNode, node: MirrorNode, before: number): void {
  const anchor = before === 0 ? null : existing(before);
  if (anchor != null && anchor.parent !== parent)
    throw new Error(`anchor ${before} not in parent`);
  detach(node);
  const index =
    anchor == null ? parent.children.length : parent.children.indexOf(anchor);
  parent.children.splice(index, 0, node);
  node.parent = parent;
}

function restorer(node: MirrorNode): () => void {
  const { parent } = node;
  const index = parent?.children.indexOf(node) ?? -1;
  return () => {
    detach(node);
    if (parent == null) return;
    parent.children.splice(index, 0, node);
    node.parent = parent;
  };
}

function rootsRestorer(): () => void {
  const root = native.root;
  const roots = new Map(native.roots);
  return () => {
    native.root = root;
    native.roots = roots;
  };
}

function isAncestor(ancestor: MirrorNode, node: MirrorNode): boolean {
  for (let current: MirrorNode | null = node; current != null;) {
    if (current === ancestor) return true;
    current = current.parent;
  }
  return false;
}

type Undo = Array<() => void>;

function performRoot(op: Extract<Op, { op: "root" }>, undo: Undo): undefined {
  const previous = nodes.get(op.id);
  undo.push(rootsRestorer(), () => {
    if (previous == null) nodes.delete(op.id);
  });
  const root: MirrorNode = previous ?? {
    id: op.id,
    kind: "fragment",
    name: "",
    text: "",
    attributes: new Map(),
    children: [],
    parent: null,
  };
  nodes.set(op.id, root);
  native.roots.set(op.mount, root);
  native.root = root;
}

function performInsert(
  op: Extract<Op, { op: "insert" }>,
  undo: Undo,
): MirrorNode {
  const parent = existing(op.parent);
  checkFresh(op.node);
  releaseRecord(op.node, undo);
  const node = build(op.node);
  undo.push(() => {
    detach(node);
    forget(node);
  });
  place(parent, node, op.before);
  return node;
}

function performAdopt(
  op: Extract<Op, { op: "adopt" }>,
  undo: Undo,
): MirrorNode {
  const parent = existing(op.parent);
  const node = adoptRecord(op.node, undo, new Set());
  undo.push(restorer(node));
  place(parent, node, op.before);
  return node;
}

function performMove(op: Extract<Op, { op: "move" }>, undo: Undo): undefined {
  const parent = existing(op.parent);
  const node = nodes.get(op.id);
  if (node == null) return;
  if (isAncestor(node, parent))
    throw new Error(`move of node ${op.id} into its own subtree`);
  undo.push(restorer(node));
  place(parent, node, op.before);
}

function performRemove(
  op: Extract<Op, { op: "remove" }>,
  undo: Undo,
): MirrorNode | undefined {
  const node = nodes.get(op.id);
  if (node == null) return undefined;
  undo.push(restorer(node), rootsRestorer(), () => remember(node));
  detach(node);
  forget(node);
  for (const [mount, entry] of prerendered) {
    if (entry.root !== node) continue;
    prerendered.delete(mount);
    undo.push(() => prerendered.set(mount, entry));
    for (const id of entry.pending) {
      const prerenderedNode = nodes.get(id);
      if (prerenderedNode == null) continue;
      nodes.delete(id);
      undo.push(() => nodes.set(id, prerenderedNode));
    }
  }
  for (const [mount, root] of native.roots) {
    if (root === node) native.roots.delete(mount);
  }
  if (native.root === node) native.root = null;
  return node;
}

function performAttribute(
  op: Extract<Op, { op: "attr" | "unattr" }>,
  undo: Undo,
): undefined {
  const node = nodes.get(op.id);
  if (node == null) return;
  const hasPrevious = node.attributes.has(op.name);
  const previous = node.attributes.get(op.name);
  undo.push(() => {
    if (hasPrevious) node.attributes.set(op.name, previous);
    else node.attributes.delete(op.name);
  });
  if (op.op === "unattr" || op.value === null) node.attributes.delete(op.name);
  else node.attributes.set(op.name, op.value);
}

function performText(op: Extract<Op, { op: "text" }>, undo: Undo): undefined {
  const node = nodes.get(op.id);
  if (node?.kind !== "text") return;
  const previous = node.text;
  undo.push(() => (node.text = previous));
  node.text = op.text;
}

function perform(op: Op, undo: Undo): MirrorNode | undefined {
  switch (op.op) {
    case "root": {
      return performRoot(op, undo);
    }
    case "insert": {
      return performInsert(op, undo);
    }
    case "adopt": {
      return performAdopt(op, undo);
    }
    case "move": {
      return performMove(op, undo);
    }
    case "remove": {
      return performRemove(op, undo);
    }
    case "attr":
    case "unattr": {
      return performAttribute(op, undo);
    }
    case "text": {
      return performText(op, undo);
    }
    case "name": {
      return undefined;
    }
  }
}

function decodeBatch(json: string): { ops: Array<Op>; names: Array<string> } {
  const tokens: unknown = JSON.parse(json);
  if (!Array.isArray(tokens)) throw new TypeError("the batch isn't an array");
  const cursor = new Cursor(tokens, names);
  const decoded: Array<Op> = [];
  while (!cursor.isDone) decoded.push(cursor.op());
  return { ops: decoded, names: cursor.names };
}

function performAll(batch: Array<Op>, ended: Ended): void {
  const undo: Undo = [];
  try {
    for (const op of batch) {
      const node = perform(op, undo);
      if (op.op === "adopt") continue;
      const type = op.op === "insert" ? "introend" : "outroend";
      if (node != null && isTransitioned(node) && isListening(node, type))
        ended.push([node.id, type]);
    }
  } catch (error) {
    for (const step of undo.toReversed()) step();
    throw error;
  }
}

export function decode(json: string): Array<Op> {
  const batch = decodeBatch(json);
  names.length = 0;
  for (const name of batch.names) names.push(name);
  return batch.ops;
}

export function applyBatch(json: string, ended: Ended = []): BatchResult {
  let batch: ReturnType<typeof decodeBatch>;
  const finished: Ended = [];
  try {
    batch = decodeBatch(json);
    performAll(batch.ops, finished);
  } catch (error) {
    if (error instanceof Incompatible) {
      native.incompatible = error.version;
      return "incompatible";
    }
    native.error = error instanceof Error ? error.message : String(error);
    return "malformed";
  }
  names.length = 0;
  for (const name of batch.names) names.push(name);
  for (const op of batch.ops) if (op.op === "root") hydrated(op.mount);
  if (batch.ops.some((op) => op.op === "root")) native.incompatible = null;
  native.error = null;
  for (const op of batch.ops) ops.push(op);
  for (const end of finished) ended.push(end);
  return "applied";
}

function hydrated(mount: number): void {
  const entry = prerendered.get(mount);
  if (entry == null) return;
  prerendered.delete(mount);
  for (const id of entry.pending) {
    const node = nodes.get(id);
    if (node == null) continue;
    detach(node);
    nodes.delete(id);
  }
  if (native.roots.get(mount) !== entry.root) nodes.delete(entry.root.id);
  native.delivered = held.filter(([id]) => entry.claimed.has(id));
  held.length = 0;
}

export function showSnapshot(commit: string, mount: number): void {
  const tokens: unknown = JSON.parse(commit);
  if (!Array.isArray(tokens))
    throw new TypeError("the snapshot isn't an array");
  const cursor = new Cursor(tokens, []);
  const entry: Prerendered = {
    root: {
      id: 0,
      kind: "fragment",
      name: "",
      text: "",
      attributes: new Map(),
      children: [],
      parent: null,
    },
    pending: new Set(),
    claimed: new Set(),
  };
  const mark = (node: MirrorNode): void => {
    entry.pending.add(node.id);
    for (const child of node.children) mark(child);
  };
  while (!cursor.isDone) {
    const op = cursor.op();
    if (op.op === "root") {
      entry.root.id = op.id;
      nodes.set(op.id, entry.root);
    } else if (op.op === "insert" || op.op === "adopt") {
      checkFresh(op.node);
      const node = build(op.node);
      place(existing(op.parent), node, op.before);
      mark(node);
    } else if (op.op !== "name") {
      throw new Error(`a snapshot can't hold ${op.op}`);
    }
  }
  prerendered.set(mount, entry);
  native.roots.set(mount, entry.root);
  native.root = entry.root;
}

export function nodeWithID(id: number): MirrorNode | undefined {
  return nodes.get(id);
}

export function holdEvent(id: number, type: string): void {
  if (isPrerendered(id)) held.push([id, type]);
}

export function restart(): void {
  nodes.clear();
  names.length = 0;
  prerendered.clear();
  held.length = 0;
  native.delivered = [];
  native.root = null;
  native.roots = new Map();
  native.error = null;
  native.incompatible = null;
}

export function latestRoot(): MirrorNode | null {
  let latest: number | undefined;
  for (const mount of native.roots.keys())
    if (latest == null || mount > latest) latest = mount;
  return latest == null ? null : (native.roots.get(latest) ?? null);
}

function canonical(value: unknown): string {
  if (Array.isArray(value))
    return `[${value.map((item) => canonical(item)).join(",")}]`;
  if (value != null && typeof value === "object") {
    const entries = Object.entries(value).toSorted(([a], [b]) =>
      a < b ? -1 : 1,
    );
    return `{${entries.map(([key, item]) => `${JSON.stringify(key)}:${canonical(item)}`).join(",")}}`;
  }
  return JSON.stringify(value);
}

export function serialize(
  node: MirrorNode | null = native.root,
  depth = 0,
): string {
  if (node == null) return "";
  const indent = "  ".repeat(depth);
  let line: string;
  if (node.kind === "element") {
    const attributes = [...node.attributes]
      .toSorted(([a], [b]) => (a < b ? -1 : 1))
      .map(([key, value]) => ` ${key}=${canonical(value)}`)
      .join("");
    line = `${indent}<${node.name}${attributes}>`;
  } else if (node.kind === "fragment") {
    line = `${indent}#fragment`;
  } else {
    line = `${indent}#${node.kind} ${JSON.stringify(node.text)}`;
  }
  return [
    line,
    ...node.children.map((child) => serialize(child, depth + 1)),
  ].join("\n");
}

export function find(
  name: string,
  node: MirrorNode | null = native.root,
): MirrorNode | undefined {
  if (node == null) return undefined;
  if (node.kind === "element" && node.name === name) return node;
  for (const child of node.children) {
    const found = find(name, child);
    if (found != null) return found;
  }
  return undefined;
}

export function findAll(
  name: string,
  node: MirrorNode | null = native.root,
): Array<MirrorNode> {
  if (node == null) return [];
  const own = node.kind === "element" && node.name === name ? [node] : [];
  return [...own, ...node.children.flatMap((child) => findAll(name, child))];
}

export function reset(): void {
  commits.length = 0;
  animations.length = 0;
  completions.length = 0;
  invocations.length = 0;
  ops.length = 0;
  signalValues.clear();
}

function isTransitioned(node: MirrorNode): boolean {
  return ["transition", "in", "out"].some((name) => node.attributes.has(name));
}

function isListening(node: MirrorNode, type: string): boolean {
  const listened = node.attributes.get("listens");
  return Array.isArray(listened) && listened.includes(type);
}

export async function settle(): Promise<void> {
  for (let index = 0; index < 3; index++) await Promise.resolve();
}

export function dispatch(
  node: MirrorNode | undefined,
  type: string,
  payload: unknown = null,
): void {
  if (node == null) throw new Error(`no node to dispatch ${type}`);
  globalThis.__svelteDispatch(node.id, type, payload);
}

export function attribute(node: MirrorNode | undefined, name: string): unknown {
  const value = node?.attributes.get(name);
  if (!isBinding(value)) return value;
  return evaluate(value, {
    source: (id) => signalValues.get(id),
    environment: () => env,
    time: () => performance.now() / 1000,
  });
}

export function drive(
  node: MirrorNode | undefined,
  kind: "drag" | "scroll",
  values: Record<string, unknown>,
  phase: "change" | "end" | "settle" = "change",
): void {
  const declared = node?.attributes.get("signals");
  const source = (Array.isArray(declared) ? declared : []).find(
    (item: { kind?: unknown }) => item.kind === kind,
  ) as { id: number; live: boolean; end: boolean } | undefined;
  if (source == null) throw new Error(`no ${kind} signal to drive`);
  const final = { ...resting[kind], ...signalValues.get(source.id), ...values };
  signalValues.set(source.id, phase === "end" ? resting[kind] : final);
  if (phase === "settle" || source.live || (phase === "end" && source.end))
    globalThis.__svelteSignal(source.id, final, phase);
}

export function edit(
  node: MirrorNode | undefined,
  type: string,
  name: string,
  value: unknown,
): void {
  node?.attributes.set(name, value);
  dispatch(node, type, value);
}

export function byTestId(id: string): MirrorNode | undefined {
  const search = (node: MirrorNode): MirrorNode | undefined => {
    if (node.attributes.get("testid") === id) return node;
    for (const child of node.children) {
      const found = search(child);
      if (found != null) return found;
    }
    return undefined;
  };
  return native.root == null ? undefined : search(native.root);
}

export function frame(time: number): void {
  globalThis.__svelteFrame(time);
}

const mounts = { next: 1 };

export function mountComponent(
  component: Component<never>,
  props: Record<string, unknown> = {},
  actions: Array<string> = [],
  hydrate?: number,
): () => void {
  const id = mounts.next++;
  const name = `component${id}`;
  mountApp({ [name]: component });
  globalThis.__svelteMount(
    id,
    name,
    JSON.stringify({ props, actions, hydrate }),
  );
  globalThis.__svelteAppEvent("launch", null);
  return () => globalThis.__svelteUnmount(id);
}

export function lastMount(): number {
  return mounts.next - 1;
}

export function installBridge(): void {
  Object.assign(globalThis, {
    localStorage: createStorage([]),
    __nativeCommit(
      json: string,
      animation?: string,
      completion?: number,
    ): void {
      commits.push(json);
      animations.push(animation);
      const ended: Ended = [];
      if (applyBatch(json, ended) === "malformed")
        throw new Error(`The batch is malformed: ${native.error ?? ""}`);
      if (completion != null) completions.push(completion);
      if (completion == null && ended.length === 0) return;
      queueMicrotask(() => {
        for (const [id, type] of ended)
          globalThis.__svelteDispatch(id, type, null);
        if (completion != null) globalThis.__svelteAnimationEnd(completion);
      });
    },
    __nativeNow: (): number => performance.now(),
    __nativeTimeOrigin: performance.timeOrigin,
    __nativeAction(mountId: number, name: string, json: string): void {
      native.actions.push({ mountId, name, payload: JSON.parse(json) });
    },
    __nativeRequestFrame(): void {
      native.frameRequests++;
    },
    __nativeInvoke(id: number, method: string, json: string): void {
      invocations.push({
        id,
        method,
        options: JSON.parse(json) as Record<string, unknown>,
        afterCommit: commits.length,
        known: nodes.has(id),
      });
    },
  });
}
