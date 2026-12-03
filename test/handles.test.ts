import { readFileSync } from "node:fs";
import { createRequire } from "node:module";
import { flushSync } from "svelte";
import ts from "typescript";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { elements, markupElements } from "@sveltenative/swiftui/known";
import renderer from "@sveltenative/swiftui/renderer";
import {
  byTestId,
  dispatch,
  invocations,
  mountComponent,
  reset,
  settle,
} from "./bridge.ts";
import {
  dialog,
  dialogEvents,
  fields,
  formEvents,
  handles,
  nodes,
} from "./components/handle-state.svelte.ts";
import Handles from "./components/Handles.svelte";
import { resetState, state } from "./components/state.svelte.ts";

let unmount: (() => void) | undefined;

function id(testId: string): number {
  const node = byTestId(testId);
  if (node == null) throw new Error(`no ${testId}`);
  return node.id;
}

function sent(): Array<{ id: number; method: string; options: unknown }> {
  return invocations.map(({ id, method, options }) => ({
    id,
    method,
    options,
  }));
}

async function update(change: () => void): Promise<void> {
  change();
  flushSync();
  await settle();
}

function parse(file: string): ts.SourceFile {
  return ts.createSourceFile(
    file,
    readFileSync(file, "utf8"),
    ts.ScriptTarget.Latest,
    true,
  );
}

function domMembers(): Map<string, Set<string>> {
  const dom = parse(
    createRequire(import.meta.url).resolve("typescript/lib/lib.dom.d.ts"),
  );
  const declarations = new Map<string, Array<ts.InterfaceDeclaration>>();
  ts.forEachChild(dom, (node) => {
    if (!ts.isInterfaceDeclaration(node)) return;
    declarations.set(node.name.text, [
      ...(declarations.get(node.name.text) ?? []),
      node,
    ]);
  });
  const tagMap = (name: string): Map<string, string> => {
    const map = new Map<string, string>();
    const found = declarations.get(name) ?? [];
    for (const declaration of found)
      for (const member of declaration.members)
        if (ts.isPropertySignature(member) && member.type != null)
          map.set(
            member.name.getText(dom).replaceAll('"', ""),
            member.type.getText(dom),
          );
    return map;
  };
  const html = tagMap("HTMLElementTagNameMap");
  const svg = tagMap("SVGElementTagNameMap");
  const membersOf = (name: string, found = new Set<string>()): Set<string> => {
    const named = declarations.get(name) ?? [];
    for (const declaration of named) {
      for (const member of declaration.members) {
        const key = member.name?.getText(dom);
        if (key != null && !key.startsWith("[")) found.add(key);
      }
      const parents = (declaration.heritageClauses ?? []).flatMap((clause) => [
        ...clause.types,
      ]);
      for (const parent of parents)
        membersOf(parent.expression.getText(dom), found);
    }
    return found;
  };
  const tags = new Set([
    ...Object.keys(elements),
    ...Object.keys(markupElements),
  ]);
  const types = new Map<string, Set<string>>();
  for (const tag of tags) {
    const type = html.get(tag) ?? svg.get(tag) ?? "HTMLElement";
    types.set(type, membersOf(type));
  }
  return types;
}

function implementedMembers(): Set<string> {
  const found = new Set<string>();
  for (const file of ["src/renderer.ts", "src/web/events.ts"]) {
    const source = parse(file);
    const visit = (node: ts.Node): void => {
      if (
        ts.isClassDeclaration(node) &&
        ["ElementFacade", "EventTargetShim"].includes(node.name?.text ?? "")
      )
        for (const member of node.members)
          if (member.name != null && !ts.isPrivateIdentifier(member.name))
            found.add(member.name.getText(source));
      ts.forEachChild(node, visit);
    };
    visit(source);
  }
  return found;
}

beforeEach(async () => {
  reset();
  resetState();
  formEvents.length = 0;
  fields.email = "";
  unmount = mountComponent(Handles);
  flushSync();
  await settle();
});

afterEach(() => {
  unmount?.();
  unmount = undefined;
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe("element handles from bind:this", () => {
  it("gives a DOM-shaped handle that goes back to null when the element goes away", async () => {
    expect(handles.field?.tagName).toBe("INPUT");
    expect(handles.field?.value).toBe("ada");
    expect(
      Array.from(handles.list?.children ?? [], (child) => child.tagName),
    ).toEqual(["P", "P", "P"]);
    await update(() => (state.show = false));
    expect(handles.field).toBeNull();
  });

  it("sends focus, blur, and scrolling to the host", async () => {
    reset();
    handles.field?.focus();
    handles.field?.blur();
    handles.field?.scrollIntoView();
    handles.list?.lastElementChild?.scrollIntoView({
      block: "end",
      inline: "start",
      behavior: "smooth",
    });
    handles.list?.scrollTo({ top: 400 });
    handles.list?.scrollTo(10, 20);
    await settle();
    expect(sent()).toEqual([
      { id: id("field"), method: "focus", options: {} },
      { id: id("field"), method: "blur", options: {} },
      {
        id: id("field"),
        method: "scrollIntoView",
        options: { anchor: "top", animated: false },
      },
      {
        id: id("item-3"),
        method: "scrollIntoView",
        options: { anchor: "bottomLeading", animated: true },
      },
      {
        id: id("list"),
        method: "scrollTo",
        options: { y: 400, animated: false },
      },
      {
        id: id("list"),
        method: "scrollTo",
        options: { x: 10, y: 20, animated: false },
      },
    ]);
  });

  it("waits until the element exists natively", async () => {
    await update(() => (state.show = false));
    reset();
    state.show = true;
    flushSync();
    handles.field?.focus();
    await settle();
    expect(invocations).toHaveLength(1);
    expect(invocations[0]).toMatchObject({ method: "focus", known: true });
    expect(invocations[0]?.afterCommit).toBeGreaterThan(0);
  });

  it("reads getBoundingClientRect() from the host's frames and starts tracking once", async () => {
    vi.stubGlobal("__nativeFrame", (node: number) =>
      node === id("list") ? [0, 62, 402, -500] : [],
    );
    reset();
    const rect = handles.list?.getBoundingClientRect();
    expect(rect?.toJSON()).toEqual({
      x: 0,
      y: 62,
      width: 402,
      height: -500,
      top: -438,
      right: 402,
      bottom: 62,
      left: 0,
    });
    expect(handles.field?.getBoundingClientRect().toJSON()).toMatchObject({
      width: 0,
      height: 0,
    });
    handles.list?.getBoundingClientRect();
    await settle();
    expect(sent()).toEqual([
      { id: id("list"), method: "track", options: {} },
      { id: id("field"), method: "track", options: {} },
    ]);
  });

  it("tracks an element again after it leaves the host and comes back", async () => {
    const field = nodes.field as Parameters<typeof renderer.getParent>[0];
    const parent = renderer.getParent(field) as Parameters<
      typeof renderer.insert
    >[0];
    const anchor = renderer.getNextSibling(field) as Parameters<
      typeof renderer.insert
    >[2];
    handles.field?.getBoundingClientRect();
    await settle();
    renderer.insert(renderer.createFragment(), field, null);
    await settle();
    renderer.insert(parent, field, anchor);
    await settle();
    reset();
    handles.field?.getBoundingClientRect();
    await settle();
    expect(sent()).toEqual([{ id: id("field"), method: "track", options: {} }]);
  });

  it("submits, validates, and resets a form", async () => {
    const form = handles.form;
    expect([
      form?.length,
      form?.action,
      form?.method,
      form?.noValidate,
    ]).toEqual([2, "", "get", false]);
    reset();
    expect(form?.reportValidity()).toBe(false);
    form?.requestSubmit(handles.send);
    await settle();
    expect(formEvents).toEqual(["invalid", "invalid"]);
    expect(sent()).toEqual([
      { id: id("email"), method: "focus", options: {} },
      { id: id("email"), method: "focus", options: {} },
    ]);
    await update(() => (fields.email = "ada@example.com"));
    form?.requestSubmit(handles.send);
    form?.requestSubmit();
    form?.reset();
    expect(formEvents).toEqual([
      "invalid",
      "invalid",
      "submit send",
      "submit none",
      "reset",
    ]);
    expect(() => form?.requestSubmit(handles.field)).toThrow(TypeError);
  });

  it("opens and closes a dialog with showModal(), close(), and the user's dismissal", async () => {
    dialogEvents.length = 0;
    const handle = handles.dialog;
    expect(handle?.open).toBe(false);
    handle?.showModal();
    await settle();
    expect([handle?.open, dialog.isOpen]).toEqual([true, true]);
    expect(byTestId("dialog")?.attributes.get("open")).toBe(true);
    handle?.close("done");
    await settle();
    expect([handle?.open, dialog.isOpen, handle?.returnValue]).toEqual([
      false,
      false,
      "done",
    ]);
    handle?.close();
    expect(dialogEvents).toEqual([
      "toggle open",
      "toggle closed",
      "close done",
    ]);
    await update(() => (dialog.isOpen = true));
    await update(() => (dialog.confirms = true));
    handle?.requestClose();
    await update(() => dispatch(byTestId("dialog"), "cancel"));
    expect(dialog.isOpen).toBe(true);
    await update(() => (dialog.confirms = false));
    await update(() => dispatch(byTestId("dialog"), "cancel"));
    expect([handle?.open, dialog.isOpen]).toEqual([false, false]);
    expect(dialogEvents.slice(3)).toEqual([
      "cancel",
      "cancel",
      "cancel",
      "toggle closed",
      "close done",
    ]);
  });

  it("warns once when code reaches a DOM member that handles don't implement", () => {
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    const { field } = handles;
    expect(field != null && "showPicker" in field).toBe(false);
    expect(
      field == null ? null : Reflect.get(field, "showPicker"),
    ).toBeUndefined();
    expect(() => field?.showPicker()).toThrow(TypeError);
    expect(warn).toHaveBeenCalledTimes(1);
    expect(warn).toHaveBeenCalledWith(
      "Svelte Native doesn't implement showPicker() on the <input> handle from bind:this, so the handle returns undefined for it, as in production builds.",
    );
    if (field != null) Reflect.set(field, "popover", "auto");
    expect(field?.popover).toBe("auto");
    expect(warn).toHaveBeenCalledTimes(2);
  });

  it("implements every DOM member of each handle type or lists it in src/handle-gaps.json", () => {
    const implemented = implementedMembers();
    const gaps: unknown = JSON.parse(
      readFileSync("src/handle-gaps.json", "utf8"),
    );
    if (gaps == null || typeof gaps !== "object") throw new Error("no gaps");
    const listed = new Set(Object.keys(gaps));
    const members = new Set<string>();
    for (const names of domMembers().values())
      for (const name of names) members.add(name);
    const missing: Array<string> = [];
    const implementedButListed: Array<string> = [];
    const notInTheDOM: Array<string> = [];
    for (const name of members)
      if (!implemented.has(name) && !listed.has(name)) missing.push(name);
    for (const name of listed) {
      if (implemented.has(name)) implementedButListed.push(name);
      if (!members.has(name)) notInTheDOM.push(name);
    }
    expect({ missing, implementedButListed, notInTheDOM }).toEqual({
      missing: [],
      implementedButListed: [],
      notInTheDOM: [],
    });
  });
});
