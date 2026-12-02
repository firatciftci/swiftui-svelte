import type { AST } from "svelte/compiler";
import { readdirSync, readFileSync } from "node:fs";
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
  const aliases = new Map(Object.entries(builtInAliases));
  const configured = Object.entries(options.aliases ?? {});
  for (const [name, mapping] of configured)
    aliases.set(name, { ...aliases.get(name), ...mapping });
  return {
    sets: new Map(options.sets.map((set) => [set.prefix, set])),
    defaults: options.default,
    aliases,
    platforms: platforms.filter(
      (platform) => options.default[platform] != null,
    ),
  };
}

function resolveSet(
  context: IconContext,
  prefix: string,
  name: string,
  platform: IconPlatform,
): ResolvedIcon | undefined {
  const set = context.sets.get(prefix);
  if (set == null) return undefined;
  if (set.platforms != null && !set.platforms.includes(platform))
    return undefined;
  return set.resolve(name);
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
  if (fallback == null) return undefined;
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

export function iconRegistry(
  context: IconContext,
  uses: Array<IconUse>,
  include: Array<string>,
  platform: IconPlatform,
): Record<string, RegistryEntry> {
  const names = new Set<string>(include);
  for (const use of uses) {
    const override = use.overrides[platform];
    if (override != null) names.add(override);
    else if (use.name != null) names.add(use.name);
  }
  const registry: Record<string, RegistryEntry> = {};
  for (const name of names) {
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

function staticText(value: AST.Attribute["value"]): string | undefined {
  if (value === true) return "";
  const parts = Array.isArray(value) ? value : [value];
  let text = "";
  for (const part of parts) {
    if (part.type === "Text") text += part.data;
    else if (
      part.expression.type === "Literal" &&
      typeof part.expression.value === "string"
    )
      text += part.expression.value;
    else return undefined;
  }
  return text;
}

function platformOf(name: string): IconPlatform | undefined {
  return platforms.find((platform) => platform === name);
}

function isIconElement(node: object): node is AST.RegularElement {
  return (
    "type" in node &&
    node.type === "RegularElement" &&
    "name" in node &&
    node.name === "sn-icon"
  );
}

function iconElements(
  node: unknown,
  found: Array<AST.RegularElement> = [],
): Array<AST.RegularElement> {
  if (Array.isArray(node)) {
    for (const child of node) iconElements(child, found);
  } else if (typeof node === "object" && node != null) {
    if (isIconElement(node)) found.push(node);
    for (const value of Object.values(node)) iconElements(value, found);
  }
  return found;
}

function useOf(
  element: AST.RegularElement,
  where: string,
  source: string,
): IconUse {
  const line = source.slice(0, element.start).split("\n").length;
  const use: IconUse = { overrides: {}, where: `${where}:${line}` };
  for (const attribute of element.attributes) {
    if (attribute.type !== "Attribute") continue;
    const text = staticText(attribute.value);
    if (text == null) continue;
    if (attribute.name === "name") use.name = text;
    const platform = platformOf(attribute.name);
    if (platform != null) use.overrides[platform] = text;
  }
  return use;
}

export function scanIconUses(folder: string, root: string): Array<IconUse> {
  const uses: Array<IconUse> = [];
  const entries = readdirSync(folder, { encoding: "utf8", recursive: true });
  for (const entry of entries) {
    if (!entry.endsWith(".svelte")) continue;
    const file = path.join(folder, entry);
    const source = readFileSync(file, "utf8");
    let ast: unknown;
    try {
      ast = parse(source, { modern: true });
    } catch {
      continue;
    }
    const where = path.relative(root, file);
    for (const element of iconElements(ast))
      uses.push(useOf(element, where, source));
  }
  return uses;
}

export function includedUses(include: Array<string>): Array<IconUse> {
  return include.map((name) => ({
    name,
    overrides: {},
    where: "icons.include",
  }));
}
