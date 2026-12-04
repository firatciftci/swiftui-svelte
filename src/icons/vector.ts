import type { Matrix, VectorIcon, VectorShape } from "./types.ts";

interface Style {
  fill: string;
  stroke: string;
  strokeWidth: number;
  lineCap: VectorShape["lineCap"];
  lineJoin: VectorShape["lineJoin"];
  fillRule: VectorShape["fillRule"];
  opacity: number;
  fillOpacity: number;
  strokeOpacity: number;
  transform: Matrix;
}

interface Definition {
  tag: string;
  attributes: Map<string, string>;
}

interface Tag {
  closing: boolean;
  name: string;
  raw: string;
  selfClosing: boolean;
}

interface Walk {
  name: string;
  stack: Array<Style>;
  shapes: Array<VectorShape>;
  definitions: Map<string, Definition>;
  definitionDepth: number;
}

const identity: Matrix = [1, 0, 0, 1, 0, 0];

const root: Style = {
  fill: "currentColor",
  stroke: "none",
  strokeWidth: 1,
  lineCap: "butt",
  lineJoin: "miter",
  fillRule: "nonzero",
  opacity: 1,
  fillOpacity: 1,
  strokeOpacity: 1,
  transform: identity,
};

const shapeTags = new Set([
  "circle",
  "ellipse",
  "line",
  "path",
  "polygon",
  "polyline",
  "rect",
]);

const containerTags = new Set(["g", "svg"]);

const metadataTags = new Set(["desc", "metadata", "title"]);

const tagPattern =
  /<(\/?)([A-Z][\w:-]*)((?:\s+[\w:-]+=(?:"[^"]*"|'[^']*'))*)\s*(\/?)>/gi;

const attributePattern = /([\w:-]+)=(?:"([^"]*)"|'([^']*)')/g;

const transformPattern = /(\w+)\(([^)]*)\)/g;

const noise = /<\?[\s\S]*?\?>|<!--[\s\S]*?-->|<!DOCTYPE[^>]*>/g;

const lineCaps: Array<VectorShape["lineCap"]> = ["butt", "round", "square"];
const lineJoins: Array<VectorShape["lineJoin"]> = ["miter", "round", "bevel"];

function numbers(value = ""): Array<number> {
  return value
    .split(/[\s,]+/)
    .filter((part) => part !== "")
    .map(Number);
}

function number(attributes: Map<string, string>, name: string): number {
  return Number(attributes.get(name) ?? 0);
}

function combine(parent: Matrix, child: Matrix): Matrix {
  const [a1, b1, c1, d1, e1, f1] = parent;
  const [a2, b2, c2, d2, e2, f2] = child;
  return [
    a1 * a2 + c1 * b2,
    b1 * a2 + d1 * b2,
    a1 * c2 + c1 * d2,
    b1 * c2 + d1 * d2,
    a1 * e2 + c1 * f2 + e1,
    b1 * e2 + d1 * f2 + f1,
  ];
}

function operationMatrix(
  operation: string,
  args: Array<number>,
  name: string,
): Matrix {
  const [first = 0, second = 0, third = 0, fourth = 0, fifth = 0, sixth = 0] =
    args;
  if (operation === "matrix")
    return [first, second, third, fourth, fifth, sixth];
  if (operation === "translate") return [1, 0, 0, 1, first, second];
  if (operation === "scale") return [first, 0, 0, args[1] ?? first, 0, 0];
  if (operation === "rotate") {
    const radians = (first * Math.PI) / 180;
    const cos = Math.cos(radians);
    const sin = Math.sin(radians);
    const rotation: Matrix = [cos, sin, -sin, cos, 0, 0];
    const toCenter: Matrix = [1, 0, 0, 1, second, third];
    const fromCenter: Matrix = [1, 0, 0, 1, -second, -third];
    return combine(combine(toCenter, rotation), fromCenter);
  }
  throw new Error(
    `Icon "${name}" uses the ${operation}() transform, which can't be drawn. Use matrix, translate, scale, or rotate.`,
  );
}

function transformOf(value: string | undefined, name: string): Matrix {
  let matrix = identity;
  const operations = (value ?? "").matchAll(transformPattern);
  for (const [, operation = "", raw = ""] of operations)
    matrix = combine(matrix, operationMatrix(operation, numbers(raw), name));
  return matrix;
}

function styleOf(
  parent: Style,
  attributes: Map<string, string>,
  name: string,
): Style {
  const lineCap =
    lineCaps.find(
      (cap) => cap === (attributes.get("stroke-linecap") ?? parent.lineCap),
    ) ?? "butt";
  const lineJoin =
    lineJoins.find(
      (join) => join === (attributes.get("stroke-linejoin") ?? parent.lineJoin),
    ) ?? "miter";
  const fillRule = attributes.get("fill-rule") ?? parent.fillRule;
  return {
    fill: attributes.get("fill") ?? parent.fill,
    stroke: attributes.get("stroke") ?? parent.stroke,
    strokeWidth: Number(attributes.get("stroke-width") ?? parent.strokeWidth),
    lineCap,
    lineJoin,
    fillRule: fillRule === "evenodd" ? "evenodd" : "nonzero",
    opacity: parent.opacity * Number(attributes.get("opacity") ?? 1),
    fillOpacity: Number(attributes.get("fill-opacity") ?? parent.fillOpacity),
    strokeOpacity: Number(
      attributes.get("stroke-opacity") ?? parent.strokeOpacity,
    ),
    transform: combine(
      parent.transform,
      transformOf(attributes.get("transform"), name),
    ),
  };
}

function rectPath(
  x: number,
  y: number,
  width: number,
  height: number,
  rx: number,
  ry: number,
): string {
  const radiusX = Math.min(rx, width / 2);
  const radiusY = Math.min(ry, height / 2);
  if (radiusX <= 0 || radiusY <= 0)
    return `M${x} ${y}H${x + width}V${y + height}H${x}Z`;
  const arc = `A${radiusX} ${radiusY} 0 0 1`;
  return [
    `M${x + radiusX} ${y}`,
    `H${x + width - radiusX}`,
    `${arc} ${x + width} ${y + radiusY}`,
    `V${y + height - radiusY}`,
    `${arc} ${x + width - radiusX} ${y + height}`,
    `H${x + radiusX}`,
    `${arc} ${x} ${y + height - radiusY}`,
    `V${y + radiusY}`,
    `${arc} ${x + radiusX} ${y}`,
    "Z",
  ].join("");
}

function ellipsePath(cx: number, cy: number, rx: number, ry: number): string {
  return `M${cx - rx} ${cy}A${rx} ${ry} 0 1 0 ${cx + rx} ${cy}A${rx} ${ry} 0 1 0 ${cx - rx} ${cy}Z`;
}

function polyPath(
  points: Array<number>,
  isClosed: boolean,
): string | undefined {
  if (points.length < 4) return undefined;
  const segments: Array<string> = [];
  for (let index = 0; index < points.length; index += 2)
    segments.push(
      `${index === 0 ? "M" : "L"}${points[index] ?? 0} ${points[index + 1] ?? 0}`,
    );
  return isClosed ? `${segments.join("")}Z` : segments.join("");
}

function pathData(
  tag: string,
  attributes: Map<string, string>,
): string | undefined {
  if (tag === "path") return attributes.get("d");
  if (tag === "line")
    return `M${number(attributes, "x1")} ${number(attributes, "y1")}L${number(attributes, "x2")} ${number(attributes, "y2")}`;
  if (tag === "polyline" || tag === "polygon")
    return polyPath(numbers(attributes.get("points")), tag === "polygon");
  if (tag === "rect") {
    const rx = attributes.get("rx") ?? attributes.get("ry") ?? "0";
    const ry = attributes.get("ry") ?? rx;
    return rectPath(
      number(attributes, "x"),
      number(attributes, "y"),
      number(attributes, "width"),
      number(attributes, "height"),
      Number(rx),
      Number(ry),
    );
  }
  const cx = number(attributes, "cx");
  const cy = number(attributes, "cy");
  if (tag === "circle") {
    const r = number(attributes, "r");
    return ellipsePath(cx, cy, r, r);
  }
  return ellipsePath(
    cx,
    cy,
    number(attributes, "rx"),
    number(attributes, "ry"),
  );
}

function attributesOf(raw: string): Map<string, string> {
  const attributes = new Map<string, string>();
  for (const [, name = "", double, single] of raw.matchAll(attributePattern))
    attributes.set(name, double ?? single ?? "");
  const declarations = (attributes.get("style") ?? "").split(";");
  for (const declaration of declarations) {
    const colon = declaration.indexOf(":");
    if (colon !== -1)
      attributes.set(
        declaration.slice(0, colon).trim(),
        declaration.slice(colon + 1).trim(),
      );
  }
  return attributes;
}

function tagsOf(markup: string): Array<Tag> {
  return Array.from(
    markup.matchAll(tagPattern),
    ([, closing = "", name = "", raw = "", selfClosing = ""]) => ({
      closing: closing === "/",
      name,
      raw,
      selfClosing: selfClosing === "/",
    }),
  );
}

function viewBoxOf(markup: string, name: string): VectorIcon["viewBox"] {
  for (const tag of tagsOf(markup)) {
    if (tag.closing || tag.name !== "svg") continue;
    const box = numbers(attributesOf(tag.raw).get("viewBox"));
    if (box.length === 4)
      return [box[0] ?? 0, box[1] ?? 0, box[2] ?? 0, box[3] ?? 0];
    break;
  }
  throw new Error(`Icon "${name}" has no viewBox, so it can't be drawn.`);
}

function shapeOf(
  tag: string,
  attributes: Map<string, string>,
  parent: Style,
  name: string,
): Array<VectorShape> {
  const d = pathData(tag, attributes);
  if (d == null) return [];
  const { fillOpacity, strokeOpacity, ...style } = styleOf(
    parent,
    attributes,
    name,
  );
  const hasFill = style.fill !== "none";
  const hasStroke = style.stroke !== "none";
  if (!hasFill || !hasStroke || fillOpacity === strokeOpacity)
    return [
      {
        d,
        ...style,
        opacity: style.opacity * (hasFill ? fillOpacity : strokeOpacity),
      },
    ];
  return [
    { d, ...style, stroke: "none", opacity: style.opacity * fillOpacity },
    { d, ...style, fill: "none", opacity: style.opacity * strokeOpacity },
  ];
}

function unsupported(
  name: string,
  tag: string,
  isInDefinitions: boolean,
): Error {
  const where = isInDefinitions ? " in <defs>" : "";
  return new Error(
    `Icon "${name}" uses <${tag}>${where}, which can't be drawn as a vector. Use paths, circles, rectangles, lines, polylines, polygons, or ellipses.`,
  );
}

function closeTag(walk: Walk, tag: Tag): void {
  if (containerTags.has(tag.name)) walk.stack.pop();
  else if (tag.name === "defs") walk.definitionDepth -= 1;
}

function define(walk: Walk, tag: Tag, attributes: Map<string, string>): void {
  if (!shapeTags.has(tag.name)) throw unsupported(walk.name, tag.name, true);
  const id = attributes.get("id");
  if (id != null) walk.definitions.set(id, { tag: tag.name, attributes });
}

function useShape(
  walk: Walk,
  attributes: Map<string, string>,
  style: Style,
): void {
  const href = attributes.get("href") ?? attributes.get("xlink:href") ?? "";
  const reference = href.replaceAll(/^#/g, "");
  const target = walk.definitions.get(reference);
  if (target == null)
    throw new Error(
      `Icon "${walk.name}" uses #${reference}, which isn't defined in the icon.`,
    );
  const offset: Matrix = [
    1,
    0,
    0,
    1,
    number(attributes, "x"),
    number(attributes, "y"),
  ];
  const placed: Style = {
    ...style,
    transform: combine(style.transform, offset),
  };
  walk.shapes.push(
    ...shapeOf(target.tag, target.attributes, placed, walk.name),
  );
}

function openTag(walk: Walk, tag: Tag): void {
  if (metadataTags.has(tag.name)) return;
  if (tag.name === "defs") {
    if (!tag.selfClosing) walk.definitionDepth += 1;
    return;
  }
  const attributes = attributesOf(tag.raw);
  const parent = walk.stack.at(-1) ?? root;
  if (containerTags.has(tag.name)) {
    if (!tag.selfClosing)
      walk.stack.push(styleOf(parent, attributes, walk.name));
    return;
  }
  if (walk.definitionDepth > 0) {
    define(walk, tag, attributes);
    return;
  }
  if (tag.name === "use") {
    useShape(walk, attributes, styleOf(parent, attributes, walk.name));
    return;
  }
  if (!shapeTags.has(tag.name)) throw unsupported(walk.name, tag.name, false);
  walk.shapes.push(...shapeOf(tag.name, attributes, parent, walk.name));
}

export function parseVector(markup: string, name: string): VectorIcon {
  const clean = markup.replaceAll(noise, "");
  const viewBox = viewBoxOf(clean, name);
  const walk: Walk = {
    name,
    stack: [root],
    shapes: [],
    definitions: new Map(),
    definitionDepth: 0,
  };
  for (const tag of tagsOf(clean)) {
    if (tag.closing) closeTag(walk, tag);
    else openTag(walk, tag);
  }
  return { viewBox, shapes: walk.shapes };
}
