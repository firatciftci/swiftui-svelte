import type { Lookup, Rgba } from "./values.ts";
import { WEIGHTS } from "./utilities.ts";
import {
  numberOf,
  parseColor,
  pixels,
  splitTopLevel,
  substitute,
  toHex,
  Unsupported,
} from "./values.ts";

export type Token = { name: string } & (
  | { kind: "color"; light: Rgba; dark: Rgba }
  | { kind: "length"; value: number }
  | { kind: "font"; value: string }
  | { kind: "weight"; value: number }
);

type Value = Exclude<Token, { kind: "color" }>;

const LENGTHS =
  /^--(?:spacing|radius|text|leading|breakpoint|container)(?:-|$)/;
const RELATIVE = /\d(?:em|ex|ch|lh|%|v[whib]|vmin|vmax)\b|[^r]em\b/;
const GENERIC_FAMILY =
  /^(?:serif|sans-serif|monospace|cursive|fantasy|system-ui|ui-[a-z-]+|emoji|math)$/;

function identifier(property: string): string {
  const words = property
    .slice(2)
    .split(/-+/)
    .filter((word) => word !== "")
    .map((word) => word.replaceAll(/[^a-z0-9]+/gi, "_"));
  return words
    .map((word, index) =>
      index === 0 ? word : word.charAt(0).toUpperCase() + word.slice(1),
    )
    .join("");
}

function familyOf(
  value: string,
  fonts: ReadonlyMap<string, string>,
): string | undefined {
  const first = splitTopLevel(value, /,/)[0]?.trim() ?? "";
  const unquoted = first.replace(/^(["'])(.*)\1$/, "$2");
  if (unquoted === "" || (unquoted === first && GENERIC_FAMILY.test(first)))
    return undefined;
  return fonts.get(unquoted) ?? unquoted;
}

function valueOf(
  property: string,
  value: string,
  fonts: ReadonlyMap<string, string>,
): Omit<Value, "name"> | undefined {
  if (property.startsWith("--font-weight-")) {
    const weight = numberOf(value);
    return WEIGHTS[String(weight)] == null
      ? undefined
      : { kind: "weight", value: weight };
  }
  if (property.startsWith("--font-")) {
    const family = familyOf(value, fonts);
    return family == null ? undefined : { kind: "font", value: family };
  }
  if (!LENGTHS.test(property) || RELATIVE.test(value)) return undefined;
  const length = pixels(value, 16);
  return typeof length === "number"
    ? { kind: "length", value: length }
    : undefined;
}

function tokenOf(
  property: string,
  raw: string,
  light: Lookup,
  dark: Lookup,
  fonts: ReadonlyMap<string, string>,
): Token | undefined {
  const name = identifier(property);
  if (property.startsWith("--color-")) {
    const lightColor = parseColor(substitute(raw, light));
    const darkColor = parseColor(substitute(raw, dark));
    if (lightColor === "currentcolor" || darkColor === "currentcolor")
      return undefined;
    return { name, kind: "color", light: lightColor, dark: darkColor };
  }
  const value = valueOf(property, substitute(raw, light), fonts);
  return value == null ? undefined : ({ name, ...value } as Token);
}

export function tokensOf(
  entries: Iterable<[string, string]>,
  light: Lookup,
  dark: Lookup,
  fonts: ReadonlyMap<string, string>,
): Array<Token> {
  const names = new Set<string>();
  const tokens: Array<Token> = [];
  for (const [property, raw] of entries) {
    try {
      const token = tokenOf(property, raw, light, dark, fonts);
      if (token == null || names.has(token.name)) continue;
      names.add(token.name);
      tokens.push(token);
    } catch (error) {
      if (!(error instanceof Unsupported)) throw error;
    }
  }
  return tokens.toSorted((a, b) => a.name.localeCompare(b.name, "en"));
}

export function typescriptOf(tokens: Array<Token>): string {
  const lines = tokens.map((token) => {
    if (token.kind !== "color")
      return `  ${token.name}: ${JSON.stringify(token.value)},`;
    const [light, dark] = [toHex(token.light), toHex(token.dark)];
    const value = light === dark ? light : `light-dark(${light}, ${dark})`;
    return `  ${token.name}: ${JSON.stringify(value)},`;
  });
  return `export const theme = {\n${lines.join("\n")}\n} as const;\n`;
}

function rgba(color: Rgba): string {
  const hex = toHex(color).slice(1).toUpperCase();
  const value = hex.length === 6 ? `${hex}FF` : hex;
  return `0x${value.slice(0, 4)}_${value.slice(4)}`;
}

const COLOR_HELPERS = `
    private static func color(_ light: UInt32, dark: UInt32? = nil) -> Color {
        guard let dark else { return rgba(light) }
        #if canImport(UIKit)
            return Color(UIColor { $0.userInterfaceStyle == .dark ? UIColor(rgba(dark)) : UIColor(rgba(light)) })
        #else
            return Color(
                NSColor(name: nil) { $0.bestMatch(from: [.darkAqua, .aqua]) == .darkAqua ? NSColor(rgba(dark)) : NSColor(rgba(light)) })
        #endif
    }

    private static func rgba(_ value: UInt32) -> Color {
        Color(
            .sRGB, red: Double(value >> 24 & 0xFF) / 255, green: Double(value >> 16 & 0xFF) / 255,
            blue: Double(value >> 8 & 0xFF) / 255, opacity: Double(value & 0xFF) / 255)
    }
`;

function swiftValue(token: Token): string {
  switch (token.kind) {
    case "color": {
      const [light, dark] = [rgba(token.light), rgba(token.dark)];
      return light === dark
        ? `color(${light})`
        : `color(${light}, dark: ${dark})`;
    }
    case "length": {
      return `: CGFloat = ${String(token.value)}`;
    }
    case "font": {
      return JSON.stringify(token.value);
    }
    case "weight": {
      return `Font.Weight.${WEIGHTS[String(token.value)] ?? "regular"}`;
    }
  }
}

export function swiftOf(tokens: Array<Token>, name: string): string {
  const lines = tokens.map((token) => {
    const value = swiftValue(token);
    return token.kind === "length"
      ? `    static let ${token.name}${value}`
      : `    static let ${token.name} = ${value}`;
  });
  const helpers = tokens.some((token) => token.kind === "color")
    ? COLOR_HELPERS
    : "";
  return `import SwiftUI\n\nnonisolated enum ${name} {\n${lines.join("\n")}\n${helpers}}\n`;
}
