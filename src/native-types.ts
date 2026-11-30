import { mkdirSync, readdirSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import process from "node:process";

type Token = {
  kind: "word" | "string" | "number" | "symbol";
  text: string;
  line: number;
};

type SwiftType =
  | { kind: "name"; name: string; args: Array<SwiftType> }
  | { kind: "array"; element: SwiftType }
  | { kind: "dictionary"; value: SwiftType }
  | { kind: "optional"; wrapped: SwiftType }
  | { kind: "tuple"; elements: Array<SwiftType> }
  | { kind: "opaque"; type: SwiftType }
  | { kind: "unknown"; text: string };

type Field = { name: string; type: SwiftType };

type Case = {
  name: string;
  raw: string | number | null;
  values: Array<{ label: string | null; type: SwiftType }>;
};

type Declaration = {
  name: string;
  kind: "struct" | "class" | "enum" | "alias";
  generics: Array<string>;
  inherits: Array<string>;
  fields: Array<Field>;
  cases: Array<Case>;
  keys: Map<string, string>;
  alias: SwiftType | null;
  where: string;
};

type Signature = {
  parameters: Array<Field>;
  result: SwiftType | null;
  failure: SwiftType | null;
};

type FunctionDeclaration = {
  name: string;
  signature: Signature | null;
  where: string;
};

type EventDeclaration = { name: string; payload: SwiftType | null };

type ModuleDeclaration = {
  name: string;
  functions: Array<FunctionDeclaration>;
  events: Array<EventDeclaration>;
  where: string;
};

type ComponentDeclaration = {
  name: string;
  attributes: SwiftType;
  events: Array<EventDeclaration>;
  where: string;
};

type Source = { file: string; tokens: Array<Token> };

const skipped = new Set([
  "build",
  ".build",
  "DerivedData",
  "Pods",
  "node_modules",
  "Carthage",
]);

const numbers = new Set([
  "Int",
  "Int8",
  "Int16",
  "Int32",
  "Int64",
  "UInt",
  "UInt8",
  "UInt16",
  "UInt32",
  "UInt64",
  "Double",
  "Float",
  "Float32",
  "Float64",
  "CGFloat",
  "Decimal",
  "TimeInterval",
]);

const strings = new Set([
  "String",
  "Substring",
  "Character",
  "URL",
  "UUID",
  "Date",
]);

const primitives = new Map<string, string>([
  ["Bool", "boolean"],
  ["Data", "Uint8Array"],
  ["CGPoint", "[number, number]"],
  ["CGSize", "[number, number]"],
  ["CGVector", "[number, number]"],
  ["CGRect", "[[number, number], [number, number]]"],
  ["JSONValue", "unknown"],
  ["Void", "void"],
  ["Never", "never"],
]);

const arrays = new Set(["Array", "ContiguousArray", "ArraySlice", "Set"]);

const streams = new Set([
  "AsyncStream",
  "AsyncThrowingStream",
  "AsyncSequence",
]);

const reserved = new Set([
  "break",
  "case",
  "catch",
  "class",
  "const",
  "continue",
  "debugger",
  "default",
  "delete",
  "do",
  "else",
  "enum",
  "export",
  "extends",
  "false",
  "finally",
  "for",
  "function",
  "if",
  "import",
  "in",
  "instanceof",
  "new",
  "null",
  "return",
  "super",
  "switch",
  "this",
  "throw",
  "true",
  "try",
  "typeof",
  "var",
  "void",
  "while",
  "with",
]);

const symbols = ["->", "...", "..<"];

const bareAttributes = new Set([
  "MainActor",
  "Sendable",
  "concurrent",
  "escaping",
  "autoclosure",
]);

const pairs = new Map([
  ["{", "}"],
  ["(", ")"],
  ["[", "]"],
]);

const declarationKeywords = new Set([
  "struct",
  "class",
  "enum",
  "actor",
  "extension",
]);

const modifiers = new Set([
  "inout",
  "borrowing",
  "consuming",
  "sending",
  "isolated",
  "__owned",
]);

function skipAttributes(tokens: Array<Token>, start: number): number {
  let index = start;
  while (tokens[index]?.text === "@") {
    const name = tokens[index + 1]?.text ?? "";
    index += 2;
    if (!bareAttributes.has(name) && tokens[index]?.text === "(")
      index = matching(tokens, index) + 1;
  }
  return index;
}

function skipInterpolation(source: string, start: number): number {
  let depth = 0;
  let index = start;
  do {
    if (source[index] === "(") depth += 1;
    if (source[index] === ")") depth -= 1;
    index += 1;
  } while (depth > 0 && index < source.length);
  return index;
}

function readString(
  source: string,
  start: number,
): { text: string; end: number } {
  let index = start;
  while (source[index] === "#") index += 1;
  const hashes = "#".repeat(index - start);
  const isMultiline = source.startsWith('"""', index);
  const quote = isMultiline ? '"""' : '"';
  index += quote.length;
  const close = quote + hashes;
  const escape = `\\${hashes}`;
  let text = "";
  while (index < source.length && !source.startsWith(close, index)) {
    if (source.startsWith(escape, index)) {
      index += escape.length;
      if (source[index] === "(") {
        index = skipInterpolation(source, index);
        continue;
      }
    }
    text += source[index] ?? "";
    index += 1;
  }
  return { text, end: index + close.length };
}

function skipComment(source: string, start: number): number {
  if (source.startsWith("//", start)) {
    const end = source.indexOf("\n", start);
    return end === -1 ? source.length : end;
  }
  let depth = 0;
  let index = start;
  do {
    if (source.startsWith("/*", index)) {
      depth += 1;
      index += 2;
    } else if (source.startsWith("*/", index)) {
      depth -= 1;
      index += 2;
    } else index += 1;
  } while (depth > 0 && index < source.length);
  return index;
}

function lines(source: string, start: number, end: number): number {
  let count = 0;
  for (let index = start; index < end; index += 1)
    if (source[index] === "\n") count += 1;
  return count;
}

function tokenize(source: string): Array<Token> {
  const tokens: Array<Token> = [];
  let index = 0;
  let line = 1;
  while (index < source.length) {
    const char = source[index] ?? "";
    if (char === "\n") line += 1;
    if (/\s/.test(char)) {
      index += 1;
      continue;
    }
    if (source.startsWith("//", index) || source.startsWith("/*", index)) {
      const end = skipComment(source, index);
      line += lines(source, index, end);
      index = end;
      continue;
    }
    if (char === '"' || /^#+"/.test(source.slice(index, index + 8))) {
      const { text, end } = readString(source, index);
      tokens.push({ kind: "string", text, line });
      line += lines(source, index, end);
      index = end;
      continue;
    }
    const word = /^(?:`[^`]+`|[A-Z_$][\w$]*)/i.exec(
      source.slice(index, index + 256),
    );
    if (word != null) {
      tokens.push({ kind: "word", text: word[0].replaceAll("`", ""), line });
      index += word[0].length;
      continue;
    }
    const number = /^\d[\w.]*/.exec(source.slice(index, index + 64));
    if (number != null) {
      tokens.push({ kind: "number", text: number[0], line });
      index += number[0].length;
      continue;
    }
    const symbol =
      symbols.find((candidate) => source.startsWith(candidate, index)) ?? char;
    tokens.push({ kind: "symbol", text: symbol, line });
    index += symbol.length;
  }
  return tokens;
}

function matching(tokens: Array<Token>, start: number): number {
  const open = tokens[start]?.text ?? "";
  const close = pairs.get(open);
  if (close == null) return start;
  let depth = 0;
  for (let index = start; index < tokens.length; index += 1) {
    const text = tokens[index]?.text;
    if (text === open) depth += 1;
    else if (text === close) {
      depth -= 1;
      if (depth === 0) return index;
    }
  }
  return tokens.length - 1;
}

class TypeParser {
  readonly tokens: Array<Token>;
  index: number;

  constructor(tokens: Array<Token>, index: number) {
    this.tokens = tokens;
    this.index = index;
  }

  private peek(offset = 0): Token | undefined {
    return this.tokens[this.index + offset];
  }

  private is(text: string, offset = 0): boolean {
    const token = this.peek(offset);
    return token?.kind !== "string" && token?.text === text;
  }

  private eat(text: string): void {
    if (this.is(text)) this.index += 1;
  }

  private list(close: string): Array<SwiftType> {
    const types: Array<SwiftType> = [];
    while (this.peek() != null && !this.is(close)) {
      if (this.peek()?.kind === "word" && this.is(":", 1)) this.index += 2;
      else if (this.is("_") && this.peek(1)?.kind === "word" && this.is(":", 2))
        this.index += 3;
      types.push(this.parse());
      if (this.is(",")) this.index += 1;
      else if (!this.is(close)) break;
    }
    this.eat(close);
    return types;
  }

  private primary(): SwiftType {
    this.index = skipAttributes(this.tokens, this.index);
    while (modifiers.has(this.peek()?.text ?? "")) this.index += 1;
    const token = this.peek();
    if (token == null) return { kind: "unknown", text: "" };
    if (token.text === "some" || token.text === "any") {
      this.index += 1;
      return { kind: "opaque", type: this.primary() };
    }
    if (token.text === "[") return this.bracketed();
    if (token.text === "(") return this.parenthesized();
    if (token.kind !== "word") return { kind: "unknown", text: token.text };
    return this.named(token.text);
  }

  private bracketed(): SwiftType {
    this.index += 1;
    const element = this.parse();
    if (!this.is(":")) {
      this.eat("]");
      return { kind: "array", element };
    }
    this.index += 1;
    const value = this.parse();
    this.eat("]");
    return { kind: "dictionary", value };
  }

  private parenthesized(): SwiftType {
    this.index += 1;
    const elements = this.list(")");
    if (!this.isClosureTail()) return { kind: "tuple", elements };
    const start = this.index;
    while (!this.is("->") && this.peek() != null) this.index += 1;
    this.index += 1;
    this.parse();
    return { kind: "unknown", text: this.text(start) };
  }

  private isClosureTail(): boolean {
    return this.is("->") || this.is("async") || this.is("throws");
  }

  private named(first: string): SwiftType {
    this.index += 1;
    let name = first;
    let args: Array<SwiftType> = [];
    for (;;) {
      if (this.is("<")) {
        this.index += 1;
        args = this.list(">");
      } else if (this.isQualifier()) {
        name += `.${this.peek(1)?.text ?? ""}`;
        args = [];
        this.index += 2;
      } else break;
    }
    return { kind: "name", name, args };
  }

  private isQualifier(): boolean {
    return (
      this.is(".") &&
      this.peek(1)?.kind === "word" &&
      !["self", "Type", "Protocol"].includes(this.peek(1)?.text ?? "")
    );
  }

  private text(start: number): string {
    return this.tokens
      .slice(start, this.index)
      .map(({ text }) => text)
      .join(" ");
  }

  parse(): SwiftType {
    let type = this.primary();
    for (;;) {
      if (this.is("?") || this.is("!")) {
        this.index += 1;
        type = { kind: "optional", wrapped: type };
      } else if (this.is("...")) {
        this.index += 1;
        type = { kind: "array", element: type };
      } else return type;
    }
  }
}

function parseType(
  tokens: Array<Token>,
  index: number,
): { type: SwiftType; next: number } {
  const parser = new TypeParser(tokens, index);
  const type = parser.parse();
  return { type, next: parser.index };
}

function literal(token: Token | undefined): string | number | null {
  if (token == null) return null;
  if (token.kind === "string") return token.text;
  if (token.kind === "number") return Number(token.text);
  return null;
}

function inferred(token: Token | undefined): SwiftType | null {
  if (token == null) return null;
  if (token.kind === "string")
    return { kind: "name", name: "String", args: [] };
  if (token.kind === "number")
    return {
      kind: "name",
      name: token.text.includes(".") ? "Double" : "Int",
      args: [],
    };
  if (token.text === "true" || token.text === "false")
    return { kind: "name", name: "Bool", args: [] };
  return null;
}

function skipLine(tokens: Array<Token>, start: number, end: number): number {
  const line = tokens[start]?.line;
  let index = start;
  while (index < end) {
    const token = tokens[index];
    if (token == null || (token.line !== line && token.text !== "."))
      return index;
    if (pairs.has(token.text)) index = matching(tokens, index);
    index += 1;
  }
  return index;
}

function isStatic(tokens: Array<Token>, index: number): boolean {
  const line = tokens[index]?.line;
  for (let back = index - 1; back >= 0 && back >= index - 8; back -= 1) {
    const token = tokens[back];
    if (token == null || token.line !== line) return false;
    if (["static", "class", "lazy"].includes(token.text)) return true;
  }
  return false;
}

function parseCaseValues(
  tokens: Array<Token>,
  start: number,
  close: number,
): Case["values"] {
  const values: Case["values"] = [];
  let index = start;
  while (index < close) {
    let label: string | null = null;
    if (tokens[index]?.kind === "word" && tokens[index + 1]?.text === ":") {
      label = tokens[index]?.text ?? null;
      index += 2;
    }
    const parsed = parseType(tokens, index);
    values.push({ label, type: parsed.type });
    index = parsed.next;
    if (tokens[index]?.text === ",") index += 1;
    else index = Math.max(index, close);
  }
  return values;
}

function parseCases(
  tokens: Array<Token>,
  start: number,
  end: number,
  cases: Array<Case>,
): number {
  let index = start;
  while (index < end) {
    const name = tokens[index];
    if (name?.kind !== "word") return index;
    index += 1;
    let values: Case["values"] = [];
    if (tokens[index]?.text === "(") {
      const close = matching(tokens, index);
      values = parseCaseValues(tokens, index + 1, close);
      index = close + 1;
    }
    let raw: string | number | null = null;
    if (tokens[index]?.text === "=") {
      raw = literal(tokens[index + 1]);
      index += 2;
    }
    cases.push({ name: name.text, raw, values });
    if (tokens[index]?.text !== ",") return index;
    index += 1;
  }
  return index;
}

function parseGenerics(
  tokens: Array<Token>,
  start: number,
): { generics: Array<string>; next: number } {
  const generics: Array<string> = [];
  if (tokens[start]?.text !== "<") return { generics, next: start };
  let index = start;
  let depth = 0;
  let isExpectsName = true;
  do {
    const text = tokens[index]?.text ?? "";
    if (text === "<") depth += 1;
    else if (text === ">") depth -= 1;
    if (depth === 1 && isExpectsName && tokens[index]?.kind === "word") {
      generics.push(text);
      isExpectsName = false;
    }
    if (depth === 1 && text === ",") isExpectsName = true;
    index += 1;
  } while (depth > 0 && index < tokens.length);
  return { generics, next: index };
}

function parseInherits(
  tokens: Array<Token>,
  start: number,
): { inherits: Array<string>; body: number } {
  const inherits: Array<string> = [];
  let index = start;
  let isWhere = false;
  while (index < tokens.length && tokens[index]?.text !== "{") {
    const token = tokens[index];
    if (token?.text === "where") isWhere = true;
    if (!isWhere && token?.kind === "word") inherits.push(token.text);
    index += 1;
  }
  return { inherits, body: index };
}

function parseHeader(
  tokens: Array<Token>,
  start: number,
): { generics: Array<string>; inherits: Array<string>; body: number } {
  const { generics, next } = parseGenerics(tokens, start);
  const { inherits, body } = parseInherits(tokens, next);
  return { generics, inherits, body };
}

function locate(source: Source, token: Token): string {
  return `${source.file}:${String(token.line)}`;
}

function qualifiedName(name: string, scope: string): string {
  return scope === "" ? name : `${scope}.${name}`;
}

function shortName(declaration: Declaration): string {
  return declaration.name.split(".").at(-1) ?? declaration.name;
}

function newDeclaration(
  declaration: Pick<
    Declaration,
    "name" | "kind" | "generics" | "inherits" | "alias" | "where"
  >,
): Declaration {
  return { ...declaration, fields: [], cases: [], keys: new Map() };
}

function declarationKind(keyword: string): "struct" | "class" | "enum" {
  if (keyword === "enum") return "enum";
  return keyword === "struct" ? "struct" : "class";
}

function parseNominal(
  source: Source,
  keyword: Token,
  start: number,
  scope: string,
  found: Array<Declaration>,
): number {
  const { tokens } = source;
  let next = start + 1;
  let name = tokens[next]?.text ?? "";
  while (tokens[next + 1]?.text === "." && tokens[next + 2]?.kind === "word") {
    name += `.${tokens[next + 2]?.text ?? ""}`;
    next += 2;
  }
  const header = parseHeader(tokens, next + 1);
  const close = matching(tokens, header.body);
  if (keyword.text === "extension") {
    const existing = found.find((declaration) => declaration.name === name);
    existing?.inherits.push(...header.inherits);
    parseMembers(source, header.body + 1, close, name, found);
  } else {
    const declaration = newDeclaration({
      name: qualifiedName(name, scope),
      kind: declarationKind(keyword.text),
      generics: header.generics,
      inherits: header.inherits,
      alias: null,
      where: locate(source, keyword),
    });
    found.push(declaration);
    parseBody(source, header.body + 1, close, declaration, found);
  }
  return close + 1;
}

function parseAlias(
  source: Source,
  keyword: Token,
  start: number,
  end: number,
  scope: string,
  found: Array<Declaration>,
): number {
  const { tokens } = source;
  const name = tokens[start + 1]?.text ?? "";
  const { generics } = parseGenerics(tokens, start + 2);
  let next = start + 2;
  while (next < end && tokens[next]?.text !== "=") next += 1;
  const parsed = parseType(tokens, next + 1);
  found.push(
    newDeclaration({
      name: qualifiedName(name, scope),
      kind: "alias",
      generics,
      inherits: [],
      alias: parsed.type,
      where: locate(source, keyword),
    }),
  );
  return parsed.next;
}

function parseMembers(
  source: Source,
  start: number,
  end: number,
  scope: string,
  found: Array<Declaration>,
): void {
  const { tokens } = source;
  let index = start;
  while (index < end) {
    const token = tokens[index];
    if (token == null) return;
    if (token.kind === "symbol" && pairs.has(token.text))
      index = matching(tokens, index) + 1;
    else if (token.kind !== "word") index += 1;
    else if (
      declarationKeywords.has(token.text) &&
      tokens[index + 1]?.kind === "word"
    )
      index = parseNominal(source, token, index, scope, found);
    else if (token.text === "typealias" && tokens[index + 1]?.kind === "word")
      index = parseAlias(source, token, index, end, scope, found);
    else index += 1;
  }
}

function isNestedBlockKeyword(text: string): boolean {
  return declarationKeywords.has(text) || text === "func" || text === "init";
}

function skipNestedBlock(
  tokens: Array<Token>,
  start: number,
  end: number,
): number {
  let next = start;
  while (next < end && tokens[next]?.text !== "{") next += 1;
  return matching(tokens, next) + 1;
}

function parseBodyMember(
  source: Source,
  index: number,
  end: number,
  declaration: Declaration,
): number {
  const { tokens } = source;
  const token = tokens[index];
  if (token?.kind === "symbol" && pairs.has(token.text))
    return matching(tokens, index) + 1;
  const text = token?.text ?? "";
  if (isNestedBlockKeyword(text))
    return skipNestedBlock(tokens, index + 1, end);
  if (text === "case" && declaration.kind === "enum")
    return parseCases(tokens, index + 1, end, declaration.cases);
  if ((text === "let" || text === "var") && !isStatic(tokens, index))
    return parseField(tokens, index + 1, end, declaration);
  return index + 1;
}

function collectKeys(
  declaration: Declaration,
  found: Array<Declaration>,
): void {
  const keys = found.find(
    ({ name }) => name === `${declaration.name}.CodingKeys`,
  );
  const cases = keys?.cases ?? [];
  for (const { name, raw } of cases)
    declaration.keys.set(name, typeof raw === "string" ? raw : name);
}

function parseBody(
  source: Source,
  start: number,
  end: number,
  declaration: Declaration,
  found: Array<Declaration>,
): void {
  parseMembers(source, start, end, declaration.name, found);
  let index = start;
  while (index < end) index = parseBodyMember(source, index, end, declaration);
  collectKeys(declaration, found);
}

function parseField(
  tokens: Array<Token>,
  start: number,
  end: number,
  declaration: Declaration,
): number {
  const name = tokens[start];
  if (name?.kind !== "word") return start + 1;
  let index = start + 1;
  let type: SwiftType | null = null;
  if (tokens[index]?.text === ":") {
    const parsed = parseType(tokens, index + 1);
    type = parsed.type;
    index = parsed.next;
  }
  if (tokens[index]?.text === "{") return matching(tokens, index) + 1;
  if (tokens[index]?.text === "=") {
    type ??= inferred(tokens[index + 1]);
    index = skipLine(tokens, index + 1, end);
  }
  declaration.fields.push({
    name: name.text,
    type: type ?? { kind: "unknown", text: name.text },
  });
  return index;
}

function parseTypedParameters(
  tokens: Array<Token>,
  open: number,
): { parameters: Array<Field>; next: number } | null {
  const close = matching(tokens, open);
  const parameters: Array<Field> = [];
  let index = open + 1;
  while (index < close) {
    const names: Array<string> = [];
    while (tokens[index]?.kind === "word" && tokens[index + 1]?.text !== ":") {
      names.push(tokens[index]?.text ?? "");
      index += 1;
    }
    if (tokens[index + 1]?.text !== ":") return null;
    const label = tokens[index]?.text ?? "";
    const parsed = parseType(tokens, index + 2);
    parameters.push({
      name: label === "_" ? (names[0] ?? "_") : label,
      type: parsed.type,
    });
    index = parsed.next;
    if (tokens[index]?.text === ",") index += 1;
    else if (index !== close) return null;
  }
  return { parameters, next: close + 1 };
}

function parseUntypedParameters(
  tokens: Array<Token>,
  start: number,
): { parameters: Array<Field>; next: number } | null {
  const parameters: Array<Field> = [];
  let index = start;
  while (tokens[index]?.kind === "word" && tokens[index]?.text !== "in") {
    parameters.push({
      name: tokens[index]?.text ?? "",
      type: { kind: "unknown", text: "an untyped closure parameter" },
    });
    index += 1;
    if (tokens[index]?.text === ",") index += 1;
  }
  return parameters.length === 0 ? null : { parameters, next: index };
}

function parseEffects(
  tokens: Array<Token>,
  start: number,
): { failure: SwiftType | null; next: number } {
  let failure: SwiftType | null = null;
  let index = start;
  while (["async", "throws", "rethrows"].includes(tokens[index]?.text ?? "")) {
    const isThrows = tokens[index]?.text === "throws";
    index += 1;
    if (!(isThrows && tokens[index]?.text === "(")) {
      continue;
    }
    failure = parseType(tokens, index + 1).type;
    index = matching(tokens, index) + 1;
  }
  return { failure, next: index };
}

function parseSignature(tokens: Array<Token>, open: number): Signature | null {
  let index = open + 1;
  if (tokens[index]?.text === "[") index = matching(tokens, index) + 1;
  index = skipAttributes(tokens, index);
  const clause =
    tokens[index]?.text === "("
      ? parseTypedParameters(tokens, index)
      : parseUntypedParameters(tokens, index);
  if (clause == null) return null;
  const effects = parseEffects(tokens, clause.next);
  index = effects.next;
  let result: SwiftType | null = null;
  if (tokens[index]?.text === "->") {
    const parsed = parseType(tokens, index + 1);
    result = parsed.type;
    index = parsed.next;
  }
  return tokens[index]?.text === "in"
    ? { parameters: clause.parameters, result, failure: effects.failure }
    : null;
}

function parseModuleMember(
  source: Source,
  module: ModuleDeclaration,
  member: number,
): number {
  const { tokens } = source;
  const token = tokens[member];
  const name = tokens[member + 2];
  if (tokens[member + 1]?.text !== "(" || name?.kind !== "string")
    return member;
  const call = matching(tokens, member + 1);
  if (token?.text === "Function" && tokens[call + 1]?.text === "{") {
    module.functions.push({
      name: name.text,
      signature: parseSignature(tokens, call + 1),
      where: locate(source, token),
    });
    return matching(tokens, call + 1);
  }
  if (token?.text === "Event") {
    module.events.push(parseEvent(tokens, member));
    return call;
  }
  return member;
}

function parseEvent(tokens: Array<Token>, member: number): EventDeclaration {
  const isOf =
    tokens[member + 3]?.text === "," && tokens[member + 4]?.text === "of";
  return {
    name: tokens[member + 2]?.text ?? "",
    payload: isOf ? parseType(tokens, member + 6).type : null,
  };
}

function parseComponentEvents(
  tokens: Array<Token>,
  start: number,
  end: number,
): Array<EventDeclaration> {
  const events: Array<EventDeclaration> = [];
  for (let index = start; index < end; index += 1) {
    if (
      tokens[index]?.text !== "Event" ||
      tokens[index + 1]?.text !== "(" ||
      tokens[index + 2]?.kind !== "string"
    )
      continue;
    events.push(parseEvent(tokens, index));
    index = matching(tokens, index + 1);
  }
  return events;
}

function parseComponentAt(
  source: Source,
  index: number,
  found: Array<ComponentDeclaration>,
): number {
  const { tokens } = source;
  if (
    tokens[index]?.text !== "NativeComponent" ||
    tokens[index + 1]?.text !== "(" ||
    tokens[index + 2]?.kind !== "string" ||
    tokens[index + 3]?.text !== "," ||
    tokens[index + 4]?.text !== "of" ||
    tokens[index + 5]?.text !== ":"
  )
    return index;
  const close = matching(tokens, index + 1);
  found.push({
    name: tokens[index + 2]?.text ?? "",
    attributes: parseType(tokens, index + 6).type,
    events: parseComponentEvents(tokens, index + 6, close),
    where: locate(source, tokens[index]),
  });
  return close;
}

function parseComponents(
  source: Source,
  found: Array<ComponentDeclaration>,
): void {
  let index = 0;
  while (index < source.tokens.length)
    index = parseComponentAt(source, index, found) + 1;
}

function parseModuleAt(
  source: Source,
  index: number,
  found: Array<ModuleDeclaration>,
): number {
  const { tokens } = source;
  if (
    tokens[index]?.text !== "NativeModule" ||
    tokens[index + 1]?.text !== "(" ||
    tokens[index + 2]?.kind !== "string"
  )
    return index;
  const close = matching(tokens, index + 1);
  if (tokens[close + 1]?.text !== "{") return index;
  const end = matching(tokens, close + 1);
  const module: ModuleDeclaration = {
    name: tokens[index + 2]?.text ?? "",
    functions: [],
    events: [],
    where: locate(source, tokens[index]),
  };
  let member = close + 2;
  while (member < end) member = parseModuleMember(source, module, member) + 1;
  found.push(module);
  return end;
}

function parseModules(source: Source, found: Array<ModuleDeclaration>): void {
  let index = 0;
  while (index < source.tokens.length)
    index = parseModuleAt(source, index, found) + 1;
}

function swiftFiles(directory: string): Array<string> {
  const files: Array<string> = [];
  const visit = (folder: string): void => {
    let entries;
    try {
      entries = readdirSync(folder, { withFileTypes: true });
    } catch {
      return;
    }
    const ordered = entries.toSorted((a, b) => a.name.localeCompare(b.name));
    for (const entry of ordered) {
      const full = path.join(folder, entry.name);
      if (entry.isDirectory()) {
        if (
          !skipped.has(entry.name) &&
          !entry.name.startsWith(".") &&
          !/\.(?:xcodeproj|xcworkspace|xcassets|xcframework)$/.test(entry.name)
        )
          visit(full);
      } else if (entry.name.endsWith(".swift")) files.push(full);
    }
  };
  visit(directory);
  return files;
}

function primitiveType(name: string): string | null {
  if (strings.has(name)) return "string";
  if (numbers.has(name)) return "number";
  return primitives.get(name) ?? null;
}

function containerType(
  name: string,
  args: Array<SwiftType>,
  argument: (value: SwiftType | undefined) => string,
): string | null {
  const [first, second] = args;
  if (name === "Optional") return `${argument(first)} | null`;
  if (arrays.has(name)) return `Array<${argument(first)}>`;
  if (name === "Dictionary") return `Record<string, ${argument(second)}>`;
  if (streams.has(name)) return `AsyncIterable<${argument(first)}>`;
  if (name === "NativeHandle")
    return `NativeHandle<${JSON.stringify(first?.kind === "name" ? first.name : "unknown")}>`;
  return null;
}

function byCodeUnits(a: string, b: string): number {
  if (a === b) return 0;
  return a < b ? -1 : 1;
}

class Emitter {
  private readonly declarations = new Map<string, Declaration>();
  private readonly names = new Map<Declaration, string>();
  private readonly used = new Set<string>();
  readonly warnings: Array<string> = [];

  constructor(declarations: Array<Declaration>) {
    const counts = new Map<string, number>();
    for (const declaration of declarations) {
      const short = shortName(declaration);
      counts.set(short, (counts.get(short) ?? 0) + 1);
      const keys = new Set([declaration.name, short]);
      for (const key of keys)
        if (!this.declarations.has(key))
          this.declarations.set(key, declaration);
    }
    for (const declaration of declarations) {
      const short = shortName(declaration);
      this.names.set(
        declaration,
        identifier(counts.get(short) === 1 ? short : declaration.name),
      );
    }
  }

  private nameOf(declaration: Declaration): string {
    return this.names.get(declaration) ?? identifier(declaration.name);
  }

  private lookup(name: string): Declaration | undefined {
    return (
      this.declarations.get(name) ??
      this.declarations.get(name.split(".").at(-1) ?? name)
    );
  }

  private reference(declaration: Declaration): string {
    this.used.add(declaration.name);
    return `NativeTypes.${this.nameOf(declaration)}`;
  }

  private named(
    type: Extract<SwiftType, { kind: "name" }>,
    where: string,
    generics: Array<string>,
  ): string {
    const { name, args } = type;
    const argument = (value: SwiftType | undefined): string =>
      value == null ? "unknown" : this.type(value, where, generics);
    if (generics.includes(name)) return name;
    const primitive = primitiveType(name);
    if (primitive != null) return primitive;
    const container = containerType(name, args, argument);
    if (container != null) return container;
    const declaration = this.lookup(name);
    if (declaration == null)
      return this.unknown(
        `${name}, which isn't a Swift type in these sources`,
        where,
      );
    const reference = this.reference(declaration);
    return args.length === 0
      ? reference
      : `${reference}<${args.map((arg) => argument(arg)).join(", ")}>`;
  }

  private unknown(what: string, where: string): string {
    this.warnings.push(`${where}: TypeScript gets unknown for ${what}.`);
    return "unknown";
  }

  private details(values: Case["values"], where: string): string {
    if (values.length === 0) return "undefined";
    if (values.every(({ label }) => label != null))
      return `{ ${values.map(({ label, type }) => `${identifier(label ?? "")}: ${this.type(type, where)}`).join("; ")} }`;
    const [only] = values;
    if (only != null && values.length === 1) return this.type(only.type, where);
    return `[${values.map(({ type }) => this.type(type, where)).join(", ")}]`;
  }

  private declaration(declaration: Declaration): string {
    const { generics, where } = declaration;
    const name = `${this.nameOf(declaration)}${generics.length > 0 ? `<${generics.join(", ")}>` : ""}`;
    return `type ${name} = ${this.shape(declaration, where, generics)};`;
  }

  private shape(
    declaration: Declaration,
    where: string,
    generics: Array<string>,
  ): string {
    if (declaration.alias != null)
      return this.type(declaration.alias, where, generics);
    if (declaration.kind !== "enum") {
      const fields = declaration.fields.map(({ name, type }) => {
        const key = identifier(declaration.keys.get(name) ?? name);
        const isOptional =
          type.kind === "optional" ||
          (type.kind === "name" && type.name === "Optional");
        const value = this.type(type, where, generics);
        return `${key}${isOptional ? "?" : ""}: ${value}`;
      });
      return fields.length === 0
        ? "Record<string, never>"
        : `{ ${fields.join("; ")} }`;
    }
    const raw = declaration.inherits.find(
      (name) => strings.has(name) || numbers.has(name),
    );
    if (raw != null) {
      let next = 0;
      return (
        declaration.cases
          .map((item) => {
            if (strings.has(raw)) return JSON.stringify(item.raw ?? item.name);
            const value = typeof item.raw === "number" ? item.raw : next;
            next = value + 1;
            return String(value);
          })
          .join(" | ") || "never"
      );
    }
    return (
      declaration.cases
        .map(({ name, values }) => {
          const payload = values.map(
            ({ label, type }, index) =>
              `${identifier(label ?? `_${String(index)}`)}: ${this.type(type, where, generics)}`,
          );
          return `{ ${identifier(name)}: ${payload.length === 0 ? "Record<string, never>" : `{ ${payload.join("; ")} }`} }`;
        })
        .join(" | ") || "never"
    );
  }

  type(type: SwiftType, where: string, generics: Array<string> = []): string {
    switch (type.kind) {
      case "array": {
        return `Array<${this.type(type.element, where, generics)}>`;
      }
      case "dictionary": {
        return `Record<string, ${this.type(type.value, where, generics)}>`;
      }
      case "optional": {
        return `${this.type(type.wrapped, where, generics)} | null`;
      }
      case "tuple": {
        if (type.elements.length === 0) return "void";
        if (type.elements.length === 1 && type.elements[0] != null)
          return this.type(type.elements[0], where, generics);
        return this.unknown("a tuple", where);
      }
      case "opaque": {
        return this.type(type.type, where, generics);
      }
      case "unknown": {
        return this.unknown(type.text, where);
      }
      case "name": {
        return this.named(type, where, generics);
      }
    }
  }

  hasNoFields(type: SwiftType): boolean {
    if (type.kind !== "name") return false;
    const declaration = this.lookup(type.name);
    return (
      declaration != null &&
      declaration.kind !== "enum" &&
      declaration.alias == null &&
      declaration.fields.length === 0
    );
  }

  isStream(type: SwiftType | null): boolean {
    if (type == null) return false;
    if (type.kind === "opaque") return this.isStream(type.type);
    return type.kind === "name" && streams.has(type.name);
  }

  errors(failure: SwiftType | null, where: string): Array<string> {
    if (failure?.kind !== "name") return [];
    const declaration = this.lookup(failure.name);
    if (declaration?.kind !== "enum") return [];
    return declaration.cases.map(
      ({ name, values }) =>
        `${identifier(name)}: ${this.details(values, where)};`,
    );
  }

  types(): Array<string> {
    const lines: Array<string> = [];
    for (const name of this.used) {
      const declaration = this.declarations.get(name);
      if (declaration != null) lines.push(this.declaration(declaration));
    }
    return lines.toSorted(byCodeUnits);
  }
}

function indent(text: string): string {
  return text
    .split("\n")
    .map((line) => (line === "" ? line : `  ${line}`))
    .join("\n");
}

function block(head: string, lines: Array<string>, end = ";"): string {
  if (lines.length === 0) return `${head} {}${end}`;
  return `${head} {\n${indent(lines.join("\n"))}\n}${end}`;
}

function identifier(name: string): string {
  const flat = name.replaceAll(".", "_");
  return /^[A-Z_$][\w$]*$/i.test(flat) ? flat : JSON.stringify(name);
}

function parameterName(name: string, index: number): string {
  const clean =
    name !== "_" && /^[A-Z_$][\w$]*$/i.test(name)
      ? name
      : `argument${String(index + 1)}`;
  return reserved.has(clean) ? `${clean}_` : clean;
}

function canBeMissing(type: SwiftType): boolean {
  return (
    type.kind === "optional" ||
    (type.kind === "name" &&
      (type.name === "Optional" || type.name === "JSONValue"))
  );
}

function readSources(
  directories: Array<string>,
  root: string,
): {
  declarations: Array<Declaration>;
  modules: Array<ModuleDeclaration>;
  components: Array<ComponentDeclaration>;
} {
  const declarations: Array<Declaration> = [];
  const modules: Array<ModuleDeclaration> = [];
  const components: Array<ComponentDeclaration> = [];
  for (const directory of directories) {
    for (const file of swiftFiles(directory)) {
      const source = {
        file: path.relative(root, file),
        tokens: tokenize(readFileSync(file, "utf8")),
      };
      parseMembers(source, 0, source.tokens.length, "", declarations);
      parseModules(source, modules);
      parseComponents(source, components);
    }
  }
  return { declarations, modules, components };
}

function parameterList(
  emitter: Emitter,
  parameters: Array<Field>,
  where: string,
): Array<string> {
  return parameters.map(({ name, type }, index) => {
    const isOptional = parameters
      .slice(index)
      .every((item) => canBeMissing(item.type));
    return `${parameterName(name, index)}${isOptional ? "?" : ""}: ${emitter.type(type, where)}`;
  });
}

function functionMember(
  emitter: Emitter,
  moduleName: string,
  fn: FunctionDeclaration,
): { member: string; codes: Array<string> } {
  const { name, signature, where } = fn;
  if (signature == null) {
    emitter.warnings.push(
      `${where}: ${moduleName}.${name} has no closure signature, so TypeScript gets () => Promise<unknown>. Write the closure's types, like { (id: String) -> Photo in … }.`,
    );
    return {
      member: `${identifier(name)}: () => Promise<unknown>;`,
      codes: [],
    };
  }
  const { parameters, result, failure } = signature;
  const list = parameterList(emitter, parameters, where);
  const output = result == null ? "void" : emitter.type(result, where);
  const returned = emitter.isStream(result) ? output : `Promise<${output}>`;
  return {
    member: `${identifier(name)}: (${list.join(", ")}) => ${returned};`,
    codes: emitter.errors(failure, where),
  };
}

function moduleMembers(
  emitter: Emitter,
  module: ModuleDeclaration,
): { members: Array<string>; codes: Set<string> } {
  const members: Array<string> = [];
  const codes = new Set<string>();
  for (const fn of module.functions) {
    const member = functionMember(emitter, module.name, fn);
    members.push(member.member);
    for (const code of member.codes) codes.add(code);
  }
  return { members, codes };
}

function eventMembers(
  emitter: Emitter,
  events: Array<EventDeclaration>,
  where: string,
): Array<string> {
  return events.map(
    ({ name, payload }) =>
      `${identifier(name)}: ${payload == null ? "void" : emitter.type(payload, where)};`,
  );
}

function componentElements(
  emitter: Emitter,
  components: Array<ComponentDeclaration>,
  events: Record<string, Array<string>>,
): Array<string> {
  const elements: Array<string> = [];
  const seen = new Set<string>();
  for (const {
    name,
    attributes,
    events: componentEvents,
    where,
  } of components) {
    if (seen.has(name)) {
      emitter.warnings.push(
        `${where}: another NativeComponent is also named "${name}". Only the first one gets types.`,
      );
      continue;
    }
    seen.add(name);
    events[name] = componentEvents.map((event) => event.name);
    const shape = emitter.hasNoFields(attributes)
      ? "Record<never, never>"
      : emitter.type(attributes, where);
    const members = eventMembers(emitter, componentEvents, where);
    const handlers =
      members.length === 0
        ? "Record<never, never>"
        : `{ ${members.join(" ").slice(0, -1)} }`;
    elements.push(
      `${identifier(name)}: NativeElement<${shape === "unknown" ? "Record<string, unknown>" : shape}, ${handlers}>;`,
    );
  }
  return elements;
}

function elementsAugmentation(elements: Array<string>): string {
  if (elements.length === 0) return "";
  return `
declare module "@sveltenative/swiftui/elements" {
${indent(block("interface NativeElements", elements, ""))}
}
`;
}

export function nativeTypes(
  directories: Array<string>,
  root = process.cwd(),
): {
  code: string;
  warnings: Array<string>;
  components: Record<string, Array<string>>;
} {
  const { declarations, modules, components } = readSources(directories, root);
  const emitter = new Emitter(declarations);
  const functions: Array<string> = [];
  const events: Array<string> = [];
  const errors: Array<string> = [];
  const seen = new Set<string>();
  for (const module of modules) {
    if (seen.has(module.name)) {
      emitter.warnings.push(
        `${module.where}: another NativeModule is also named "${module.name}". Only the first one gets types.`,
      );
      continue;
    }
    seen.add(module.name);
    const key = identifier(module.name);
    const { members, codes } = moduleMembers(emitter, module);
    functions.push(block(`${key}:`, members));
    if (module.events.length > 0)
      events.push(
        block(`${key}:`, eventMembers(emitter, module.events, module.where)),
      );
    if (codes.size > 0) errors.push(block(`${key}:`, [...codes]));
  }
  const componentEvents: Record<string, Array<string>> = {};
  const elements = componentElements(emitter, components, componentEvents);
  const sections = [
    block("interface NativeModules", functions, ""),
    block("interface NativeEvents", events, ""),
    block("interface NativeErrors", errors, ""),
    block("namespace NativeTypes", emitter.types(), ""),
  ];
  const imports =
    elements.length === 0
      ? `import type { NativeHandle } from "@sveltenative/swiftui/native";`
      : `import type { NativeElement } from "@sveltenative/swiftui/elements";
import type { NativeHandle, NativeTypes } from "@sveltenative/swiftui/native";`;
  const code = `${imports}

declare module "@sveltenative/swiftui/native" {
${indent(sections.join("\n"))}
}
${elementsAugmentation(elements)}`;
  return { code, warnings: emitter.warnings, components: componentEvents };
}

export function syncNativeTypes(
  root: string,
  directories: Array<string>,
): Array<string> {
  const { code, warnings, components } = nativeTypes(directories, root);
  const folder = path.join(root, ".sveltenative", "types");
  mkdirSync(folder, { recursive: true });
  writeFileSync(path.join(folder, "native.d.ts"), code);
  writeFileSync(
    path.join(folder, "native.json"),
    `${JSON.stringify({ components }, null, 2)}\n`,
  );
  return warnings;
}
