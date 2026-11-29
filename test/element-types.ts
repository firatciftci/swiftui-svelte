import type { SvelteHTMLElements } from "svelte/elements";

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
