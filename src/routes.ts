import type { ESTree } from "vite";
import {
  existsSync,
  mkdirSync,
  readdirSync,
  readFileSync,
  realpathSync,
  rmdirSync,
  rmSync,
  writeFileSync,
} from "node:fs";
import path from "node:path";
import { parse as parseSvelte } from "svelte/compiler";
import { parseSync } from "vite";
import type { Segment } from "./kit/match.ts";
import { compareSegments, parseSegments } from "./kit/match.ts";

export const routesModuleId = "virtual:sveltenative/routes";

const kit = path.join(import.meta.dirname, "kit");

export const appAliases = [
  {
    find: /^\$app\/(environment|forms|navigation|paths|state|types)$/,
    replacement: `${kit}/$1`,
  },
];

const superDebug = path.join(
  import.meta.dirname,
  "superforms",
  "SuperDebug.svelte",
);

export function loadLibrary(id: string): string | undefined {
  const file = id.split("?", 1)[0] ?? id;
  if (
    !/\/sveltekit-superforms\/dist\/client\/SuperDebug(?:Runed)?\.svelte$/.test(
      file,
    )
  )
    return undefined;
  return readFileSync(superDebug, "utf8");
}

type Directory = {
  path: string;
  url: string;
  segments: Array<Segment>;
  layout: string | undefined;
  layoutModule: string | undefined;
  error: string | undefined;
  page: string | undefined;
  pageModule: string | undefined;
};

type PageDirectory = Directory & { page: string };

type Scan = { directories: Array<Directory>; matchers: Map<string, string> };

function routesDirectory(source: string): string {
  return path.join(source, "routes");
}

const hookNames = ["hooks.client.ts", "hooks.client.js"];

const serverNames = ["+page.server", "+layout.server", "+server"].flatMap(
  (name) => [`${name}.ts`, `${name}.js`],
);

function typesDirectory(root: string): string {
  return path.join(root, ".sveltenative", "types");
}

type ModuleExports = { program: ESTree.Program; locals: Map<string, string> };

function moduleScript(file: string): string {
  const source = readFileSync(file, "utf8");
  if (!file.endsWith(".svelte")) return source;
  try {
    const script = parseSvelte(source, { modern: true, loose: true }).module;
    if (script == null) return "";
    const opened = script.attributes.at(-1)?.end ?? script.start;
    return source.slice(
      source.indexOf(">", opened) + 1,
      source.lastIndexOf("</script", script.end),
    );
  } catch {
    return "";
  }
}

function moduleExports(file: string): ModuleExports {
  const { program, module } = parseSync(file, moduleScript(file), {
    lang: file.endsWith(".js") ? "js" : "ts",
    sourceType: "module",
  });
  const locals = new Map<string, string>();
  for (const declaration of module.staticExports) {
    for (const entry of declaration.entries) {
      const exported = entry.exportName.name;
      if (exported != null) {
        locals.set(exported, entry.localName.name ?? exported);
      }
    }
  }
  return { program, locals };
}

function hasLoad(file: string | undefined): boolean {
  return file != null && moduleExports(file).locals.has("load");
}

function constantInit(
  program: ESTree.Program,
  name: string,
): ESTree.Expression | null {
  for (const statement of program.body) {
    const declaration =
      statement.type === "ExportNamedDeclaration"
        ? statement.declaration
        : statement;
    if (
      declaration?.type !== "VariableDeclaration" ||
      declaration.kind !== "const"
    )
      continue;
    for (const declarator of declaration.declarations) {
      if (declarator.id.type === "Identifier" && declarator.id.name === name) {
        return declarator.init;
      }
    }
  }
  return null;
}

function stringValue(init: ESTree.Expression | null): string | null {
  let expression = init;
  while (
    expression?.type === "TSAsExpression" ||
    expression?.type === "TSSatisfiesExpression" ||
    expression?.type === "ParenthesizedExpression"
  ) {
    expression = expression.expression;
  }
  if (expression?.type === "Literal") {
    return typeof expression.value === "string" ? expression.value : null;
  }
  if (expression?.type === "TemplateLiteral") {
    return expression.expressions.length === 0
      ? (expression.quasis[0]?.value.cooked ?? null)
      : null;
  }
  return null;
}

const presentations = ["page", "sheet", "fullScreen"] as const;

function presentation(file: string): (typeof presentations)[number] {
  const { program, locals } = moduleExports(file);
  const local = locals.get("presentation");
  if (local == null) return "page";
  const value = stringValue(constantInit(program, local));
  const known = presentations.find((option) => option === value);
  if (known != null) return known;
  throw new Error(
    `${file} exports a presentation that isn't "page", "sheet", or "fullScreen". Export one of those strings from a const.`,
  );
}

function firstFile(
  directory: string,
  names: Array<string>,
): string | undefined {
  for (const name of names) {
    const file = path.join(directory, name);
    if (existsSync(file)) return file;
  }
  return undefined;
}

function scanDirectory(
  directory: string,
  url: string,
  found: Array<Directory>,
): void {
  const server = firstFile(directory, serverNames);
  if (server != null) {
    throw new Error(
      `${server} can't run, because a Svelte Native app has no server. Load data in +page.ts or +layout.ts, and call your own API with fetch.`,
    );
  }
  const page = firstFile(directory, ["+page.svelte"]);
  const pageModule = firstFile(directory, ["+page.ts", "+page.js"]);
  if (pageModule != null && page == null) {
    throw new Error(`${pageModule} needs a +page.svelte next to it.`);
  }
  const layout = firstFile(directory, ["+layout.svelte"]);
  const layoutModule = firstFile(directory, ["+layout.ts", "+layout.js"]);
  if (layoutModule != null && layout == null) {
    throw new Error(`${layoutModule} needs a +layout.svelte next to it.`);
  }
  const error = firstFile(directory, ["+error.svelte"]);
  if (
    page != null ||
    layout != null ||
    error != null ||
    pageModule != null ||
    layoutModule != null
  ) {
    found.push({
      path: directory,
      url,
      segments: parseSegments(url),
      layout,
      layoutModule,
      error,
      page,
      pageModule,
    });
  }
  const children = readdirSync(directory, { withFileTypes: true })
    .filter((entry) => entry.isDirectory())
    .map((entry) => entry.name)
    .toSorted((left, right) => left.localeCompare(right, "en"));
  for (const name of children) {
    const isGroup = name.startsWith("(") && name.endsWith(")");
    const segment = isGroup ? "" : name;
    scanDirectory(
      path.join(directory, name),
      isGroup ? url : `${url === "/" ? "" : url}/${segment}`,
      found,
    );
  }
}

function scanMatchers(source: string): Map<string, string> {
  const directory = path.join(source, "params");
  const matchers = new Map<string, string>();
  if (!existsSync(directory)) return matchers;
  const names = readdirSync(directory).toSorted((left, right) =>
    left.localeCompare(right, "en"),
  );
  for (const name of names) {
    const match = /^(\w+)\.(?:ts|js)$/.exec(name);
    if (match?.[1] != null) matchers.set(match[1], path.join(directory, name));
  }
  return matchers;
}

function scan(source: string): Scan {
  const directories: Array<Directory> = [];
  const routes = routesDirectory(source);
  if (existsSync(routes)) scanDirectory(routes, "/", directories);
  return { directories, matchers: scanMatchers(source) };
}

function isAncestor(ancestor: Directory, directory: Directory): boolean {
  return (
    directory.path === ancestor.path ||
    directory.path.startsWith(`${ancestor.path}${path.sep}`)
  );
}

function vitePath(root: string, file: string): string {
  const relative = path.relative(root, file);
  const isOutside =
    relative === ".." ||
    relative.startsWith(`..${path.sep}`) ||
    path.isAbsolute(relative);
  const id = isOutside ? file : `/${relative}`;
  return id.split(path.sep).join("/");
}

function shape(segments: Array<Segment>): string {
  return segments
    .map((segment) =>
      segment.kind === "static"
        ? segment.value
        : `[${segment.rest ? "..." : ""}${segment.optional ? "[" : ""}${segment.matcher ?? ""}]`,
    )
    .join("/");
}

export function routesModule(root: string, source: string): string {
  const { directories, matchers } = scan(source);
  const imports = new Map<string, string>();
  const reference = (file: string): string => {
    const existing = imports.get(file);
    if (existing != null) return existing;
    const name = `m${imports.size}`;
    imports.set(file, name);
    return name;
  };
  const routesRoot = routesDirectory(source);
  const rootDirectory = directories.find(
    (directory) => directory.path === routesRoot,
  );
  const routeDirectories = directories.filter(
    (directory): directory is PageDirectory => directory.page != null,
  );
  const levelsOf = (page: Directory): Array<string> =>
    directories
      .filter(
        (directory) =>
          directory.path !== routesRoot &&
          isAncestor(directory, page) &&
          (directory.layout != null || directory.error != null),
      )
      .map((directory) => {
        const layout = directory.layout;
        const layoutModule = directory.layoutModule;
        const error = directory.error;
        return [
          `{ id: ${JSON.stringify(directory.url)}`,
          layout == null ? "" : `layout: ${reference(layout)}.default`,
          hasLoad(layoutModule)
            ? `load: ${reference(layoutModule ?? "")}.load`
            : "",
          error == null ? "" : `error: ${reference(error)}.default`,
          "}",
        ]
          .filter((part) => part !== "")
          .join(", ");
      });
  const seen = new Map<string, string>();
  const routes = routeDirectories
    .toSorted((left, right) => compareSegments(left.segments, right.segments))
    .map((directory) => {
      const key = shape(directory.segments);
      const existing = seen.get(key);
      if (existing != null) {
        throw new Error(
          `Routes ${existing} and ${directory.url} conflict. Both match the same URLs.`,
        );
      }
      seen.set(key, directory.url);
      for (const segment of directory.segments) {
        if (
          segment.kind === "param" &&
          segment.matcher != null &&
          !matchers.has(segment.matcher)
        ) {
          throw new Error(
            `${directory.url} uses the matcher ${segment.matcher}, but params/${segment.matcher}.ts doesn't exist.`,
          );
        }
      }
      const { page, pageModule } = directory;
      return [
        "  {",
        `    id: ${JSON.stringify(directory.url)},`,
        `    segments: ${JSON.stringify(directory.segments)},`,
        `    levels: [${levelsOf(directory).join(", ")}],`,
        "    page: {",
        `      component: ${reference(page)}.default,`,
        hasLoad(pageModule)
          ? `      load: ${reference(pageModule ?? "")}.load,`
          : "",
        `      presentation: ${JSON.stringify(presentation(page))},`,
        "    },",
        "  },",
      ]
        .filter((line) => line !== "")
        .join("\n");
    });
  const matcherEntries = [...matchers].map(
    ([name, file]) => `  ${JSON.stringify(name)}: ${reference(file)}.match,`,
  );
  const rootLevel = [
    `{ id: "/"`,
    rootDirectory?.layout == null
      ? ""
      : `layout: ${reference(rootDirectory.layout)}.default`,
    rootDirectory?.layoutModule == null || !hasLoad(rootDirectory.layoutModule)
      ? ""
      : `load: ${reference(rootDirectory.layoutModule)}.load`,
    rootDirectory?.error == null
      ? ""
      : `error: ${reference(rootDirectory.error)}.default`,
    "}",
  ]
    .filter((part) => part !== "")
    .join(", ");
  const hooksFile = firstFile(source, hookNames);
  const hooks =
    hooksFile == null
      ? "{}"
      : `{ init: ${reference(hooksFile)}.init, handleError: ${reference(hooksFile)}.handleError }`;
  const head = [...imports].map(
    ([file, name]) =>
      `import * as ${name} from ${JSON.stringify(vitePath(root, file))};`,
  );
  return [
    ...head,
    `export const root = ${rootLevel};`,
    "export const routes = [",
    ...routes,
    "];",
    "export const matchers = {",
    ...matcherEntries,
    "};",
    `export const hooks = ${hooks};`,
    "",
  ].join("\n");
}

function importPath(from: string, to: string): string {
  const relative = path
    .relative(path.dirname(from), to)
    .replace(/\.(?:ts|js)$/, "")
    .split(path.sep)
    .join("/");
  return relative.startsWith(".") ? relative : `./${relative}`;
}

function paramType(
  segment: Segment,
  file: string,
  matchers: Map<string, string>,
): string {
  const matcher =
    segment.kind === "param" && segment.matcher != null
      ? matchers.get(segment.matcher)
      : undefined;
  return matcher == null
    ? "string"
    : `Kit.MatcherParam<typeof import(${JSON.stringify(importPath(file, matcher))}).match>`;
}

function paramsType(
  segments: Array<Segment>,
  file: string,
  matchers: Map<string, string>,
): string {
  const fields: Array<string> = [];
  for (const segment of segments) {
    if (segment.kind === "static") continue;
    fields.push(
      `${segment.name}${segment.optional ? "?" : ""}: ${paramType(segment, file, matchers)};`,
    );
  }
  return fields.length === 0
    ? "Record<never, never>"
    : `{ ${fields.join(" ")} }`;
}

function pathnameTypes(
  segments: Array<Segment>,
  file: string,
  matchers: Map<string, string>,
): Array<string> {
  let variants = [""];
  for (const segment of segments) {
    const part =
      segment.kind === "static"
        ? segment.value.replaceAll(/[`\\]|\$\{/g, (match) => `\\${match}`)
        : `\${${paramType(segment, file, matchers)}}`;
    const longer = variants.map((variant) => `${variant}/${part}`);
    variants =
      segment.kind === "param" && (segment.optional || segment.rest)
        ? [...variants, ...longer]
        : longer;
  }
  return variants.map((variant) => `\`${variant === "" ? "/" : variant}\``);
}

function routesFile(
  file: string,
  key: string,
  directories: Array<Directory>,
  matchers: Map<string, string>,
): string {
  const pages = directories.filter((directory) => directory.page != null);
  const params = pages.map(
    (directory) =>
      `        ${JSON.stringify(directory.url)}: ${paramsType(directory.segments, file, matchers)};`,
  );
  const pathnames = new Set(
    pages.flatMap((directory) =>
      pathnameTypes(directory.segments, file, matchers),
    ),
  );
  return [
    'import type * as Kit from "@sveltenative/core/kit";',
    "",
    "declare global {",
    "  interface SvelteNativeRoutes {",
    `    ${JSON.stringify(key)}: {`,
    "      params: {",
    ...params,
    "      };",
    `      pathname: ${pathnames.size === 0 ? "never" : [...pathnames].join(" | ")};`,
    "    };",
    "  }",
    "}",
    "",
  ].join("\n");
}

function typesFile(
  file: string,
  directory: Directory,
  matchers: Map<string, string>,
): string {
  const hasLayout = directory.layout != null || directory.layoutModule != null;
  const hasPage = directory.page != null || directory.pageModule != null;
  const imports = ['import type * as Kit from "@sveltenative/core/kit";'];
  if (directory.layoutModule != null) {
    imports.push(
      `import type * as Layout from ${JSON.stringify(importPath(file, directory.layoutModule))};`,
    );
  }
  if (directory.pageModule != null) {
    imports.push(
      `import type * as Page from ${JSON.stringify(importPath(file, directory.pageModule))};`,
    );
  }
  const lines = [
    ...imports,
    "",
    `export type Params = ${paramsType(directory.segments, file, matchers)};`,
  ];
  if (hasLayout) {
    lines.push(
      `export type LayoutData = ${directory.layoutModule == null ? "Record<never, never>" : "Exclude<Awaited<ReturnType<NonNullable<typeof Layout.load>>>, void>"};`,
      "export type LayoutProps = Kit.LayoutProps<Params, LayoutData>;",
      "export type LayoutLoad = Kit.LayoutLoad<Params>;",
      "export type LayoutLoadEvent = Kit.LayoutLoadEvent<Params>;",
    );
  }
  if (hasPage) {
    lines.push(
      `export type PageData = ${directory.pageModule == null ? "Record<never, never>" : "Exclude<Awaited<ReturnType<NonNullable<typeof Page.load>>>, void>"};`,
      "export type PageProps = Kit.PageProps<Params, PageData>;",
      "export type PageLoad = Kit.PageLoad<Params>;",
      "export type PageLoadEvent = Kit.PageLoadEvent<Params>;",
    );
  }
  return `${lines.join("\n")}\n`;
}

const ambient = `/// <reference path="icons.d.ts" />
declare module "virtual:sveltenative/routes" {
  import type { Definitions } from "@sveltenative/core/kit";
  export const root: Definitions["root"];
  export const routes: Definitions["routes"];
  export const matchers: Definitions["matchers"];
  export const hooks: Definitions["hooks"];
}
declare module "$app/navigation" {
  export * from "@sveltenative/core/kit/navigation";
}
declare module "$app/state" {
  export * from "@sveltenative/core/kit/state";
}
declare module "$app/environment" {
  export * from "@sveltenative/core/kit/environment";
}
declare module "$app/forms" {
  export * from "@sveltenative/core/kit/forms";
}
declare module "$app/paths" {
  export * from "@sveltenative/core/kit/paths";
}
declare module "$app/types" {
  import type * as Kit from "@sveltenative/core/kit";
  export interface AppTypes {
    RouteId(): Kit.RouteId;
    PageRouteId(): Kit.RouteId;
    RouteParams(): { [Id in Kit.RouteId]: Kit.RouteParams<Id> };
    Path(): Kit.Pathname;
    ResolvedPathname(): Kit.Pathname;
  }
  export type { Pathname, RouteId, RouteParams } from "@sveltenative/core/kit";
}
`;

function resolved(target: string): string {
  try {
    return realpathSync(target);
  } catch {
    return target;
  }
}

export function syncRoutes(projectRoot: string, projectSource: string): void {
  const root = resolved(projectRoot);
  const source = resolved(projectSource);
  const types = typesDirectory(root);
  const base = path.join(types, path.relative(root, source));
  const { directories, matchers } = scan(source);
  const routes = path.join(base, "routes.d.ts");
  const files = new Map([
    [
      routes,
      routesFile(
        routes,
        path.relative(root, source).split(path.sep).join("/"),
        directories,
        matchers,
      ),
    ],
  ]);
  for (const directory of directories) {
    const file = path.join(
      types,
      path.relative(root, directory.path),
      "$types.d.ts",
    );
    files.set(file, typesFile(file, directory, matchers));
  }
  for (const [file, text] of files) {
    mkdirSync(path.dirname(file), { recursive: true });
    writeFileSync(file, text);
  }
  const folders: Array<string> = [];
  const entries = readdirSync(base, { recursive: true, withFileTypes: true });
  for (const entry of entries) {
    const file = path.join(entry.parentPath, entry.name);
    if (entry.isDirectory()) folders.push(file);
    else if (!files.has(file)) rmSync(file, { force: true });
  }
  const deepestFirst = folders.toSorted((a, b) => b.length - a.length);
  for (const folder of deepestFirst) {
    try {
      rmdirSync(folder);
    } catch {}
  }
  mkdirSync(types, { recursive: true });
  writeFileSync(path.join(types, "app.d.ts"), ambient);
}

export function routesWatchPaths(source: string): Array<string> {
  return [
    routesDirectory(source),
    path.join(source, "params"),
    ...hookNames.map((name) => path.join(source, name)),
  ];
}
