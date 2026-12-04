import type { AST } from "svelte/compiler";
import { existsSync, readdirSync, readFileSync } from "node:fs";
import path from "node:path";
import { parse } from "svelte/compiler";
import type {
  IconPlatform,
  IconSet,
  IconsOptions,
  ResolvedIcon,
} from "./types.ts";
import { builtInAliases } from "./aliases.ts";

export interface IconContext {
  sets: Map<string, IconSet>;
  defaults: Partial<Record<IconPlatform, string>>;
  aliases: Map<string, Partial<Record<string, string>>>;
  platforms: Array<IconPlatform>;
}

export interface IconUse {
  name?: string;
  overrides: Partial<Record<IconPlatform, string>>;
  where: string;
}

export type RegistryEntry = { name: string } | { vector: string };

const platforms = ["ios", "android", "web"] as const;

export function iconContext(options: IconsOptions): IconContext {
  const aliases = new Map<string, Partial<Record<string, string>>>();
  const configured = Object.entries(options.aliases ?? {});
  for (const [name, mapping] of configured)
    aliases.set(name, {
      ...(Object.hasOwn(builtInAliases, name) && builtInAliases[name]),
      ...mapping,
    });
  for (const [name, mapping] of Object.entries(builtInAliases))
    if (!aliases.has(name)) aliases.set(name, mapping);
  return {
    sets: new Map(options.sets.map((set) => [set.prefix, set])),
    defaults: options.default,
    aliases,
    platforms: platforms.filter(
      (platform) => options.default[platform] != null,
    ),
  };
}

function isPrototypeName(name: string): boolean {
  return Reflect.has(Object.prototype, name);
}

function setFor(
  context: IconContext,
  prefix: string,
  platform: IconPlatform,
): IconSet | undefined {
  const set = context.sets.get(prefix);
  return set?.platforms?.includes(platform) === false ? undefined : set;
}

function resolveSet(
  context: IconContext,
  prefix: string,
  name: string,
  platform: IconPlatform,
): ResolvedIcon | undefined {
  const set = context.sets.get(prefix);
  if (set == null || isPrototypeName(name)) return undefined;
  if (set.platforms?.includes(platform) !== false) return set.resolve(name);
  const fallback = context.defaults[platform];
  if (fallback == null) return undefined;
  for (const mapping of context.aliases.values()) {
    const target = mapping[fallback];
    if (target != null && mapping[prefix] === name)
      return setFor(context, fallback, platform)?.resolve(target);
  }
  return undefined;
}

export function resolveIcon(
  context: IconContext,
  name: string,
  platform: IconPlatform,
): ResolvedIcon | undefined {
  const colon = name.indexOf(":");
  if (colon !== -1)
    return resolveSet(
      context,
      name.slice(0, colon),
      name.slice(colon + 1),
      platform,
    );
  const fallback = context.defaults[platform];
  if (fallback == null || isPrototypeName(name)) return undefined;
  const aliased = context.aliases.get(name);
  if (aliased != null) {
    const target = aliased[fallback];
    return target == null
      ? undefined
      : resolveSet(context, fallback, target, platform);
  }
  return resolveSet(context, fallback, name, platform);
}

function list(items: Array<string>): string {
  if (items.length <= 2) return items.join(" and ");
  return `${items.slice(0, -1).join(", ")}, and ${items.at(-1)}`;
}

export function iconProblems(
  context: IconContext,
  uses: Array<IconUse>,
): Array<string> {
  const problems: Array<string> = [];
  for (const use of uses) {
    const failing = new Map<string, Array<IconPlatform>>();
    for (const platform of context.platforms) {
      const requested = use.overrides[platform] ?? use.name;
      if (
        requested == null ||
        resolveIcon(context, requested, platform) != null
      )
        continue;
      failing.set(requested, [...(failing.get(requested) ?? []), platform]);
    }
    for (const [requested, failed] of failing)
      problems.push(
        `Icon "${requested}" doesn't resolve on ${list(failed)} (${use.where}). Add an alias for it, set a per-platform override on the element, or add a set that covers ${list(failed)}.`,
      );
  }
  return problems;
}

export function iconNames(
  uses: Array<IconUse>,
  include: Array<string>,
  platform: IconPlatform,
): Set<string> {
  const names = new Set<string>(include);
  for (const use of uses) {
    const override = use.overrides[platform];
    if (override != null) names.add(override);
    else if (use.name != null) names.add(use.name);
  }
  return names;
}

export function iconRegistry(
  context: IconContext,
  uses: Array<IconUse>,
  include: Array<string>,
  platform: IconPlatform,
): Record<string, RegistryEntry> {
  const registry: Record<string, RegistryEntry> = {};
  for (const name of iconNames(uses, include, platform)) {
    const resolved = resolveIcon(context, name, platform);
    if (resolved == null) continue;
    registry[name] =
      resolved.kind === "symbol"
        ? { name: resolved.name }
        : { vector: JSON.stringify(resolved.icon) };
  }
  return registry;
}

export function iconsModule(
  registry: Record<string, RegistryEntry>,
  platform: IconPlatform,
): string {
  return `globalThis.__sveltenativeIcons = ${JSON.stringify(registry)};\nglobalThis.__sveltenativeIconPlatform = ${JSON.stringify(platform)};\n`;
}

export function iconTypes(
  context: IconContext,
  include: Array<string>,
): string {
  const members = new Set<string>();
  for (const alias of context.aliases.keys())
    members.add(JSON.stringify(alias));
  for (const prefix of context.sets.keys())
    members.add(`\`${prefix}:\${string}\``);
  for (const name of include) members.add(JSON.stringify(name));
  const union = members.size === 0 ? "never" : [...members].join(" | ");
  return `export {};
declare global {
  interface SvelteNativeIcons {
    names: ${union};
  }
}
`;
}

type Expression = AST.ExpressionTag["expression"];

function literals(expression: Expression): Array<string> {
  switch (expression.type) {
    case "Literal": {
      return typeof expression.value === "string" ? [expression.value] : [];
    }
    case "ConditionalExpression": {
      return [
        ...literals(expression.consequent),
        ...literals(expression.alternate),
      ];
    }
    case "LogicalExpression": {
      return [...literals(expression.left), ...literals(expression.right)];
    }
    default: {
      return [];
    }
  }
}

function staticTexts(value: AST.Attribute["value"]): Array<string> {
  if (value === true) return [""];
  const parts = Array.isArray(value) ? value : [value];
  const [only] = parts;
  if (only?.type === "ExpressionTag" && parts.length === 1)
    return literals(only.expression);
  let text = "";
  for (const part of parts) {
    if (part.type === "Text") text += part.data;
    else return [];
  }
  return [text];
}

function platformOf(name: string): IconPlatform | undefined {
  return platforms.find((platform) => platform === name);
}

const iconElementNames: ReadonlySet<unknown> = new Set([
  "option",
  "sn-empty",
  "sn-icon",
  "sn-label",
  "sn-menu",
  "sn-tab",
]);

export type IconAttributes = ReadonlyMap<string, ReadonlyArray<string>>;

function isIconElement(
  node: object,
  added: IconAttributes,
): node is AST.RegularElement {
  return (
    "type" in node &&
    node.type === "RegularElement" &&
    "name" in node &&
    (iconElementNames.has(node.name) ||
      (typeof node.name === "string" && added.has(node.name)))
  );
}

function iconProperty(
  node: object,
): { value: Expression; start: number } | undefined {
  if (
    !("type" in node) ||
    node.type !== "Property" ||
    !("key" in node) ||
    !("value" in node) ||
    !("start" in node)
  )
    return undefined;
  const { key, value, start } = node;
  const isIcon =
    typeof key === "object" &&
    key != null &&
    (("name" in key && key.name === "icon") ||
      ("value" in key && key.value === "icon"));
  if (
    !isIcon ||
    typeof start !== "number" ||
    typeof value !== "object" ||
    value == null ||
    !("type" in value)
  )
    return undefined;
  return { value: value as Expression, start };
}

function propertyUses(
  node: unknown,
  at: (start: number) => string,
  found: Array<IconUse> = [],
): Array<IconUse> {
  if (Array.isArray(node)) {
    for (const child of node) propertyUses(child, at, found);
  } else if (typeof node === "object" && node != null) {
    const property = iconProperty(node);
    if (property != null)
      for (const name of literals(property.value))
        found.push({ name, overrides: {}, where: at(property.start) });
    for (const value of Object.values(node)) propertyUses(value, at, found);
  }
  return found;
}

function iconElements(
  node: unknown,
  added: IconAttributes,
  found: Array<AST.RegularElement> = [],
): Array<AST.RegularElement> {
  if (Array.isArray(node)) {
    for (const child of node) iconElements(child, added, found);
  } else if (typeof node === "object" && node != null) {
    if (isIconElement(node, added)) found.push(node);
    for (const value of Object.values(node)) iconElements(value, added, found);
  }
  return found;
}

function slotOf(
  element: AST.RegularElement,
  attribute: string,
  added: IconAttributes,
): "name" | IconPlatform | undefined {
  const named = added.get(element.name);
  if (named != null) return named.includes(attribute) ? "name" : undefined;
  if (element.name !== "sn-icon")
    return attribute === "icon" ? "name" : undefined;
  return attribute === "name" ? "name" : platformOf(attribute);
}

function usesOf(
  element: AST.RegularElement,
  where: string,
  source: string,
  added: IconAttributes,
): Array<IconUse> {
  const line = source.slice(0, element.start).split("\n").length;
  const at = `${where}:${line}`;
  let uses: Array<IconUse> = [{ overrides: {}, where: at }];
  for (const attribute of element.attributes) {
    if (attribute.type !== "Attribute") continue;
    const slot = slotOf(element, attribute.name, added);
    const texts = staticTexts(attribute.value);
    if (slot == null || texts.length === 0) continue;
    uses = texts.flatMap((text) =>
      uses.map((use) =>
        slot === "name"
          ? { ...use, name: text }
          : { ...use, overrides: { ...use.overrides, [slot]: text } },
      ),
    );
  }
  return uses;
}

function usesInFile(
  file: string,
  root: string,
  added: IconAttributes,
): Array<IconUse> {
  const source = readFileSync(file, "utf8");
  let ast: unknown;
  try {
    ast = parse(source, { modern: true });
  } catch {
    return [];
  }
  const where = path.relative(root, file);
  const uses = iconElements(ast, added).flatMap((element) =>
    usesOf(element, where, source, added),
  );
  const fragment =
    typeof ast === "object" && ast != null && "fragment" in ast
      ? ast.fragment
      : undefined;
  const at = (start: number): string =>
    `${where}:${String(source.slice(0, start).split("\n").length)}`;
  return [...uses, ...propertyUses(fragment, at)];
}

export function iconScanner(
  folder: string,
  root: string,
  added: IconAttributes = new Map(),
): {
  uses: () => Array<IconUse>;
  refresh: (file: string) => void;
  reset: () => void;
} {
  const files = new Map<string, Array<IconUse>>();
  let isScanned = false;
  const read = (file: string): void => {
    if (existsSync(file)) files.set(file, usesInFile(file, root, added));
    else files.delete(file);
  };
  const reset = (): void => {
    files.clear();
    isScanned = false;
  };
  return {
    uses() {
      if (!isScanned) {
        const entries = readdirSync(folder, {
          encoding: "utf8",
          recursive: true,
        });
        for (const entry of entries)
          if (entry.endsWith(".svelte")) read(path.join(folder, entry));
        isScanned = true;
      }
      const all: Array<IconUse> = [];
      for (const found of files.values()) all.push(...found);
      return all;
    },
    refresh(file) {
      if (isScanned && file.endsWith(".svelte")) read(file);
    },
    reset,
  };
}

export function scanIconUses(folder: string, root: string): Array<IconUse> {
  return iconScanner(folder, root).uses();
}

export function includedUses(include: Array<string>): Array<IconUse> {
  return include.map((name) => ({
    name,
    overrides: {},
    where: "icons.include",
  }));
}
