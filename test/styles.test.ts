import { flushSync } from "svelte";
import { afterEach, describe, expect, it } from "vitest";
import type { State } from "../src/tailwind/runtime.ts";
import { normalize } from "../src/tailwind/css-normalize.ts";
import { resolveClasses } from "../src/tailwind/runtime.ts";
import { compileComponent, styleUsage } from "../src/tailwind/styles.ts";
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
  __svelteEnvironment(
    JSON.stringify({
      colorScheme: "light",
      safeAreaInsets: { top: 0, leading: 0, bottom: 0, trailing: 0 },
    }),
  );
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

  it("reads reading-order as VoiceOver's sort priority, with the sign flipped", async () => {
    await render(Inline);
    expect(attribute("first", "a11ysortpriority")).toBe(2);
  });

  it("reads the safe area insets through env() and follows them", async () => {
    __svelteEnvironment(
      JSON.stringify({
        safeAreaInsets: { top: 47, leading: 0, bottom: 34, trailing: 0 },
      }),
    );
    await render(Inline);
    expect(attribute("safe", "padding")).toEqual({
      top: 55,
      bottom: 34,
      trailing: 0,
    });
    __svelteEnvironment(
      JSON.stringify({
        safeAreaInsets: { top: 0, leading: 0, bottom: 21, trailing: 84 },
      }),
    );
    await settle();
    expect(attribute("safe", "padding")).toEqual({
      top: 8,
      bottom: 21,
      trailing: 84,
    });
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
      "p",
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
      styleUsage('<vstack style="padding: 4px" /><p style="color: red">a</p>'),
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

function expand(property: string, value: string): Array<string> {
  return normalize({ property, value, important: false }).map(
    (declaration) => `${declaration.property}: ${declaration.value}`,
  );
}

describe("shorthand expansion", () => {
  it("expands padding and margin by side", () => {
    expect(expand("padding", "1px 2px")).toEqual([
      "padding-top: 1px",
      "padding-right: 2px",
      "padding-bottom: 1px",
      "padding-left: 2px",
    ]);
    expect(expand("margin", "1px 2px 3px")).toEqual([
      "margin-top: 1px",
      "margin-right: 2px",
      "margin-bottom: 3px",
      "margin-left: 2px",
    ]);
    expect(expand("padding", "4px")).toEqual(["padding: 4px"]);
    expect(expand("padding-block", "1px 2px")).toEqual([
      "padding-top: 1px",
      "padding-bottom: 2px",
    ]);
    expect(expand("margin-inline", "3px 4px")).toEqual([
      "margin-left: 3px",
      "margin-right: 4px",
    ]);
  });

  it("expands corners, backgrounds, and text decorations", () => {
    expect(expand("border-radius", "1px 2px 3px 4px")).toEqual([
      "border-top-left-radius: 1px",
      "border-top-right-radius: 2px",
      "border-bottom-right-radius: 3px",
      "border-bottom-left-radius: 4px",
    ]);
    expect(expand("border-radius", "1px 2px / 3px")).toEqual([
      "border-radius: 1px 2px / 3px",
    ]);
    expect(expand("background", "rebeccapurple")).toEqual([
      "background-color: rebeccapurple",
    ]);
    expect(expand("background", "url(a.png)")).toEqual([
      "background: url(a.png)",
    ]);
    expect(expand("text-decoration", "underline wavy red")).toEqual([
      "text-decoration-line: underline",
    ]);
    expect(expand("text-decoration", "red")).toEqual([]);
  });

  it("splits a transform into translate, rotate, and scale", () => {
    expect(
      expand(
        "transform",
        "translate(1px, 2px) translateX(3px) translateY(4px) rotate(5deg) scale(2) scale(2, 3) scaleX(4) scaleY(5) skew(6deg)",
      ),
    ).toEqual([
      "translate: 1px 2px",
      "translate: 3px 0",
      "translate: 0 4px",
      "rotate: 5deg",
      "scale: 2",
      "scale: 2 3",
      "scale: 4 1",
      "scale: 1 5",
      "transform: skew(6deg)",
    ]);
    expect(expand("transform", "translate(1px)")).toEqual(["translate: 1px 0"]);
    expect(expand("transform", "none")).toEqual(["transform: none"]);
  });
});

describe("compileStylesheet", () => {
  it("warns about each selector it can't match natively", () => {
    const { warnings } = compileStylesheet(
      `.a + .b { opacity: 0.5 } .a ~ .b { opacity: 0.5 } [data-x] { opacity: 0.5 }
       #main { opacity: 0.5 } .a::before { opacity: 0.5 } .a:first-child { opacity: 0.5 }
       .card:hover p { opacity: 0.5 } .a:focus { opacity: 0.5 } .a:focus-visible { opacity: 0.5 }`,
      "Card.svelte",
    );
    expect(warnings).toHaveLength(7);
    for (const warning of warnings) expect(warning).toContain("Card.svelte");
  });

  it("warns about declarations without a native equivalent", () => {
    const { tokens, warnings } = compileStylesheet(
      ".a { transition: opacity 1s; opacity: 0.5 }",
      "Card.svelte",
    );
    expect(Object.keys(tokens)).not.toHaveLength(0);
    expect(warnings.join("\n")).toContain("transition");
  });

  it("compiles states, media queries, combinators, and important rules", () => {
    const { tokens, warnings } = compileStylesheet(
      `p.title.svelte-x { font-weight: bold }
       .list.svelte-x > .row:where(.svelte-x):active { opacity: 0.5 }
       .card.svelte-x p:where(.svelte-x) { color: red }
       button.svelte-x:disabled { opacity: 0.4 } button.svelte-x:enabled { opacity: 1 }
       .a.svelte-x { color: red !important }
       @media (prefers-reduced-motion: reduce) { .a.svelte-x { opacity: 1 } }
       @media (orientation: landscape) and (min-width: 600px) { .a.svelte-x { opacity: 0.9 } }
       @media (prefers-color-scheme: light) { .a.svelte-x { color: blue } }
       .shared { opacity: 0.8 }`,
      "Card.svelte",
    );
    expect(warnings).toEqual([]);
    expect(Object.keys(tokens)).toEqual(
      expect.arrayContaining(["title", "row", "svelte-x", "a", "shared"]),
    );
  });
});

describe("styleUsage", () => {
  it("separates fixed styles from ones that change", () => {
    expect(
      styleUsage(
        [
          `<script>const markup = '<p style="color: red">';</script>`,
          '<p style="color: blue">A</p>',
          '<time style="relative" date="now" />',
          '<svg><path style="fill: red" /></svg>',
          "<style>.a { color: red }</style>",
        ].join("\n"),
      ),
    ).toEqual({ fixed: ["color: blue"], dynamic: false });
    for (const markup of [
      '<vstack style="width: {width}px"></vstack>',
      "<vstack style={css}></vstack>",
      "<vstack style:opacity={0.5}></vstack>",
      "<vstack {style}></vstack>",
    ])
      expect(styleUsage(markup).dynamic).toBe(true);
  });
});

describe("compileComponent", () => {
  const code = `import "./Card.svelte?svelte&type=style&lang.css";\nexport default 1;`;

  it("registers the stylesheet and fixed styles, and warns about the rest", () => {
    const warnings: Array<string> = [];
    const result = compileComponent({
      code,
      id: "/app/src/Card.svelte",
      usage: { fixed: ["padding: 4px; transition: none"], dynamic: true },
      css: ".a { opacity: 0.5 } .a + .b { opacity: 1 }",
      warn: (message) => {
        warnings.push(message);
      },
    });
    expect(result?.code).toContain("registerStyles(");
    expect(result?.code).toContain("registerInlineStyles(");
    expect(result?.code).toContain(`import "@sveltenative/core/style";`);
    expect(result?.code).not.toContain("type=style");
    expect(warnings).toHaveLength(2);
  });

  it("stays quiet for dependencies and leaves plain components alone", () => {
    const warnings: Array<string> = [];
    compileComponent({
      code,
      id: "/app/node_modules/kit/Card.svelte",
      usage: undefined,
      css: ".a + .b { opacity: 1 }",
      warn: (message) => {
        warnings.push(message);
      },
    });
    expect(warnings).toEqual([]);
    expect(
      compileComponent({
        code: "export default 1;",
        id: "/app/src/Plain.svelte",
        usage: { fixed: [], dynamic: false },
        css: "",
        warn: () => {},
      }),
    ).toBeUndefined();
  });
});
