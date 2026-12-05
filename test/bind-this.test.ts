import { flushSync } from "svelte";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  byTestId,
  dispatch,
  invocations,
  mountComponent,
  reset,
  settle,
} from "./bridge.ts";
import {
  attached,
  bound,
  resetBindThis,
  view,
} from "./components/bind-this-state.svelte.ts";
import BindThis from "./components/BindThis.svelte";

let unmount: (() => void) | undefined;

async function update(change: () => void): Promise<void> {
  change();
  flushSync();
  await settle();
}

function buttonId(): number {
  const node = byTestId("button");
  if (node == null) throw new Error("no button");
  return node.id;
}

function testIds(): Array<string | null> {
  return bound.refs.map((ref) => ref?.getAttribute("testid") ?? null);
}

beforeEach(async () => {
  reset();
  resetBindThis();
  unmount = mountComponent(BindThis);
  flushSync();
  await settle();
});

afterEach(() => {
  unmount?.();
  unmount = undefined;
  vi.unstubAllGlobals();
});

describe("bind:this on native elements", () => {
  it("binds an element in {#if} and goes back to null when the block removes it", async () => {
    expect(bound.div?.localName).toBe("div");
    expect(bound.functional?.tagName).toBe("I");
    await update(() => (view.show = false));
    expect([bound.div, bound.functional]).toEqual([null, null]);
    await update(() => (view.show = true));
    expect(bound.div?.localName).toBe("div");
    expect(bound.functional?.localName).toBe("i");
  });

  it("calls a getter and setter binding with the element, then with null", async () => {
    const first = bound.functional;
    expect(first).not.toBeNull();
    await update(() => (view.show = false));
    expect(bound.functional).toBeNull();
    await update(() => (view.show = true));
    expect(bound.functional).not.toBeNull();
    expect(bound.functional).not.toBe(first);
  });

  it("keeps refs[i] on the element at index i in a keyed {#each} after a pop and a reorder", async () => {
    expect(testIds()).toEqual(["item-a", "item-b", "item-c"]);
    const [a, b] = bound.refs;
    await update(() => view.items.pop());
    expect(testIds()).toEqual(["item-a", "item-b", null]);
    await update(() => view.items.reverse());
    expect(testIds().slice(0, 2)).toEqual(["item-b", "item-a"]);
    expect(bound.refs[0]).toBe(b);
    expect(bound.refs[1]).toBe(a);
    await update(() => {
      view.items.push("d");
    });
    expect(testIds()).toEqual(["item-b", "item-a", "item-d"]);
  });

  it("rebinds <svelte:element> to the new element when its tag changes", async () => {
    const section = bound.dynamic;
    expect(section?.localName).toBe("section");
    expect(byTestId("dynamic")?.name).toBe("section");
    await update(() => (view.tag = "article"));
    expect(bound.dynamic?.localName).toBe("article");
    expect(bound.dynamic).not.toBe(section);
    expect(byTestId("dynamic")?.name).toBe("article");
    await update(() => (view.tag = "section"));
    expect(bound.dynamic?.tagName).toBe("SECTION");
  });

  it("hands bind:this, {@attach}, and event.currentTarget the same element with the DOM methods", async () => {
    const { button } = bound;
    expect(button).not.toBeNull();
    expect(attached.button).toBe(button);
    dispatch(byTestId("button"), "click");
    flushSync();
    expect(view.clicked).toBe(button);
    const element = attached.button as HTMLButtonElement;
    for (const method of [
      "scrollIntoView",
      "focus",
      "getBoundingClientRect",
    ] as const)
      expect(typeof element[method]).toBe("function");
    vi.stubGlobal("__nativeFrame", (node: number) =>
      node === buttonId() ? [4, 8, 120, 44] : [],
    );
    reset();
    element.focus();
    element.scrollIntoView({ block: "center" });
    expect(element.getBoundingClientRect().toJSON()).toMatchObject({
      x: 4,
      y: 8,
      width: 120,
      height: 44,
    });
    await settle();
    expect(
      invocations.map(({ id, method, options }) => ({ id, method, options })),
    ).toEqual([
      { id: buttonId(), method: "focus", options: {} },
      {
        id: buttonId(),
        method: "scrollIntoView",
        options: { anchor: "center", animated: false },
      },
      { id: buttonId(), method: "track", options: {} },
    ]);
  });
});
