import { flushSync } from "svelte";
import { compile } from "svelte/compiler";
import { afterEach, describe, expect, it, vi } from "vitest";
import { rewriteMarkup } from "@sveltenative/swiftui/preprocess";
import { byTestId, dispatch, mountComponent, settle } from "./bridge.ts";
import Action from "./components/features/Action.svelte";
import Awaiting from "./components/features/Awaiting.svelte";
import Boundary from "./components/features/Boundary.svelte";
import BoundNodes from "./components/features/BoundNodes.svelte";
import Dynamic from "./components/features/Dynamic.svelte";
import Motion from "./components/features/Motion.svelte";
import Runes from "./components/features/Runes.svelte";
import Styled from "./components/features/Styled.svelte";

let unmount: (() => void) | undefined;

async function mount(
  component: Parameters<typeof mountComponent>[0],
  props: Record<string, unknown> = {},
): Promise<void> {
  unmount = mountComponent(component, props);
  flushSync();
  await settle();
}

function attributes(id: string): Record<string, unknown> {
  return Object.fromEntries(byTestId(id)?.attributes ?? []);
}

function text(id: string): string | undefined {
  return byTestId(id)?.children[0]?.text;
}

function rejects(source: string): string {
  try {
    rewriteMarkup(source, "A.svelte");
  } catch (error) {
    return error instanceof Error ? error.message : String(error);
  }
  return "";
}

async function tick(): Promise<void> {
  await new Promise((resolve) => setTimeout(resolve, 5));
  flushSync();
  await settle();
}

afterEach(() => {
  unmount?.();
  unmount = undefined;
});

describe("transitions and animations", () => {
  it("map svelte/transition directives to native transitions with their timing", async () => {
    await mount(Motion);
    expect(attributes("fade")).toMatchObject({
      transition: "opacity",
      animation: { type: "linear", duration: 400 },
    });
    expect(attributes("fly")).toMatchObject({
      in: [{ move: "bottom" }, "opacity"],
      out: "opacity",
      animation: { type: "easeOut", duration: 300 },
    });
    expect(attributes("fly-left")).toMatchObject({
      transition: { move: "leading" },
      animation: { type: "easeOut", duration: 400 },
    });
    expect(attributes("scale")).toMatchObject({
      transition: ["scale", "opacity"],
      animation: { type: "easeIn", duration: 400, delay: 50 },
    });
    expect(attributes("scale-from")).toMatchObject({ in: { scale: 0.9 } });
    expect(attributes("slide")).toMatchObject({
      out: [{ move: "leading" }, "opacity"],
    });
    expect(attributes("blur")).toMatchObject({
      transition: "blur",
      animation: "bouncy",
    });
  });

  it("animates a keyed each block's reordering on the element around it", async () => {
    await mount(Motion);
    expect(attributes("list")).toMatchObject({
      animated: "",
      animation: { type: "easeOut", duration: 200 },
    });
    expect(byTestId("list")?.children.map((child) => child.name)).toEqual([
      "txt",
      "txt",
      "txt",
    ]);
  });

  it("rejects transitions and animations that have no native equivalent", () => {
    expect(
      rejects(
        '<script>import { draw } from "svelte/transition";</script><pathshape transition:draw />',
      ),
    ).toBe(
      "A.svelte:1:70: transition:draw has no native equivalent. Use fade, fly, scale, slide, or blur from svelte/transition, or the transition attribute, which takes opacity, scale, slide, blur, move, and push.",
    );
    expect(
      rejects(
        "<script>function wipe() { return {}; }</script><txt in:wipe>x</txt>",
      ),
    ).toContain("in:wipe has no native equivalent.");
    expect(
      rejects(
        '<script>import { flip } from "svelte/animate";</script>{#each items as item (item)}<txt animate:spin>{item}</txt>{/each}',
      ),
    ).toContain(
      "animate:spin has no native equivalent. Use flip from svelte/animate, or set animated on the element around the {#each} block.",
    );
    expect(
      rejects(
        '<script>import { flip } from "svelte/animate";</script>{#each items as item (item)}<txt animate:flip>{item}</txt>{/each}',
      ),
    ).toContain(
      "animate:flip needs an element around its {#each} block, such as a vstack or a list.",
    );
  });
});

describe("features that need the DOM", () => {
  it("fail at compile time with the native alternative", () => {
    expect(rejects('<txt>{@html "<b>Hi</b>"}</txt>')).toBe(
      "A.svelte:1:6: {@html} needs the DOM. To show formatted text, use <txt markdown>.",
    );
    expect(rejects("<svelte:window onkeydown={() => {}} />")).toContain(
      "<svelte:window> needs the DOM. Read the view's size from env.viewportWidth",
    );
    expect(
      rejects("<svelte:document onvisibilitychange={() => {}} />"),
    ).toContain("<svelte:document> needs the DOM. For app lifecycle events");
    expect(
      rejects("<svelte:head><title>Inbox</title></svelte:head>"),
    ).toContain(
      "<svelte:head> needs the DOM. To set a screen's title, use <screen title>",
    );
    expect(rejects("<svelte:body onclick={() => {}} />")).toContain(
      "<svelte:body> needs the DOM. Put ontap or another handler on an element instead.",
    );
    expect(rejects("<svg bind:this={chart}></svg>")).toBe("");
    expect(rejects("<p bind:this={paragraph}>Hi</p>")).toBe("");
    expect(rejects("<txt bind:this={label}>Hi</txt>")).toContain(
      'bind:this doesn\'t work on <txt>. Use ref() from "@sveltenative/swiftui" with {@attach} instead.',
    );
    expect(() =>
      compile("<script>$host();</script>", {
        experimental: { customRenderer: "@sveltenative/swiftui/renderer" },
      }),
    ).toThrow(
      "`$host()` can only be used inside custom element component instances",
    );
  });
});

describe("features that work", () => {
  it("runs use: actions with the native element", async () => {
    await mount(Action);
    expect(text("action")).toBe("marked");
  });

  it("binds this to SVG and markup nodes, and clears it when they go away", async () => {
    await mount(BoundNodes);
    expect(text("bound")).toBe("svg p");
    const first = byTestId("chart")?.id;
    dispatch(byTestId("swap"), "click");
    flushSync();
    await settle();
    expect(byTestId("chart")?.id).not.toBe(first);
    expect(text("bound")).toBe("svg p");
    unmount?.();
    await mount(BoundNodes, { show: false });
    expect(text("bound")).toBe("none none");
  });

  it("renders <svelte:element> as the native element it names", async () => {
    await mount(Dynamic, { tag: "labelview" });
    expect(byTestId("dynamic")?.name).toBe("labelview");
  });

  it("renders {#await} while the promise is pending, resolved, and rejected", async () => {
    await mount(Awaiting);
    expect(text("await")).toBe("Loading");
    await tick();
    expect(text("await")).toBe("Loaded");
    unmount?.();
    await mount(Awaiting, { fails: true });
    await tick();
    expect(text("await")).toBe("Offline");
  });

  it("shows a boundary's failed snippet when a child throws", async () => {
    await mount(Boundary);
    expect(text("failed")).toBe("Broken");
  });

  it("runs $inspect and $effect.pre", async () => {
    const log = vi.spyOn(console, "log").mockImplementation(() => {});
    try {
      await mount(Runes);
      expect(text("pre")).toBe("pre 0");
      dispatch(byTestId("add"), "click");
      flushSync();
      await settle();
      expect(text("pre")).toBe("pre 0,1");
      expect(log.mock.calls.slice(0, 2)).toEqual([[0], [1]]);
    } finally {
      log.mockRestore();
    }
  });

  it("ignores a <style> block without warning about its scope class", async () => {
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    try {
      await mount(Styled);
      expect(byTestId("styled")).toBeDefined();
      expect(warn.mock.calls.flat().join("\n")).not.toContain("svelte-");
    } finally {
      warn.mockRestore();
    }
  });
});
