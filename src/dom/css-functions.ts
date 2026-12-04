import { systemColor } from "./modifiers.ts";

const constants: Readonly<Record<string, string>> = {
  hairlineWidth: "var(--sn-hairline)",
  pixelRatio: "var(--sn-pixel-ratio)",
  fontScale: "1",
};

export const nativeFunction =
  /\b(?:hairlineWidth|pixelRatio|fontScale|platformColor|roundToNearestPixel)\(/;

function closingOf(css: string, open: number): number {
  let depth = 0;
  for (let index = open; index < css.length; index += 1) {
    if (css[index] === "(") depth += 1;
    else if (css[index] === ")") {
      depth -= 1;
      if (depth === 0) return index;
    }
  }
  return -1;
}

export function webCSS(css: string): string {
  let result = css
    .replaceAll(
      /\b(hairlineWidth|pixelRatio|fontScale)\(\s*\)/g,
      (match, name: string) => constants[name] ?? match,
    )
    .replaceAll(
      /\bplatformColor\(\s*(\w+)\s*\)/g,
      (match, name: string) => systemColor(name) ?? match,
    );
  const call = "roundToNearestPixel(";
  for (
    let start = result.indexOf(call);
    start !== -1;
    start = result.indexOf(call, start)
  ) {
    const open = start + call.length - 1;
    const close = closingOf(result, open);
    if (close === -1) break;
    result = `${result.slice(0, start)}round(${result.slice(open + 1, close)}, var(--sn-hairline))${result.slice(close + 1)}`;
  }
  return result;
}
