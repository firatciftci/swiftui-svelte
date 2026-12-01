import type { Declaration } from "./utilities.ts";

const DEPTH: Readonly<Record<string, number>> = { "(": 1, ")": -1 };

export function splitOutside(text: string, separator: string): Array<string> {
  const parts: Array<string> = [];
  let depth = 0;
  let quote = "";
  let start = 0;
  for (let index = 0; index < text.length; index++) {
    const char = text.charAt(index);
    if (quote !== "") {
      if (char === "\\") index++;
      else if (char === quote) quote = "";
      continue;
    }
    if (char === '"' || char === "'") quote = char;
    depth += DEPTH[char] ?? 0;
    if (!(depth === 0 && separator.includes(char))) {
      continue;
    }

    parts.push(text.slice(start, index));
    start = index + 1;
  }
  parts.push(text.slice(start));
  return parts.map((part) => part.trim()).filter((part) => part !== "");
}

export function parseDeclarations(text: string): Array<Declaration> {
  const declarations: Array<Declaration> = [];
  for (const part of splitOutside(text, ";")) {
    const colon = part.indexOf(":");
    if (colon === -1) continue;
    const name = part.slice(0, colon).trim();
    let value = part
      .slice(colon + 1)
      .trim()
      .replaceAll(/\s+/g, " ");
    const isImportant = /!\s*important$/i.test(value);
    if (isImportant) value = value.replace(/\s*!\s*important$/i, "");
    if (name === "" || value === "") continue;
    declarations.push({
      property: name.startsWith("--") ? name : name.toLowerCase(),
      value,
      important: isImportant,
    });
  }
  return declarations;
}

export function canonicalStyle(text: string): string {
  return parseDeclarations(text)
    .map(
      ({ property, value, important }) =>
        `${property}:${value}${important ? "!important" : ""}`,
    )
    .join(";");
}
