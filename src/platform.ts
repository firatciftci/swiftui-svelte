import type { Plugin } from "vite";
import { existsSync } from "node:fs";
import { parse } from "svelte/compiler";

export type Platform = "ios" | "android" | "web";

export const platform: Platform = "ios";

type Platforms = ReadonlyArray<Platform>;
type Narrowing = { yes: Platforms; no: Platforms };
type Located = {
  type: string;
  name: string;
  name_loc: { start: { line: number; column: number } };
};

const platforms: Platforms = ["ios", "android", "web"];
const namespaces: Platforms = ["ios", "android"];
const titles: Readonly<Record<Platform, string>> = {
  ios: "iOS",
  android: "Android",
  web: "the web",
};
const builds: Readonly<Record<Platform, string>> = {
  ios: "an iOS build",
  android: "an Android build",
  web: "a web build",
};
const specifier = "@sveltenative/core/platform";
const suffixed = /\.(ios|android|web)\.svelte$/;
const unknown: Narrowing = { yes: platforms, no: platforms };
const locatedTypes = new Set<unknown>(["RegularElement", "Attribute"]);
const skippedKeys = new Set(["loc", "name_loc", "metadata"]);

function isRecord(value: unknown): value is Record<string, unknown> {
  return value != null && typeof value === "object";
}

function both(a: Platforms, b: Platforms): Platforms {
  return a.filter((candidate) => b.includes(candidate));
}

function either(a: Platforms, b: Platforms): Platforms {
  return platforms.filter(
    (candidate) => a.includes(candidate) || b.includes(candidate),
  );
}

function compared(
  name: unknown,
  value: unknown,
  locals: ReadonlySet<string>,
): Narrowing | null {
  if (
    !isRecord(name) ||
    name.type !== "Identifier" ||
    typeof name.name !== "string" ||
    !locals.has(name.name) ||
    !isRecord(value) ||
    value.type !== "Literal" ||
    typeof value.value !== "string"
  )
    return null;
  const literal = value.value;
  return {
    yes: platforms.filter((candidate) => candidate === literal),
    no: platforms.filter((candidate) => candidate !== literal),
  };
}

function narrow(test: unknown, locals: ReadonlySet<string>): Narrowing {
  if (!isRecord(test)) return unknown;
  if (test.type === "UnaryExpression" && test.operator === "!") {
    const inner = narrow(test.argument, locals);
    return { yes: inner.no, no: inner.yes };
  }
  if (test.type === "LogicalExpression") {
    const left = narrow(test.left, locals);
    const right = narrow(test.right, locals);
    if (test.operator === "&&")
      return {
        yes: both(left.yes, right.yes),
        no: either(left.no, both(left.yes, right.no)),
      };
    if (test.operator === "||")
      return {
        yes: either(left.yes, both(left.no, right.yes)),
        no: both(left.no, right.no),
      };
    return unknown;
  }
  if (test.type !== "BinaryExpression" || typeof test.operator !== "string")
    return unknown;
  const found =
    compared(test.left, test.right, locals) ??
    compared(test.right, test.left, locals);
  if (found == null) return unknown;
  if (test.operator === "===" || test.operator === "==") return found;
  if (test.operator === "!==" || test.operator === "!=")
    return { yes: found.no, no: found.yes };
  return unknown;
}

function platformNames(statements: Array<unknown>): ReadonlySet<string> {
  const names = new Set<string>();
  for (const statement of statements) {
    if (
      !isRecord(statement) ||
      statement.type !== "ImportDeclaration" ||
      !isRecord(statement.source) ||
      statement.source.value !== specifier ||
      !Array.isArray(statement.specifiers)
    )
      continue;
    for (const imported of statement.specifiers as Array<unknown>) {
      if (
        isRecord(imported) &&
        isRecord(imported.imported) &&
        imported.imported.name === "platform" &&
        isRecord(imported.local) &&
        typeof imported.local.name === "string"
      )
        names.add(imported.local.name);
    }
  }
  return names;
}

function isLocated(value: Record<string, unknown>): value is Located {
  return (
    locatedTypes.has(value.type) &&
    typeof value.name === "string" &&
    isRecord(value.name_loc)
  );
}

function namespaceOf(name: string): Platform | undefined {
  return namespaces.find((candidate) => name.startsWith(`${candidate}:`));
}

function foreign(
  value: unknown,
  allowed: Platforms,
  locals: ReadonlySet<string>,
  target: Platform,
): Located | undefined {
  if (Array.isArray(value))
    return foreignAmong(value as Array<unknown>, allowed, locals, target);
  if (!isRecord(value) || !allowed.includes(target)) return undefined;
  if (value.type === "IfBlock") {
    const { yes, no } = narrow(value.test, locals);
    return (
      foreign(value.consequent, both(allowed, yes), locals, target) ??
      foreign(value.alternate, both(allowed, no), locals, target)
    );
  }
  if (isLocated(value)) {
    const namespace = namespaceOf(value.name);
    if (namespace != null && namespace !== target) return value;
  }
  const children = Object.entries(value)
    .filter(([key]) => !skippedKeys.has(key))
    .map(([, child]) => child);
  return foreignAmong(children, allowed, locals, target);
}

function foreignAmong(
  values: Array<unknown>,
  allowed: Platforms,
  locals: ReadonlySet<string>,
  target: Platform,
): Located | undefined {
  for (const child of values) {
    const found = foreign(child, allowed, locals, target);
    if (found != null) return found;
  }
  return undefined;
}

export function checkPlatformElements(
  content: string,
  filename: string | undefined,
  target: Platform,
): void {
  if (
    namespaces.every(
      (namespace) => namespace === target || !content.includes(`${namespace}:`),
    )
  )
    return;
  const suffix = suffixed.exec(filename ?? "")?.[1];
  const named = platforms.find((candidate) => candidate === suffix);
  const root = parse(content, { modern: true, filename });
  const locals = platformNames(
    [root.instance, root.module].flatMap(
      (script) => script?.content.body ?? [],
    ),
  );
  const found = foreign(
    root.fragment,
    named == null ? platforms : [named],
    locals,
    target,
  );
  if (found == null) return;
  const namespace = namespaceOf(found.name) ?? target;
  const { line, column } = found.name_loc.start;
  const shown =
    found.type === "Attribute"
      ? `The ${found.name} attribute is`
      : `<${found.name}> is`;
  throw new Error(
    `${filename ?? "<unknown>"}:${line}:${column + 1}: ${shown} for ${titles[namespace]} only, so ${builds[target]} can't include it. Put it inside {#if platform === "${namespace}"}, with platform imported from ${specifier}, or in a .${namespace}.svelte file.`,
  );
}

export function platformModule(
  id: string,
  target: Platform,
): string | undefined {
  return id.split("?", 1)[0] === import.meta.filename.replaceAll("\\", "/")
    ? `export const platform = ${JSON.stringify(target)};\n`
    : undefined;
}

export function platformFile(file: string, target: Platform): string {
  if (!file.endsWith(".svelte") || suffixed.test(file)) return file;
  const candidate = `${file.slice(0, -".svelte".length)}.${target}.svelte`;
  return existsSync(candidate) ? candidate : file;
}

export function platformPlugin(target: Platform): Plugin {
  return {
    name: "sveltenative:platform",
    resolveId: {
      order: "pre",
      async handler(id, importer, options) {
        if (!id.endsWith(".svelte")) return null;
        const resolved = await this.resolve(id, importer, {
          ...options,
          skipSelf: true,
        });
        if (resolved == null) return null;
        return { ...resolved, id: platformFile(resolved.id, target) };
      },
    },
    load: (id) => platformModule(id, target),
  };
}
