import type { Declaration } from "./utilities.ts";
import { splitOutside } from "./css-declarations.ts";
import { parseColor } from "./values.ts";

const SIDES = ["top", "right", "bottom", "left"] as const;
const CORNERS = ["top-left", "top-right", "bottom-right", "bottom-left"];
const LINES = new Set(["underline", "line-through", "overline", "none"]);

function fourSides(values: Array<string>): Array<string> {
  const [top = "", right = top, bottom = top, left = right] = values;
  return [top, right, bottom, left];
}

function isColor(value: string): boolean {
  try {
    parseColor(value);
    return true;
  } catch {
    return false;
  }
}

function transformParts(
  declaration: Declaration,
  value: string,
): Array<Declaration> {
  const parts: Array<Declaration> = [];
  const rest: Array<string> = [];
  const of = (property: string, part: string): Declaration => ({
    ...declaration,
    property,
    value: part,
  });
  for (const call of value.matchAll(/([a-z]+)\(([^()]*)\)/gi)) {
    const [whole, name = "", inner = ""] = call;
    const args = splitOutside(inner, ",");
    const [first = "0", second] = args;
    switch (name) {
      case "translate": {
        parts.push(of("translate", `${first} ${second ?? "0"}`));
        break;
      }
      case "translateX": {
        parts.push(of("translate", `${first} 0`));
        break;
      }
      case "translateY": {
        parts.push(of("translate", `0 ${first}`));
        break;
      }
      case "rotate": {
        parts.push(of("rotate", first));
        break;
      }
      case "scale": {
        parts.push(of("scale", second == null ? first : `${first} ${second}`));
        break;
      }
      case "scaleX": {
        parts.push(of("scale", `${first} 1`));
        break;
      }
      case "scaleY": {
        parts.push(of("scale", `1 ${first}`));
        break;
      }
      default: {
        rest.push(whole);
      }
    }
  }
  if (rest.length > 0) parts.push(of("transform", rest.join(" ")));
  return parts;
}

export function normalize(declaration: Declaration): Array<Declaration> {
  const { property, value } = declaration;
  const of = (name: string, part: string): Declaration => ({
    ...declaration,
    property: name,
    value: part,
  });
  const words = splitOutside(value, " \t\n");
  if ((property === "padding" || property === "margin") && words.length > 1)
    return fourSides(words).map((part, index) =>
      of(`${property}-${SIDES[index] ?? "top"}`, part),
    );
  if (
    /^(?:padding|margin)-(?:block|inline)$/.test(property) &&
    words.length === 2
  ) {
    const [start = "", end = ""] = words;
    const [first, second] = property.endsWith("block")
      ? ["top", "bottom"]
      : ["left", "right"];
    const base = property.slice(0, property.indexOf("-"));
    return [of(`${base}-${first}`, start), of(`${base}-${second}`, end)];
  }
  if (property === "border-radius" && words.length > 1 && !value.includes("/"))
    return fourSides(words).map((part, index) =>
      of(`border-${CORNERS[index] ?? "top-left"}-radius`, part),
    );
  if (property === "background" && words.length === 1 && isColor(value))
    return [of("background-color", value)];
  if (property === "transform" && value !== "none")
    return transformParts(declaration, value);
  if (property === "text-decoration") {
    const lines = words.filter((word) => LINES.has(word));
    return lines.length > 0
      ? [of("text-decoration-line", lines.join(" "))]
      : [];
  }
  return [declaration];
}
