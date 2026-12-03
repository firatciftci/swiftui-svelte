import type { Component } from "svelte";
import { flushSync } from "svelte";
import type { MirrorNode } from "./test-host.ts";
import {
  installBridge,
  lastMount,
  mountComponent,
  native,
  dispatch as send,
  serialize,
  settle,
} from "./test-host.ts";

export type NativeNode = MirrorNode;

export type Screen = {
  readonly root: NativeNode;
  getByText: (text: string | RegExp) => NativeNode;
  queryByText: (text: string | RegExp) => NativeNode | undefined;
  getAllByText: (text: string | RegExp) => Array<NativeNode>;
  getByTestId: (id: string) => NativeNode;
  queryByTestId: (id: string) => NativeNode | undefined;
  getAllByName: (name: string) => Array<NativeNode>;
  tap: (node: NativeNode) => Promise<void>;
  dispatch: (
    node: NativeNode,
    type: string,
    payload?: unknown,
  ) => Promise<void>;
  serialize: () => string;
  unmount: () => void;
};

const mounted = new Set<() => void>();

function* walk(node: NativeNode): Generator<NativeNode> {
  yield node;
  for (const child of node.children) yield* walk(child);
}

function textOf(node: NativeNode): string {
  let text = "";
  for (const child of node.children)
    if (child.kind === "text") text += child.text;
  return text.trim();
}

function isMatch(text: string, expected: string | RegExp): boolean {
  return typeof expected === "string" ? text === expected : expected.test(text);
}

function describe(expected: string | RegExp): string {
  return typeof expected === "string"
    ? JSON.stringify(expected)
    : String(expected);
}

function target(node: NativeNode): { node: NativeNode; type: string } {
  for (
    let current: NativeNode | null = node;
    current != null;
    current = current.parent
  ) {
    if (current.kind !== "element") continue;
    if (current.name === "button") return { node: current, type: "click" };
    const listens = current.attributes.get("listens");
    if (Array.isArray(listens) && listens.includes("tap"))
      return { node: current, type: "tap" };
  }
  throw new Error(
    `tap() needs a button or an element with onclick, but <${node.name}> isn't inside one.`,
  );
}

async function update(): Promise<void> {
  flushSync();
  await settle();
}

export async function render<Props extends Record<string, unknown>>(
  component: Component<Props>,
  ...[props]: Record<string, never> extends Props
    ? [props?: Props]
    : [props: Props]
): Promise<Screen> {
  if (!Object.hasOwn(globalThis, "__nativeCommit")) installBridge();
  const stop = mountComponent(component, props);
  const id = lastMount();
  await update();
  const unmount = (): void => {
    if (!mounted.delete(unmount)) return;
    stop();
    flushSync();
  };
  mounted.add(unmount);
  const root = (): NativeNode => {
    const node = mounted.has(unmount) ? native.roots.get(id) : undefined;
    if (node == null) throw new Error("The component isn't mounted.");
    return node;
  };
  const all = (isWanted: (node: NativeNode) => boolean): Array<NativeNode> =>
    [...walk(root())].filter(
      (node) => node.kind === "element" && isWanted(node),
    );
  const one = (
    found: Array<NativeNode>,
    query: string,
  ): NativeNode | undefined => {
    if (found.length > 1)
      throw new Error(
        `Found ${String(found.length)} elements with ${query}. Use a getAll query, or give one element a testid.\n\n${serialize(root())}`,
      );
    return found[0];
  };
  const get = (node: NativeNode | undefined, query: string): NativeNode => {
    if (node == null)
      throw new Error(
        `Found no element with ${query}.\n\n${serialize(root())}`,
      );
    return node;
  };
  const getAllByText = (text: string | RegExp): Array<NativeNode> =>
    all((node) => isMatch(textOf(node), text));
  const queryByText = (text: string | RegExp): NativeNode | undefined =>
    one(getAllByText(text), `the text ${describe(text)}`);
  const queryByTestId = (testId: string): NativeNode | undefined =>
    one(
      all((node) => node.attributes.get("testid") === testId),
      `the testid ${JSON.stringify(testId)}`,
    );
  const dispatch = async (
    node: NativeNode,
    type: string,
    payload: unknown = null,
  ): Promise<void> => {
    send(node, type, payload);
    await update();
  };
  return {
    get root() {
      return root();
    },
    getByText: (text) => get(queryByText(text), `the text ${describe(text)}`),
    queryByText,
    getAllByText,
    getByTestId: (testId) =>
      get(queryByTestId(testId), `the testid ${JSON.stringify(testId)}`),
    queryByTestId,
    getAllByName: (name) => all((node) => node.name === name),
    tap: async (node) => {
      const tapped = target(node);
      await dispatch(
        tapped.node,
        tapped.type,
        tapped.type === "tap" ? { x: 0, y: 0 } : null,
      );
    },
    dispatch,
    serialize: () => serialize(root()),
    unmount,
  };
}

export function cleanup(): void {
  for (const unmount of mounted) unmount();
}
