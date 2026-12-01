import type { SvelteHTMLElements } from "svelte/elements";
import { describe, expectTypeOf, it } from "vitest";
import type {
  MarkupElements,
  NativeElement,
  NativeElements,
} from "@sveltenative/swiftui/elements";
import type { WEIGHTS } from "@sveltenative/swiftui/tailwind/utilities";

type Txt = NativeElements["txt"];

describe("the element map", () => {
  it("gives Svelte and svelte-check the same native elements", () => {
    expectTypeOf<SvelteHTMLElements["vstack"]>().toEqualTypeOf<
      NativeElements["vstack"]
    >();
    expectTypeOf<svelteNative.IntrinsicElements>().toExtend<
      NativeElements & MarkupElements
    >();
  });

  it("types each markup element by what the host draws", () => {
    expectTypeOf<MarkupElements["br"]>().toEqualTypeOf<Record<string, never>>();
    expectTypeOf<MarkupElements["a"]["href"]>().toEqualTypeOf<
      string | undefined
    >();
    expectTypeOf<MarkupElements["img"]["alt"]>().toEqualTypeOf<
      string | undefined
    >();
  });
});

describe("the attribute map", () => {
  it("lists every value of the enum attributes", () => {
    expectTypeOf<Txt["weight"]>().toEqualTypeOf<
      | "ultraLight"
      | "thin"
      | "light"
      | "regular"
      | "medium"
      | "semibold"
      | "bold"
      | "heavy"
      | "black"
      | undefined
    >();
    expectTypeOf<Txt["design"]>().toEqualTypeOf<
      "default" | "rounded" | "serif" | "monospaced" | undefined
    >();
    expectTypeOf<Txt["textcase"]>().toEqualTypeOf<
      "uppercase" | "lowercase" | "capitalize" | "none" | undefined
    >();
    expectTypeOf<Txt["alignment"]>().toEqualTypeOf<
      "leading" | "center" | "trailing" | undefined
    >();
    expectTypeOf<Txt["selfalign"]>().toEqualTypeOf<
      "start" | "center" | "end" | "stretch" | undefined
    >();
    expectTypeOf<Txt["controlsize"]>().toEqualTypeOf<
      "mini" | "small" | "regular" | "large" | "extraLarge" | undefined
    >();
    expectTypeOf<Txt["imagescale"]>().toEqualTypeOf<
      "small" | "medium" | "large" | undefined
    >();
    expectTypeOf<NativeElements["asyncimage"]["fit"]>().toEqualTypeOf<
      "fit" | "fill" | "stretch" | "tile" | undefined
    >();
    expectTypeOf<NativeElements["vstack"]["alignment"]>().toEqualTypeOf<
      | "leading"
      | "center"
      | "trailing"
      | "listRowSeparatorLeading"
      | "listRowSeparatorTrailing"
      | `--${string}`
      | undefined
    >();
    expectTypeOf<NativeElements["hstack"]["alignment"]>().toEqualTypeOf<
      | "top"
      | "center"
      | "bottom"
      | "firstTextBaseline"
      | "lastTextBaseline"
      | `--${string}`
      | undefined
    >();
  });

  it("types handlers by their payload and binds by their attribute", () => {
    expectTypeOf<NativeElements["toggle"]["onchange"]>().toEqualTypeOf<
      ((isOn: boolean) => void) | undefined
    >();
    expectTypeOf<NativeElements["toggle"]["bind:checked"]>().toEqualTypeOf<
      boolean | undefined
    >();
    expectTypeOf<NativeElements["slider"]["bind:value"]>().toEqualTypeOf<
      number | undefined
    >();
    expectTypeOf<NativeElements["navstack"]["bind:path"]>().toEqualTypeOf<
      Array<string | number> | undefined
    >();
  });

  it("rejects misspelled values, unknown attributes, and wrong handlers", () => {
    // @ts-expect-error the design is monospaced, as in SwiftUI
    expectTypeOf<Txt>().toExtend<{ design: "monospace" }>();
    // @ts-expect-error bolder is a CSS keyword, not a SwiftUI weight
    expectTypeOf<Txt>().toExtend<{ weight: "bolder" }>();
    expectTypeOf<Txt>().not.toHaveProperty("fontweight");
    expectTypeOf<{ onchange: (checked: string) => void }>().not.toExtend<
      NativeElements["toggle"]
    >();
  });
});

describe("NativeElement", () => {
  type Rating = NativeElement<
    { value?: number; color?: number },
    { valuechange: number; commit: string }
  >;

  it("adds an on handler for each event and a bind for each change event", () => {
    expectTypeOf<Rating["onvaluechange"]>().toEqualTypeOf<
      ((payload: number) => void) | undefined
    >();
    expectTypeOf<Rating["oncommit"]>().toEqualTypeOf<
      ((payload: string) => void) | undefined
    >();
    expectTypeOf<Rating["bind:value"]>().toEqualTypeOf<number | undefined>();
    expectTypeOf<Rating>().not.toHaveProperty("bind:commit");
  });

  it("replaces a built-in modifier with the component's own attribute", () => {
    expectTypeOf<Rating["color"]>().toEqualTypeOf<number | undefined>();
    expectTypeOf<Rating["weight"]>().toEqualTypeOf<Txt["weight"]>();
  });
});

describe("the Tailwind tables", () => {
  it("map font weights onto the weight attribute", () => {
    expectTypeOf<(typeof WEIGHTS)[string]>().toEqualTypeOf<
      NonNullable<Txt["weight"]>
    >();
  });
});

export const text: SvelteHTMLElements["txt"] = { balanced: true };
// @ts-expect-error balanced balances the lines of a txt and does nothing on a stack
export const stack: SvelteHTMLElements["vstack"] = { balanced: true };
export const row: SvelteHTMLElements["hstack"] = {
  css: true,
  direction: "vertical",
};
// @ts-expect-error only CSS stacks read css, so it does nothing on a txt
export const flexText: SvelteHTMLElements["txt"] = { css: true };
export const anyColorGradient: SvelteHTMLElements["roundedrectangle"] = {
  fill: "#ff3e00.gradient",
};
export const radial: SvelteHTMLElements["circleshape"] = {
  // @ts-expect-error a radial gradient needs endRadius, because it doesn't scale to the frame
  fill: { radial: ["red", "blue"] },
};
// @ts-expect-error a bare number inside columns is ambiguous; use { fixed: 80 }
export const bareColumn: SvelteHTMLElements["lazyvgrid"] = { columns: [80] };
export const columns: SvelteHTMLElements["lazyvgrid"] = {
  columns: [{ fixed: 80 }, { adaptive: 40 }],
};
export const impact: SvelteHTMLElements["txt"] = {
  // @ts-expect-error the object form of sensoryfeedback is always an impact
  sensoryfeedback: { type: "impact" },
};
// @ts-expect-error shadow takes a radius or an object, so write { color: "red" }
export const shadowColor: SvelteHTMLElements["txt"] = { shadow: "red" };
// @ts-expect-error smooth was the same curve as spring
export const smooth: SvelteHTMLElements["txt"] = { animation: "smooth" };
export const notAColor: SvelteHTMLElements["colorpicker"] = {
  // @ts-expect-error a color picker's value is a color
  value: "notacolor",
};
export const pickedColor: SvelteHTMLElements["colorpicker"] = {
  value: "#FF9500",
};
// @ts-expect-error a transition string is one part; pass an array to combine parts
export const spaced: SvelteHTMLElements["txt"] = { transition: "scale foo" };
// @ts-expect-error a move takes its edge as an object, { move: "top" }
export const kebab: SvelteHTMLElements["txt"] = { transition: "move-top" };
// @ts-expect-error opacity is the one name for a fade
export const fade: SvelteHTMLElements["txt"] = { transition: "fade" };
export const combined: SvelteHTMLElements["txt"] = {
  transition: [{ move: "top" }, "opacity"],
  in: { push: "leading" },
  out: "scale",
};
export const scrollTransition: SvelteHTMLElements["roundedrectangle"] = {
  scrolltransition: { opacity: [0, 1], y: [-20, 0, 40], threshold: 0.5 },
};
export const unknownScrollEffect: SvelteHTMLElements["roundedrectangle"] = {
  // @ts-expect-error scrolltransition takes only the effects that Swift draws on each frame
  scrolltransition: { hue: [0, 1] },
};
