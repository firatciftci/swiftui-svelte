import { flushSync } from "svelte";
import { afterEach, describe, expect, it } from "vitest";
import type { State } from "../src/tailwind/runtime.ts";
import { resolveClasses } from "../src/tailwind/runtime.ts";
import { styleUsage } from "../src/tailwind/styles.ts";
import { compileStylesheet } from "../src/tailwind/stylesheet.ts";
import { byTestId, mountComponent, settle } from "./bridge.ts";
import Inline from "./components/styles/Inline.svelte";
import Moved from "./components/styles/Moved.svelte";
import Sheet from "./components/styles/Sheet.svelte";
import { resetStyled, styled } from "./components/styles/state.svelte.ts";

let unmount: (() => void) | undefined;

afterEach(() => {
  unmount?.();
  unmount = undefined;
  resetStyled();
  __svelteEnvironment(JSON.stringify({ colorScheme: "light" }));
});

async function render(
  component: Parameters<typeof mountComponent>[0],
  props: Record<string, unknown> = {},
): Promise<(next: Partial<typeof styled>) => Promise<void>> {
  unmount = mountComponent(component, props);
  flushSync();
  await settle();
  return async (next) => {
    Object.assign(styled, next);
    flushSync();
    await settle();
  };
}

function attribute(id: string, name: string): unknown {
  return byTestId(id)?.attributes.get(name);
}

const edges = (vertical: number, horizontal: number) => ({
  top: vertical,
  leading: horizontal,
  bottom: vertical,
  trailing: horizontal,
});

describe("<style> blocks", () => {
  it("applies a component's rules as native attributes", async () => {
    await render(Sheet);
    expect(attribute("card", "padding")).toEqual(edges(8, 16));
    expect(attribute("card", "background")).toBe("#eeeeee");
    expect(attribute("card", "radius")).toBe(12);
    expect(byTestId("card")?.attributes.has("class")).toBe(false);
  });

  it("matches descendant and child selectors against the element's ancestors", async () => {
    await render(Sheet);
    expect(attribute("inside", "color")).toBe("#0000ff");
    expect(attribute("outside", "color")).toBeUndefined();
    expect(attribute("button", "hovered")).toEqual({ opacity: 0.5 });
  });

  it("follows media queries and class changes", async () => {
    const update = await render(Sheet);
    expect(attribute("inside", "weight")).toBeUndefined();
    await update({ highlighted: true });
    expect(attribute("inside", "weight")).toBe("bold");
    __svelteEnvironment(JSON.stringify({ colorScheme: "dark" }));
    await settle();
    expect(attribute("card", "background")).toBe("#222222");
  });

  it("re-resolves descendants when an ancestor's classes change", async () => {
    const update = await render(Moved);
    expect(attribute("label", "color")).toBeUndefined();
    await update({ inCard: true });
    expect(attribute("label", "color")).toBe("#0000ff");
    await update({ inCard: false });
    expect(attribute("label", "color")).toBeUndefined();
  });
});

describe("style attributes", () => {
  it("lets an inline style win over the stylesheet, and keeps the rest", async () => {
    await render(Inline);
    expect(attribute("fixed", "padding")).toEqual(edges(4, 4));
    expect(attribute("fixed", "background")).toBe("#ff0000");
    expect(attribute("fixed", "color")).toBe("#00ff00");
  });

  it("maps dynamic values and style: directives as they change", async () => {
    const update = await render(Inline);
    expect(attribute("dynamic", "width")).toBe(100);
    expect(attribute("dynamic", "opacity")).toBeUndefined();
    await update({ width: 150, faded: true });
    expect(attribute("dynamic", "width")).toBe(150);
    expect(attribute("dynamic", "opacity")).toBe(0.5);
  });

  it("styles a span inside text", async () => {
    await render(Inline);
    expect(attribute("span", "color")).toBe("#ff0000");
  });

  it("lets an explicit attribute win over the style attribute", async () => {
    await render(Inline, { padding: 0 });
    expect(attribute("explicit", "padding")).toBe(0);
  });
});

describe("compiling CSS", () => {
  it("expands shorthands and keeps CSS sizing", () => {
    const { tokens, warnings } = compileStylesheet(
      ".a.svelte-x { margin: 1px 2px 3px; border-radius: 4px 4px 0 0; transform: rotate(10deg) scale(2); color: red; background-color: hsl(120, 100%, 25%); width: 40px; text-decoration: underline; font-family: Georgia, serif; }",
      "A.svelte",
    );
    expect(warnings).toEqual([]);
    const state: State = {
      dark: false,
      width: 390,
      height: 844,
      reduceMotion: false,
      rtl: false,
      disabled: false,
      platform: "ios",
      idiom: "phone",
      increaseContrast: false,
      insets: { top: 0, right: 0, bottom: 0, left: 0 },
      pixelRatio: 3,
      fontScale: 1,
      containers: {},
    };
    const { attrs } = resolveClasses(
      { tokens, statics: {}, breakpoints: [] },
      "txt",
      "a svelte-x",
      state,
    );
    expect(attrs).toMatchObject({
      margin: { top: 1, trailing: 2, bottom: 3, leading: 2 },
      clipshape: { topLeading: 4, topTrailing: 4 },
      rotation: 10,
      scale: 2,
      color: "#ff0000",
      background: "#008000",
      width: 40,
      underline: true,
      fontname: "Georgia",
    });
    expect(attrs).not.toHaveProperty("boxsizing");
  });

  it("follows a light color scheme query and ignores focus states", () => {
    const { tokens, warnings } = compileStylesheet(
      "@media (prefers-color-scheme: light) { .a.svelte-x { opacity: 0.5; } } .a.svelte-x:focus { opacity: 1; }",
      "A.svelte",
    );
    expect(warnings).toEqual([]);
    expect(tokens.a).toEqual([
      expect.objectContaining({ attrs: { opacity: 0.5 }, when: ["light"] }),
    ]);
  });

  it("warns about properties and selectors that have no native equivalent", () => {
    const { warnings } = compileStylesheet(
      ".a.svelte-x { transition: opacity 0.2s; } .a.svelte-x + .b.svelte-x { color: blue; }",
      "A.svelte",
    );
    expect(warnings).toEqual([
      expect.stringContaining('"transition: opacity 0.2s" in A.svelte'),
      expect.stringContaining('".a + .b" in A.svelte'),
    ]);
  });
});

describe("style usage", () => {
  it("finds fixed style strings and dynamic styles in a component", () => {
    expect(
      styleUsage(
        '<vstack style="padding: 4px" /><txt style="color: red">a</txt>',
      ),
    ).toEqual({ fixed: ["padding: 4px", "color: red"], dynamic: false });
    expect(styleUsage('<vstack style="width: {w}px" />').dynamic).toBe(true);
    expect(styleUsage("<vstack style={css} />").dynamic).toBe(true);
    expect(styleUsage("<vstack style:width={w} />").dynamic).toBe(true);
    expect(styleUsage("<vstack {style} />").dynamic).toBe(true);
    expect(styleUsage("<vstack {...rest} />").dynamic).toBe(false);
    expect(styleUsage('<Card style="padding: 4px" />').fixed).toEqual([
      "padding: 4px",
    ]);
    expect(styleUsage("<Card style={css} />").dynamic).toBe(true);
    expect(styleUsage('<path style="fill: red" />')).toEqual({
      fixed: [],
      dynamic: false,
    });
  });
});
