import type { Writable } from "node:stream";
import type { AST, CompileOptions, PreprocessorGroup } from "svelte/compiler";
import { originalPositionFor, TraceMap } from "@jridgewell/trace-mapping";
import { existsSync, readFileSync } from "node:fs";
import path from "node:path";
import process from "node:process";
import { pathToFileURL } from "node:url";
import { compile, parse, preprocess, VERSION } from "svelte/compiler";
import type { Problem } from "./dev.ts";
import {
  attributeProblems,
  elementProblems,
  fontProblems,
  valueProblems,
} from "./dev.ts";
import { elementNames, markupElements } from "./known.ts";
import { svelteNativePreprocess } from "./preprocess.ts";

export type AutofixInput = {
  code: string;
  desired_svelte_version?: string | number;
  async?: boolean;
  filename?: string;
};

export type AutofixResult = {
  issues: Array<string>;
  suggestions: Array<string>;
  require_another_tool_call_after_fixing: boolean;
};

type SvelteConfig = {
  preprocess?: PreprocessorGroup | Array<PreprocessorGroup>;
  compilerOptions?: CompileOptions;
};

type Project = {
  root: string;
  natives: Map<string, Array<string>>;
  preprocess: Array<PreprocessorGroup>;
  compilerOptions: CompileOptions;
};

type Position = { line: number; column: number };

type Locate = (position: Position) => Position;

type Findings = { issues: Array<string>; suggestions: Array<string> };

type SvelteAutofixer = (input: {
  code: string;
  desired_svelte_version: string | number;
  async?: boolean;
  filename?: string;
}) => Promise<Findings>;

type Linter = {
  isPathIgnored: (filePath: string) => Promise<boolean>;
  lintText: (
    code: string,
    options: { filePath: string },
  ) => Promise<
    Array<{
      messages: Array<{
        message: string;
        severity: number;
        line: number;
        column: number;
      }>;
    }>
  >;
};

type Source = {
  code: string;
  filePath: string;
  isComponent: boolean;
  input: AutofixInput;
  project: Project;
};

const configNames = [
  "svelte.config.js",
  "svelte.config.mjs",
  "svelte.config.cjs",
  "svelte.config.ts",
];

const positioned = / at line (\d+), column (\d+)$/;

const compilerLink = /\bhttps:\/\/svelte\.dev\/e\/\w/u;

const missingConfig = /could(?:n't| not) find (?:a |the )?config/i;

const missingAutofixer =
  "Install @sveltejs/mcp in the app to also get Svelte's own suggestions, such as $derived.by for a function passed to $derived.";

const skippedKeys = new Set(["attributes", "expression", "metadata"]);

const unchanged: Locate = (position) => position;

function at(message: string, { line, column }: Position): string {
  return `${message} at line ${line}, column ${column + 1}`;
}

function messageOf(error: unknown): string {
  return error instanceof Error ? error.message : String(error);
}

function isObject(value: unknown): value is object {
  return typeof value === "object" && value != null;
}

function property(value: unknown, name: string): unknown {
  return isObject(value) ? (Reflect.get(value, name) as unknown) : undefined;
}

function ancestors(directory: string): Array<string> {
  const found = [directory];
  let current = directory;
  while (path.dirname(current) !== current) {
    current = path.dirname(current);
    found.push(current);
  }
  return found;
}

function findConfig(directory: string): string | undefined {
  for (const folder of ancestors(directory)) {
    const file = configNames
      .map((name) => path.join(folder, name))
      .find((candidate) => existsSync(candidate));
    if (file != null) return file;
  }
  return undefined;
}

async function loadProject(
  directory: string,
  suggestions: Array<string>,
): Promise<Project> {
  const file = findConfig(directory);
  let config: SvelteConfig = {
    preprocess: [svelteNativePreprocess()],
    compilerOptions: {
      runes: true,
      experimental: { customRenderer: "@sveltenative/swiftui/renderer" },
    },
  };
  if (file != null) {
    try {
      const loaded = property(
        await import(pathToFileURL(file).href),
        "default",
      );
      config = isObject(loaded) ? loaded : {};
    } catch (error) {
      suggestions.push(
        `${path.basename(file)} didn't load (${messageOf(error)}), so the check used svelteNativePreprocess() and the Svelte Native renderer instead.`,
      );
    }
  }
  const groups = config.preprocess ?? [];
  const root = file == null ? directory : path.dirname(file);
  return {
    root,
    natives: loadNatives(root),
    preprocess: Array.isArray(groups) ? groups : [groups],
    compilerOptions: config.compilerOptions ?? {},
  };
}

function loadNatives(root: string): Map<string, Array<string>> {
  const file = path.join(root, ".sveltenative", "types", "native.json");
  const natives = new Map<string, Array<string>>();
  if (!existsSync(file)) return natives;
  const components = property(
    JSON.parse(readFileSync(file, "utf8")) as unknown,
    "components",
  );
  if (!isObject(components)) return natives;
  for (const [name, events] of Object.entries(components)) {
    if (Array.isArray(events))
      natives.set(
        name,
        events.filter((event) => typeof event === "string"),
      );
  }
  return natives;
}

function exportTarget(entry: unknown): string | undefined {
  if (typeof entry === "string") return entry;
  if (!isObject(entry)) return undefined;
  return (
    exportTarget(property(entry, ".")) ??
    exportTarget(property(entry, "import")) ??
    exportTarget(property(entry, "default"))
  );
}

function resolveImport(root: string, name: string): string | undefined {
  for (const folder of ancestors(root)) {
    const directory = path.join(folder, "node_modules", name);
    const manifestFile = path.join(directory, "package.json");
    if (!existsSync(manifestFile)) continue;
    const manifest: unknown = JSON.parse(readFileSync(manifestFile, "utf8"));
    const target =
      exportTarget(property(manifest, "exports")) ??
      exportTarget(property(manifest, "main"));
    return target == null
      ? undefined
      : pathToFileURL(path.join(directory, target)).href;
  }
  return undefined;
}

async function load(root: string, name: string): Promise<unknown> {
  try {
    return (await import(resolveImport(root, name) ?? name)) as unknown;
  } catch {
    return undefined;
  }
}

async function loadAutofixer(
  root: string,
): Promise<SvelteAutofixer | undefined> {
  const handler = property(
    await load(root, "@sveltejs/mcp"),
    "svelteAutofixer",
  );
  return typeof handler === "function"
    ? (handler as SvelteAutofixer)
    : undefined;
}

async function loadLinter(root: string): Promise<Linter | undefined> {
  const ESLint = property(await load(root, "eslint"), "ESLint");
  if (typeof ESLint !== "function") return undefined;
  const Constructor = ESLint as new (options: { cwd: string }) => Linter;
  return new Constructor({ cwd: root });
}

function positionAt(code: string, offset: number): Position {
  const before = code.slice(0, offset).split("\n");
  return { line: before.length, column: before.at(-1)?.length ?? 0 };
}

function locator(map: unknown): Locate {
  if (!isObject(map) || !("mappings" in map)) return unchanged;
  const traced = new TraceMap(map as ConstructorParameters<typeof TraceMap>[0]);
  return (position) => {
    const original = originalPositionFor(traced, position);
    return original.line == null
      ? position
      : { line: original.line, column: original.column };
  };
}

function failure(error: unknown, locate: Locate): string {
  const start = property(error, "start");
  const line = property(start, "line");
  const column = property(start, "column");
  if (typeof line === "number" && typeof column === "number")
    return at(messageOf(error), locate({ line, column }));
  const message = messageOf(error);
  const located = /^.*?:(\d+):(\d+): ([\s\S]*)$/.exec(message);
  if (located == null) return message;
  return at(located[3] ?? message, {
    line: Number(located[1]),
    column: Number(located[2]) - 1,
  });
}

type Expression = AST.ExpressionTag["expression"];

type Evaluated = { value: unknown } | null;

function evaluateArray(
  expression: Extract<Expression, { type: "ArrayExpression" }>,
): Evaluated {
  const items: Array<unknown> = [];
  for (const item of expression.elements) {
    if (item == null || item.type === "SpreadElement") return null;
    const evaluated = evaluate(item);
    if (evaluated == null) return null;
    items.push(evaluated.value);
  }
  return { value: items };
}

function propertyKey(
  key: Extract<
    Extract<Expression, { type: "ObjectExpression" }>["properties"][number],
    { type: "Property" }
  >["key"],
): string | null {
  if (key.type === "Identifier") return key.name;
  if (key.type === "Literal") return String(key.value);
  return null;
}

function evaluateObject(
  expression: Extract<Expression, { type: "ObjectExpression" }>,
): Evaluated {
  const object: Record<string, unknown> = {};
  for (const entry of expression.properties) {
    if (entry.type !== "Property" || entry.computed) return null;
    const key = propertyKey(entry.key);
    if (key == null || entry.value.type === "AssignmentPattern") return null;
    const evaluated = evaluate(entry.value as Expression);
    if (evaluated == null) return null;
    object[key] = evaluated.value;
  }
  return { value: object };
}

function evaluate(expression: Expression): Evaluated {
  switch (expression.type) {
    case "Literal": {
      return { value: expression.value };
    }
    case "TemplateLiteral": {
      return expression.expressions.length === 0
        ? { value: expression.quasis[0]?.value.cooked ?? "" }
        : null;
    }
    case "UnaryExpression": {
      if (expression.operator !== "-") return null;
      const operand = evaluate(expression.argument);
      return typeof operand?.value === "number"
        ? { value: -operand.value }
        : null;
    }
    case "ArrayExpression": {
      return evaluateArray(expression);
    }
    case "ObjectExpression": {
      return evaluateObject(expression);
    }
    default: {
      return null;
    }
  }
}

function staticValue(attribute: AST.Attribute): Evaluated {
  const { value } = attribute;
  if (value === true) return { value: true };
  if (!Array.isArray(value)) return evaluate(value.expression);
  const [only] = value;
  if (only == null || value.length !== 1) return null;
  return only.type === "Text"
    ? { value: only.data }
    : evaluate(only.expression);
}

function isRegularElement(node: object): node is AST.RegularElement {
  return "type" in node && node.type === "RegularElement";
}

function regularElements(
  node: unknown,
  found: Array<AST.RegularElement>,
): void {
  if (Array.isArray(node)) {
    for (const child of node) regularElements(child, found);
    return;
  }
  if (!isObject(node)) return;
  if (isRegularElement(node)) found.push(node);
  const entries = Object.entries(node);
  for (const [key, value] of entries) {
    if (!skippedKeys.has(key) && isObject(value)) regularElements(value, found);
  }
}

function isChecked(name: string): boolean {
  return (
    !name.startsWith("on") && name !== "class" && !name.startsWith("data-")
  );
}

type Finding = { problem: Problem; offset: number };

function nativeFindings(
  element: AST.RegularElement,
  events: Array<string>,
): Array<Finding> {
  const found: Array<Finding> = [];
  for (const attribute of element.attributes) {
    if (attribute.type !== "BindDirective" || attribute.name === "this")
      continue;
    const { name } = attribute;
    if (events.includes(`${name}change`)) continue;
    found.push({
      problem: {
        key: `<${element.name}> bind:${name}`,
        message: `<${element.name}> doesn't send a ${name}change event, so bind:${name} never updates. Add Event("${name}change") to its NativeComponent, or pass ${name} as a plain attribute.`,
      },
      offset: attribute.start,
    });
  }
  return found;
}

function elementFindings(
  element: AST.RegularElement,
  natives: Map<string, Array<string>>,
): Array<Finding> {
  const found = elementProblems(element.name, natives.keys()).map(
    (problem) => ({ problem, offset: element.start }),
  );
  const events = natives.get(element.name);
  if (events != null) found.push(...nativeFindings(element, events));
  if (!elementNames.has(element.name) && markupElements[element.name] == null)
    return found;
  const present = new Map<string, unknown>();
  for (const attribute of element.attributes) {
    if (attribute.type !== "Attribute" || !isChecked(attribute.name)) continue;
    const { name, start } = attribute;
    const evaluated = staticValue(attribute);
    present.set(name, evaluated == null ? attribute : evaluated.value);
    const problems = [
      ...attributeProblems(element.name, name),
      ...(evaluated == null
        ? []
        : valueProblems(element.name, name, evaluated.value)),
    ];
    for (const problem of problems) found.push({ problem, offset: start });
  }
  const font = present.get("font");
  const shownFont = typeof font === "string" || font == null ? font : "…";
  const fontFindings = fontProblems(
    element.name,
    shownFont,
    present.get("size"),
    present.get("fontname"),
  );
  for (const problem of fontFindings)
    found.push({ problem, offset: element.start });
  return found;
}

function schemaFindings(
  code: string,
  filePath: string,
  natives: Map<string, Array<string>>,
): Array<string> {
  let root: AST.Root;
  try {
    root = parse(code, { modern: true, filename: filePath });
  } catch {
    return [];
  }
  const elements: Array<AST.RegularElement> = [];
  regularElements(root.fragment, elements);
  return elements
    .flatMap((element) => elementFindings(element, natives))
    .map(({ problem, offset }) =>
      at(problem.message, positionAt(code, offset)),
    );
}

function compileFindings(
  processed: string,
  source: Source,
  locate: Locate,
): Array<string> {
  const options = source.project.compilerOptions;
  try {
    const { warnings } = compile(processed, {
      ...options,
      filename: source.filePath,
      generate: false,
      experimental: {
        ...options.experimental,
        ...(source.input.async != null && { async: source.input.async }),
      },
    });
    return warnings.map(({ message, start }) =>
      start == null ? message : at(message, locate(start)),
    );
  } catch (error) {
    return [failure(error, locate)];
  }
}

async function didLint(source: Source, findings: Findings): Promise<boolean> {
  const linter = await loadLinter(source.project.root);
  if (linter == null) return false;
  try {
    if (await linter.isPathIgnored(source.filePath)) return true;
    const [result] = await linter.lintText(source.code, {
      filePath: source.filePath,
    });
    const messages = result?.messages ?? [];
    for (const message of messages) {
      const text = at(message.message, {
        line: message.line,
        column: message.column - 1,
      });
      if (message.severity === 2) findings.issues.push(text);
      else if (message.severity === 1) findings.suggestions.push(text);
    }
    return true;
  } catch (error) {
    const message = messageOf(error);
    if (!missingConfig.test(message))
      findings.suggestions.push(`ESLint didn't run: ${message}`);
    return false;
  }
}

function adopt(
  text: string,
  source: Source,
  locate: Locate,
  isLinted: boolean,
): string | null {
  const match = positioned.exec(text);
  if (match == null) return text;
  const isCompiler = compilerLink.test(text);
  if (isCompiler ? source.isComponent : isLinted) return null;
  const reported = {
    line: Number(match[1]),
    column: Number(match[2]) - (isCompiler ? 0 : 1),
  };
  return at(
    text.slice(0, match.index),
    source.isComponent ? locate(reported) : reported,
  );
}

async function svelteFindings(
  processed: string,
  source: Source,
  locate: Locate,
  isLinted: boolean,
  findings: Findings,
): Promise<Array<string>> {
  const svelte = await loadAutofixer(source.project.root);
  if (svelte == null) return [missingAutofixer];
  const result = await svelte({
    code: processed,
    desired_svelte_version: source.input.desired_svelte_version ?? VERSION,
    async: source.input.async,
    filename: path.basename(source.filePath),
  });
  for (const [theirs, ours] of [
    [result.issues, findings.issues],
    [result.suggestions, findings.suggestions],
  ] as const) {
    for (const text of theirs) {
      const adopted = adopt(text, source, locate, isLinted);
      if (adopted != null) ours.push(adopted);
    }
  }
  return [];
}

async function preprocessed(
  source: Source,
  findings: Findings,
): Promise<{ code: string; locate: Locate } | null> {
  if (!source.isComponent) return { code: source.code, locate: unchanged };
  try {
    const result = await preprocess(source.code, source.project.preprocess, {
      filename: source.filePath,
    });
    return { code: result.code, locate: locator(result.map) };
  } catch (error) {
    findings.issues.push(failure(error, unchanged));
    return null;
  }
}

async function readSource(
  input: AutofixInput,
  cwd: string,
  suggestions: Array<string>,
): Promise<Source> {
  const candidate = path.resolve(cwd, input.code);
  const isPath = existsSync(candidate);
  const filePath = isPath
    ? candidate
    : path.resolve(cwd, input.filename ?? "Component.svelte");
  const project = await loadProject(path.dirname(filePath), suggestions);
  return {
    code: isPath ? readFileSync(filePath, "utf8") : input.code,
    filePath,
    isComponent: filePath.endsWith(".svelte"),
    input,
    project,
  };
}

export async function autofix(
  input: AutofixInput,
  cwd: string = process.cwd(),
): Promise<AutofixResult> {
  const findings: Findings = { issues: [], suggestions: [] };
  const source = await readSource(input, cwd, findings.suggestions);
  const ready = await preprocessed(source, findings);
  if (ready != null && source.isComponent)
    findings.issues.push(...compileFindings(ready.code, source, ready.locate));
  if (source.isComponent)
    findings.issues.push(
      ...schemaFindings(source.code, source.filePath, source.project.natives),
    );
  const isLinted = await didLint(source, findings);
  const notes =
    ready == null
      ? []
      : await svelteFindings(
          ready.code,
          source,
          ready.locate,
          isLinted,
          findings,
        );
  const issues = [...new Set(findings.issues)];
  const suggestions = [...new Set(findings.suggestions)];
  return {
    issues,
    suggestions: [...suggestions, ...notes],
    require_another_tool_call_after_fixing:
      issues.length > 0 || suggestions.length > 0,
  };
}

function counted(count: number, noun: string): string {
  return `${count} ${noun}${count === 1 ? "" : "s"}`;
}

export async function fix(
  files: Array<string>,
  output: Writable = process.stdout,
): Promise<number> {
  if (files.length === 0)
    throw new Error(
      "Pass the files to check, such as sveltenative fix src/App.svelte.",
    );
  let issueCount = 0;
  let suggestionCount = 0;
  for (const file of files) {
    if (!existsSync(file)) throw new Error(`There's no file at ${file}.`);
    const { issues, suggestions } = await autofix({ code: file });
    issueCount += issues.length;
    suggestionCount += suggestions.length;
    if (issues.length === 0 && suggestions.length === 0) continue;
    output.write(`${file}\n`);
    for (const issue of issues) output.write(`  ✖ ${issue}\n`);
    for (const suggestion of suggestions) output.write(`  • ${suggestion}\n`);
  }
  const checked = counted(files.length, "file");
  output.write(
    issueCount === 0 && suggestionCount === 0
      ? `Checked ${checked}. There's nothing to fix.\n`
      : `Checked ${checked} and found ${counted(issueCount, "issue")} and ${counted(suggestionCount, "suggestion")}.\n`,
  );
  return issueCount;
}
