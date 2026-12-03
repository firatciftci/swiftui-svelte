import { flushSync } from "svelte";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { rewriteMarkup } from "@sveltenative/swiftui/preprocess";
import { PointerEventShim } from "@sveltenative/swiftui/web/events";
import { byTestId, dispatch, mountComponent, reset, settle } from "./bridge.ts";
import { handles, log } from "./components/on.ts";
import OnDirectives from "./components/OnDirectives.svelte";

let unmount: (() => void) | undefined;

async function click(id: string): Promise<void> {
  dispatch(byTestId(id), "click", null);
  flushSync();
  await settle();
}

function rewrite(source: string): string {
  return rewriteMarkup(source, "Test.svelte")?.code ?? source;
}

beforeEach(async () => {
  reset();
  log.length = 0;
  unmount = mountComponent(OnDirectives);
  flushSync();
  await settle();
});

afterEach(() => {
  unmount?.();
  unmount = undefined;
});

describe("rewriting on: directives", () => {
  it("turns an element's directives into one handler per event", () => {
    expect(
      rewrite(
        "<button on:click={a} on:click|once|preventDefault|capture={b} on:keydown|stopPropagation|self|trusted|passive={c}>x</button>",
      ),
    ).toContain(
      '<button    onclick={__sveltenativeOn([a, "", 8])} onclickcapture={__sveltenativeOn([b, "once|preventDefault", 21])} onkeydown={__sveltenativeOn([c, "stopPropagation|self|trusted", 62])}>',
    );
  });

  it("forwards a directive without a handler through the component's dispatcher", () => {
    const code = rewrite("<button on:click>x</button>");
    expect(code).toContain(
      "const __sveltenativeForward = __sveltenativeForwarder();",
    );
    expect(code).toContain(
      'onclick={__sveltenativeOn([__sveltenativeForward, "", 8])}',
    );
  });

  it("passes a component's directives as $$events", () => {
    expect(
      rewrite(
        '<script>import Child from "./Child.svelte";</script><Child on:answer={a} on:answer|once={b} on:click />',
      ),
    ).toContain(
      '<Child    {...{ $$events: { "answer": __sveltenativeOn([a, "", 59], [b, "once", 73]), "click": __sveltenativeOn([__sveltenativeForward, "", 92]) } }}',
    );
  });

  it("runs a spread's or attribute's handler after the directives", () => {
    expect(
      rewrite("<button onclick={a} {...props} on:click={b}>x</button>"),
    ).toContain(
      'onclick={__sveltenativeOn([b, "", 31], [[a, (props)?.onclick], "", -1])}',
    );
  });
});

describe("on: directives at run time", () => {
  it("lets an event bubble to an ancestor's directive unless a modifier stops it", async () => {
    await click("plain");
    await click("stop");
    expect(log).toEqual(["outer", "stop"]);
  });

  it("applies once, preventDefault, and stopImmediatePropagation in order", async () => {
    await click("modifiers");
    await click("modifiers");
    expect(log).toEqual([["once", true], "second", "second"]);
  });

  it("calls a handler with the element as this", async () => {
    await click("this");
    expect(log).toEqual([["this", true, true]]);
  });

  it("skips untrusted events for trusted", async () => {
    await click("trusted");
    const handle = handles.get("trusted");
    handle?.dispatchEvent(new PointerEventShim("click", { bubbles: true }));
    expect(log).toEqual(["trusted"]);
  });

  it("forwards the original event to the parent's directive with the element as this", async () => {
    await click("forward");
    expect(log).toEqual([["forwarded", "click", true]]);
  });

  it("delivers a component's dispatched events once with once", async () => {
    await click("dispatch");
    await click("dispatch");
    expect(log).toEqual([["answer", 42]]);
  });

  it("runs a forwarded directive before an onclick that a runes component spreads", async () => {
    await click("runes");
    expect(log).toEqual(["directive", "attribute"]);
  });
});
