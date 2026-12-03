import { JSDOM } from "jsdom";
import { is_boolean_attribute } from "svelte/src/utils.js";
import type { NodeRecord, Op } from "../../src/test-host.ts";
import { handleOf } from "../../src/renderer.ts";
import { decode, installBridge } from "../../src/test-host.ts";

const dom = new JSDOM("<!doctype html><html><head></head><body></body></html>");
export const window = dom.window;
const { document } = window;

const queue = queueMicrotask;
const commits = new Set<VoidFunction>();

Reflect.set(globalThis, "queueMicrotask", (callback: VoidFunction) => {
  if (callback.name !== "commit") {
    queue(callback);
    return;
  }
  commits.add(callback);
  queue(() => {
    if (commits.delete(callback)) callback();
  });
});

export function commit(): void {
  for (const callback of commits) {
    commits.delete(callback);
    callback();
  }
}

const nodes = new Map<number, Node>();
const ids = new WeakMap<Node, number>();
const listened = new WeakMap<Element, ReadonlyArray<unknown>>();
const roots = new Map<number, HTMLElement>();
const properties = new Set(["value", "checked", "selected", "indeterminate"]);

function isControl(element: Element): boolean {
  return (
    element instanceof window.HTMLInputElement ||
    element instanceof window.HTMLTextAreaElement ||
    element instanceof window.HTMLSelectElement
  );
}

function isBoolean(name: string): boolean {
  return is_boolean_attribute(name) || name === "hidden" || name === "inert";
}

function text(value: unknown): string {
  if (value == null) return "";
  return typeof value === "object" ? JSON.stringify(value) : String(value);
}

const selectValues = new WeakMap<HTMLSelectElement, unknown>();

function reconcile(select: HTMLSelectElement): void {
  if (!selectValues.has(select)) return;
  const value = selectValues.get(select);
  if (!select.multiple) {
    select.value = text(value);
    return;
  }
  const values = Array.isArray(value)
    ? value.map((item) => text(item))
    : [text(value)];
  for (const option of select.options)
    option.selected = values.includes(option.value);
}

function project(element: Element, name: string, value: unknown): void {
  if (name === "value" && element instanceof window.HTMLSelectElement) {
    selectValues.set(element, value);
    reconcile(element);
    return;
  }
  if (name === "listens") {
    listened.set(element, Array.isArray(value) ? value : []);
    return;
  }
  if (properties.has(name) && isControl(element)) {
    Reflect.set(
      element,
      name,
      name === "value"
        ? text(value)
        : value != null && value !== false && value !== "false",
    );
    return;
  }
  const isPresent = value != null && value !== false;
  if (!isPresent || isBoolean(name)) element.toggleAttribute(name, isPresent);
  else element.setAttribute(name, text(value));
}

function unproject(element: Element, name: string): void {
  if (name === "value" && element instanceof window.HTMLSelectElement)
    selectValues.delete(element);
  if (name === "listens") listened.delete(element);
  else if (properties.has(name) && isControl(element))
    Reflect.set(element, name, name === "value" ? "" : false);
  else element.removeAttribute(name);
}

const svg = "http://www.w3.org/2000/svg";

function namespaceOf(name: string, parent: Node): string | null {
  if (name === "svg") return svg;
  if (parent instanceof window.Element && parent.namespaceURI === svg)
    return parent.localName === "foreignObject" ? null : svg;
  return null;
}

function build(record: NodeRecord, parent: Node): Node {
  let node: Node;
  if (record.kind === "text") node = document.createTextNode(record.text);
  else {
    const namespace = namespaceOf(record.name, parent);
    const element =
      namespace == null
        ? document.createElement(record.name)
        : document.createElementNS(namespace, record.name);
    for (const child of record.children) element.append(build(child, element));
    for (const [name, value] of record.attributes)
      project(element, name, value);
    node = element;
  }
  nodes.set(record.id, node);
  ids.set(node, record.id);
  return node;
}

function forget(node: Node): void {
  const id = ids.get(node);
  if (id != null) nodes.delete(id);
  for (const child of node.childNodes) forget(child);
}

function existing(id: number): Node {
  const node = nodes.get(id);
  if (node == null) throw new Error(`The host has no node ${id}.`);
  return node;
}

function element(id: number): Element {
  const node = existing(id);
  if (!(node instanceof window.Element))
    throw new TypeError(`Node ${id} isn't an element.`);
  return node;
}

function anchor(before: number): Node | null {
  return before === 0 ? null : existing(before);
}

function apply(op: Op): void {
  switch (op.op) {
    case "root": {
      const root = document.createElement("main");
      document.body.append(root);
      nodes.set(op.id, root);
      ids.set(root, op.id);
      roots.set(op.mount, root);
      break;
    }
    case "insert": {
      const parent = existing(op.parent);
      parent.insertBefore(build(op.node, parent), anchor(op.before));
      break;
    }
    case "adopt": {
      throw new TypeError("The Svelte test host doesn't hydrate snapshots.");
    }
    case "move": {
      existing(op.parent).insertBefore(existing(op.id), anchor(op.before));
      break;
    }
    case "remove": {
      const node = existing(op.id);
      forget(node);
      (node as ChildNode).remove();
      break;
    }
    case "attr": {
      project(element(op.id), op.name, op.value);
      break;
    }
    case "unattr": {
      unproject(element(op.id), op.name);
      break;
    }
    case "text": {
      const node = existing(op.id);
      node.textContent = op.text;
      break;
    }
    case "name": {
      break;
    }
  }
}

function isTransitioned(node: Element): boolean {
  return ["transition", "in", "out"].some((name) => node.hasAttribute(name));
}

function payloadOf(node: Node, type: string): unknown {
  if (type !== "input" && type !== "change") return null;
  if (node instanceof window.HTMLInputElement) {
    if (node.type === "checkbox" || node.type === "radio") return node.checked;
    if (node.type === "number" || node.type === "range")
      return node.value === "" ? null : node.valueAsNumber;
    return node.value;
  }
  if (node instanceof window.HTMLSelectElement && node.multiple)
    return [...node.selectedOptions].map((option) => option.value);
  if (
    node instanceof window.HTMLTextAreaElement ||
    node instanceof window.HTMLSelectElement
  )
    return node.value;
  return null;
}

function forward(node: Node, type: string): void {
  const id = ids.get(node);
  if (id != null) globalThis.__svelteDispatch(id, type, payloadOf(node, type));
}

const reading = { isApplying: false };

function current(): void {
  if (!reading.isApplying) commit();
}

const reads: Array<[prototype: object, names: Array<string>]> = [
  [
    window.Node.prototype,
    [
      "textContent",
      "childNodes",
      "firstChild",
      "lastChild",
      "nextSibling",
      "previousSibling",
      "parentNode",
      "parentElement",
      "nodeValue",
      "contains",
    ],
  ],
  [
    window.Element.prototype,
    [
      "innerHTML",
      "outerHTML",
      "children",
      "firstElementChild",
      "lastElementChild",
      "nextElementSibling",
      "previousElementSibling",
      "attributes",
      "getAttribute",
      "hasAttribute",
      "className",
      "classList",
      "id",
      "querySelector",
      "querySelectorAll",
      "getElementsByTagName",
      "getElementsByClassName",
      "closest",
      "matches",
    ],
  ],
  [window.HTMLElement.prototype, ["style", "dataset", "hidden", "title"]],
  [window.CharacterData.prototype, ["data"]],
  [
    window.Document.prototype,
    ["querySelector", "querySelectorAll", "activeElement"],
  ],
  [
    window.HTMLInputElement.prototype,
    ["value", "checked", "valueAsNumber", "indeterminate", "type", "disabled"],
  ],
  [window.HTMLTextAreaElement.prototype, ["value", "disabled"]],
  [
    window.HTMLSelectElement.prototype,
    ["value", "selectedIndex", "selectedOptions", "options", "disabled"],
  ],
  [window.HTMLOptionElement.prototype, ["selected", "value"]],
  [window.HTMLButtonElement.prototype, ["disabled"]],
];

for (const [prototype, names] of reads) {
  for (const name of names) {
    const descriptor = Object.getOwnPropertyDescriptor(prototype, name);
    if (descriptor == null) throw new Error(`jsdom has no ${name}.`);
    const get = Reflect.get(descriptor, "get") as (() => unknown) | undefined;
    const value = descriptor.value as unknown;
    if (get != null)
      Object.defineProperty(prototype, name, {
        ...descriptor,
        get(this: unknown) {
          current();
          return Reflect.apply(get, this, []);
        },
      });
    else if (typeof value === "function")
      Object.defineProperty(prototype, name, {
        ...descriptor,
        value(this: unknown, ...args: Array<unknown>) {
          current();
          return Reflect.apply(value, this, args) as unknown;
        },
      });
  }
}

const dispatch = Reflect.get<EventTarget, "dispatchEvent">(
  window.EventTarget.prototype,
  "dispatchEvent",
);
window.EventTarget.prototype.dispatchEvent = function (
  this: EventTarget,
  event: Event,
): boolean {
  const isCheckable =
    this instanceof window.HTMLInputElement &&
    (this.type === "checkbox" || this.type === "radio");
  const wasChecked = isCheckable && this.checked;
  const isDispatched =
    !(event instanceof window.Event) || Reflect.apply(dispatch, this, [event]);
  if (this instanceof window.Node) forward(this, event.type);
  if (isCheckable && event.type === "click" && this.checked !== wasChecked) {
    forward(this, "input");
    forward(this, "change");
  }
  return isDispatched;
};

window.HTMLElement.prototype.click = function (this: HTMLElement): void {
  if (
    this instanceof window.HTMLInputElement &&
    (this.type === "checkbox" || this.type === "radio")
  ) {
    this.checked = this.type === "radio" || !this.checked;
    forward(this, "click");
    forward(this, "input");
    forward(this, "change");
    return;
  }
  forward(this, "click");
};

const events = [
  "UIEvent",
  "MouseEvent",
  "PointerEvent",
  "KeyboardEvent",
  "FocusEvent",
  "InputEvent",
  "WheelEvent",
  "SubmitEvent",
  "CompositionEvent",
] as const;

const handles = new WeakMap<Node, object>();

function handleFor(node: Node): object | undefined {
  const known = handles.get(node);
  if (known != null) return known;
  const id = ids.get(node);
  const handle = id == null ? undefined : handleOf(id);
  if (handle != null) handles.set(node, handle);
  return handle;
}

function reflectHandles(): void {
  const base = Object.getPrototypeOf(window.EventTarget.prototype) as object;
  const fallback = new Proxy(base, {
    get(target, key, receiver) {
      if (
        typeof key === "symbol" ||
        Reflect.has(target, key) ||
        !(receiver instanceof window.Node)
      )
        return Reflect.get(target, key, receiver) as unknown;
      const handle = handleFor(receiver);
      return handle != null && Object.hasOwn(handle, key)
        ? (Reflect.get(handle, key) as unknown)
        : undefined;
    },
  });
  Object.setPrototypeOf(window.EventTarget.prototype, fallback);
}

export function install(): void {
  installBridge();
  reflectHandles();
  for (const name of events)
    if (!Reflect.has(globalThis, name))
      Object.assign(globalThis, { [name]: window[name] as unknown });
  Object.assign(globalThis, {
    __nativeCommit(
      json: string,
      _animation?: string,
      completion?: number,
    ): void {
      const ended: Array<[id: number, type: string]> = [];
      reading.isApplying = true;
      try {
        for (const op of decode(json)) {
          const removed = op.op === "remove" ? nodes.get(op.id) : undefined;
          apply(op);
          const node = op.op === "insert" ? nodes.get(op.node.id) : removed;
          const type = op.op === "insert" ? "introend" : "outroend";
          if (
            node instanceof window.Element &&
            isTransitioned(node) &&
            listened.get(node)?.includes(type) === true
          )
            ended.push([ids.get(node) ?? 0, type]);
        }
        for (const root of roots.values())
          for (const select of root.querySelectorAll("select"))
            reconcile(select);
      } finally {
        reading.isApplying = false;
      }
      if (completion == null && ended.length === 0) return;
      queueMicrotask(() => {
        for (const [id, type] of ended)
          globalThis.__svelteDispatch(id, type, null);
        if (completion != null) globalThis.__svelteAnimationEnd(completion);
      });
    },
    __nativeInvoke(): void {},
  });
}

export function rootOf(mount: number): HTMLElement {
  const root = roots.get(mount);
  if (root == null) throw new Error(`Mount ${mount} has no root.`);
  return root;
}
