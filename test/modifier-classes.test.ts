import { describe, expect, it } from "vitest";
import { modifierClasses, modifiers } from "@sveltenative/swiftui/known";
import { parseDeclarations } from "../src/tailwind/css-declarations.ts";
import { styleRules } from "../src/tailwind/css-rules.ts";
import { composed } from "../src/tailwind/runtime.ts";

const classes = new Set(["css", "html", "ios", "motion"]);

const corpus = [
  "padding: 4px",
  "margin: 2px",
  "box-sizing: border-box; width: 10px",
  "color: red",
  "background-color: red",
  "border: 1px solid red",
  "border-radius: 4px",
  "box-shadow: 0 1px 2px red",
  "opacity: 0.5",
  "z-index: 2",
  "filter: blur(2px) brightness(1.2) contrast(1.1) grayscale(1) saturate(2) hue-rotate(10deg) invert(1) drop-shadow(0 1px 2px red)",
  "mix-blend-mode: multiply",
  "width: 10px",
  "height: 10px",
  "min-width: 1px",
  "max-width: 2px",
  "min-height: 1px",
  "max-height: 2px",
  "aspect-ratio: 1",
  "overflow: hidden",
  "visibility: hidden",
  "display: none",
  "font-size: 12px",
  "font-weight: 700",
  "font-style: italic",
  "font-family: Georgia",
  "font-family: monospace",
  "line-height: 20px",
  "text-transform: uppercase",
  "rotate: 10deg",
  "scale: 2",
  "translate: 1px 2px",
  "flex-grow: 1",
  "flex-shrink: 0",
  "pointer-events: none",
  "touch-action: none",
  "corner-shape: squircle",
  "justify-self: center",
  "anchor-name: --a",
  "position-anchor: --a",
  "--tw-mask-linear: linear-gradient(#000, #0000)",
];

const pending = new Set([
  "clipshape",
  "colorscheme",
  "compositinggroup",
  "font",
  "fontfallbacks",
  "framealignment",
  "hovered",
  "position",
  "pressed",
  "ring",
  "rotationanchor",
  "scaleanchor",
  "tint",
]);

function emitted(): Set<string> {
  const found = new Set<string>();
  for (const declaration of corpus) {
    const { rules } = styleRules(parseDeclarations(declaration), { order: 0 });
    for (const rule of rules) {
      for (const key of Object.keys(rule.attrs))
        found.add(composed[key] ?? key);
    }
  }
  return found;
}

describe("modifier classes", () => {
  it("gives every shared modifier exactly one class", () => {
    const unclassified = [...modifiers].filter(
      (name) => !classes.has(modifierClasses[name] ?? ""),
    );
    expect(unclassified).toEqual([]);
    expect(
      Object.keys(modifierClasses).toSorted((a, b) => a.localeCompare(b)),
    ).toEqual([...modifiers].toSorted((a, b) => a.localeCompare(b)));
  });

  it("emits every css modifier from the style lowering for some CSS property", () => {
    const found = emitted();
    const css = Object.entries(modifierClasses)
      .filter(([, kind]) => kind === "css")
      .map(([name]) => name);
    expect(
      css.filter((name) => !found.has(name) && !pending.has(name)),
    ).toEqual([]);
    expect(
      [...pending].filter(
        (name) => found.has(name) || modifierClasses[name] !== "css",
      ),
    ).toEqual([]);
  });
});
