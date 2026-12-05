import path from "node:path";
import ts from "typescript";

const root = path.resolve(import.meta.dirname, "..");
const source = path.join(root, "src/elements.ts");

function declarations(file: ts.SourceFile): {
  elements: ts.InterfaceDeclaration;
  markup: ts.InterfaceDeclaration;
  modifiers: ts.TypeAliasDeclaration;
  colors: Record<"named" | "system" | "css", ts.TypeAliasDeclaration>;
} {
  const interfaces = new Map<string, ts.InterfaceDeclaration>();
  const aliases = new Map<string, ts.TypeAliasDeclaration>();
  const visit = (node: ts.Node): void => {
    if (ts.isInterfaceDeclaration(node)) interfaces.set(node.name.text, node);
    if (ts.isTypeAliasDeclaration(node)) aliases.set(node.name.text, node);
    ts.forEachChild(node, visit);
  };
  visit(file);
  const elements = interfaces.get("NativeElements");
  const markup = interfaces.get("MarkupElements");
  const modifiers = aliases.get("Modifiers");
  const colors = ["NamedColor", "SystemColor", "CSSColorName"].map((name) =>
    aliases.get(name),
  );
  const [named, system, css] = colors;
  if (
    elements == null ||
    markup == null ||
    modifiers == null ||
    named == null ||
    system == null ||
    css == null
  )
    throw new Error("src/elements.ts changed shape.");
  return { elements, markup, modifiers, colors: { named, system, css } };
}

type Loaded = { checker: ts.TypeChecker; file: ts.SourceFile } & ReturnType<
  typeof declarations
>;

const cache = new Map<string, Loaded>();

export function load(): Loaded {
  const cached = cache.get(source);
  if (cached != null) return cached;
  const program = ts.createProgram([source], {
    strict: true,
    noEmit: true,
    target: ts.ScriptTarget.ES2023,
    module: ts.ModuleKind.ESNext,
    moduleResolution: ts.ModuleResolutionKind.Bundler,
    allowImportingTsExtensions: true,
  });
  const file = program.getSourceFile(source);
  if (file == null) throw new Error("Couldn't read src/elements.ts.");
  const loaded = {
    checker: program.getTypeChecker(),
    file,
    ...declarations(file),
  };
  cache.set(source, loaded);
  return loaded;
}

function variants(type: ts.Type): ReadonlyArray<ts.Type> {
  return type.isUnion() ? type.types : [type];
}

function isOpenString(type: ts.Type): boolean {
  return (
    (type.flags &
      (ts.TypeFlags.String |
        ts.TypeFlags.TemplateLiteral |
        ts.TypeFlags.StringMapping |
        ts.TypeFlags.Intersection |
        ts.TypeFlags.Any |
        ts.TypeFlags.Unknown)) !==
    0
  );
}

function literal(type: ts.Type): string | null {
  if (type.isStringLiteral()) return type.value;
  const isCustomName =
    (type.flags & ts.TypeFlags.TemplateLiteral) !== 0 &&
    (type as ts.TemplateLiteralType).texts.join("|") === "--|";
  return isCustomName ? "--*" : null;
}

function literals(
  checker: ts.TypeChecker,
  type: ts.Type,
): Array<string> | null {
  const found: Array<string> = [];
  for (const member of variants(type)) {
    const value = literal(member);
    if (value != null) {
      found.push(value);
      continue;
    }
    if (checker.isArrayType(member)) {
      const [item] = checker.getTypeArguments(member as ts.TypeReference);
      const items = item == null ? null : literals(checker, item);
      if (items == null) return null;
      found.push(...items);
      continue;
    }
    if (isOpenString(member)) return null;
  }
  return found.length > 0 ? found : null;
}

type Binding = Record<string, boolean | null>;

function isBinding(name: string): boolean {
  return name.startsWith("bind:");
}

function parseBinding(text: string, where: string): Binding {
  const events: Binding = {};
  for (const word of text.trim().split(/\s+/)) {
    const [event, constant] = word.split("=", 2);
    if (
      event == null ||
      !/^[a-z][a-z\d]*$/.test(event) ||
      (constant != null && constant !== "true" && constant !== "false")
    )
      throw new Error(`${where} has a malformed @bind tag: "${text}".`);
    events[event] = constant == null ? null : constant === "true";
  }
  return events;
}

function bindingsOf(
  checker: ts.TypeChecker,
  type: ts.Type,
  element: string,
): Record<string, Binding> {
  const found: Record<string, Binding> = {};
  for (const member of variants(type)) {
    for (const property of checker.getPropertiesOfType(member)) {
      const name = property.getName();
      if (!isBinding(name)) continue;
      const where = `<${element}> ${name}`;
      const tags = property
        .getJsDocTags(checker)
        .filter((tag) => tag.name === "bind");
      if (tags.length !== 1)
        throw new Error(`${where} needs exactly one @bind tag.`);
      const events = parseBinding(
        ts.displayPartsToString(tags[0]?.text),
        where,
      );
      const attribute = name.slice("bind:".length);
      const previous = found[attribute];
      if (
        previous != null &&
        JSON.stringify(previous) !== JSON.stringify(events)
      )
        throw new Error(`${where} has different @bind tags in its variants.`);
      found[attribute] = events;
    }
  }
  return found;
}

function valuesOf(
  checker: ts.TypeChecker,
  type: ts.Type,
  node: ts.Node,
): Record<string, Array<string>> {
  const found = new Map<string, Set<string> | null>();
  for (const member of variants(type)) {
    for (const property of checker.getPropertiesOfType(member)) {
      const name = property.getName();
      const allowed = literals(
        checker,
        checker.getNonNullableType(
          checker.getTypeOfSymbolAtLocation(property, node),
        ),
      );
      const previous = found.get(name);
      if (allowed == null || previous === null) found.set(name, null);
      else found.set(name, new Set([...(previous ?? []), ...allowed]));
    }
  }
  const table: Record<string, Array<string>> = {};
  for (const [name, allowed] of found) {
    if (allowed != null) table[name] = [...allowed];
  }
  return table;
}

function setUnlessEmpty<V extends Record<string, unknown>>(
  target: Record<string, V>,
  name: string,
  values: V,
): void {
  if (Object.keys(values).length > 0) target[name] = values;
}

function differingBindings(
  own: Record<string, Binding>,
  shared: Record<string, Binding>,
): Record<string, Binding> {
  return Object.fromEntries(
    Object.entries(own).filter(
      ([attribute, events]) =>
        JSON.stringify(events) !== JSON.stringify(shared[attribute]),
    ),
  );
}

function differingValues(
  values: Record<string, Array<string>>,
  shared: Record<string, Array<string>>,
): Record<string, Array<string>> {
  return Object.fromEntries(
    Object.entries(values).filter(
      ([attribute, allowed]) =>
        !isBinding(attribute) &&
        JSON.stringify(allowed) !== JSON.stringify(shared[attribute]),
    ),
  );
}

function typedTable(
  checker: ts.TypeChecker,
  type: ts.Type,
  name: string,
): Record<string, Record<string, Binding>> {
  const table: Record<string, Record<string, Binding>> = {};
  for (const variant of variants(type)) {
    const property = checker.getPropertyOfType(variant, "type");
    if (property == null) continue;
    const values = literals(
      checker,
      checker.getNonNullableType(checker.getTypeOfSymbol(property)),
    );
    if (values == null) continue;
    for (const value of values)
      table[value] = bindingsOf(checker, variant, name);
  }
  return table;
}

function typedBindingsOf(
  checker: ts.TypeChecker,
  elements: ts.InterfaceDeclaration,
  file: ts.SourceFile,
): Record<string, Record<string, Record<string, Binding>>> {
  const typedBindings: Record<
    string,
    Record<string, Record<string, Binding>>
  > = {};
  for (const member of elements.members) {
    if (!ts.isPropertySignature(member) || member.type == null) continue;
    const name = member.name.getText(file).replaceAll('"', "");
    setUnlessEmpty(
      typedBindings,
      name,
      typedTable(checker, checker.getTypeFromTypeNode(member.type), name),
    );
  }
  return typedBindings;
}

export function generate(): string {
  const { checker, file, elements, modifiers } = load();
  const names = (type: ts.Type): Array<string> => [
    ...new Set(
      variants(type).flatMap((member) =>
        checker
          .getPropertiesOfType(member)
          .map((property) => property.getName()),
      ),
    ),
  ];
  const modifierType = checker.getTypeAtLocation(modifiers);
  const shared = new Set(
    names(modifierType).filter((attribute) => !isBinding(attribute)),
  );
  const sharedValues = valuesOf(checker, modifierType, modifiers);
  const sharedBindings = bindingsOf(checker, modifierType, "modifiers");
  const modifierClasses: Record<string, string> = {};
  for (const property of checker.getPropertiesOfType(modifierType)) {
    const name = property.getName();
    if (!shared.has(name)) continue;
    modifierClasses[name] = property
      .getJsDocTags(checker)
      .filter((tag) => tag.name === "class")
      .map((tag) => ts.displayPartsToString(tag.text).trim())
      .join(" ");
  }
  const own: Record<string, Array<string>> = {};
  const ownValues: Record<string, Record<string, Array<string>>> = {};
  const ownBindings: Record<string, Record<string, Binding>> = {};
  for (const member of elements.members) {
    if (!ts.isPropertySignature(member) || member.type == null) continue;
    const name = member.name.getText(file).replaceAll('"', "");
    const type = checker.getTypeFromTypeNode(member.type);
    own[name] = names(type)
      .filter((attribute) => !shared.has(attribute) && !isBinding(attribute))
      .toSorted((a, b) => a.localeCompare(b));
    setUnlessEmpty(
      ownValues,
      name,
      differingValues(valuesOf(checker, type, member), sharedValues),
    );
    setUnlessEmpty(
      ownBindings,
      name,
      differingBindings(bindingsOf(checker, type, name), sharedBindings),
    );
  }
  const typedBindings = typedBindingsOf(checker, elements, file);
  const markupOwn = Object.fromEntries(
    Object.entries(markupAttributes()).map(([element, attributes]) => [
      element,
      attributes.filter((attribute) => !shared.has(attribute)),
    ]),
  );
  const lines = [
    `export const modifiers: ReadonlySet<string> = new Set(${JSON.stringify([...shared].toSorted((a, b) => a.localeCompare(b)))});`,
    "",
    `export const modifierClasses: Readonly<Record<string, string>> = ${JSON.stringify(Object.fromEntries(Object.entries(modifierClasses).toSorted(([a], [b]) => a.localeCompare(b))))};`,
    "",
    `export const elements: Readonly<Record<string, ReadonlyArray<string>>> = ${JSON.stringify(own)};`,
    "",
    `export const elementNames: ReadonlySet<string> = new Set(${JSON.stringify(Object.keys(own))});`,
    "",
    `export const modifierValues: Readonly<Record<string, ReadonlyArray<string>>> = ${JSON.stringify(sharedValues)};`,
    "",
    `export const elementValues: Readonly<Record<string, Readonly<Record<string, ReadonlyArray<string>>>>> = ${JSON.stringify(ownValues)};`,
    "",
    `export const bindings: Readonly<Record<string, Readonly<Record<string, Readonly<Record<string, boolean | null>>>>>> = ${JSON.stringify(ownBindings)};`,
    "",
    `export const sharedBindings: Readonly<Record<string, Readonly<Record<string, boolean | null>>>> = ${JSON.stringify(sharedBindings)};`,
    "",
    `export const typedBindings: Readonly<Record<string, Readonly<Record<string, Readonly<Record<string, Readonly<Record<string, boolean | null>>>>>>>> = ${JSON.stringify(typedBindings)};`,
    "",
    `export const markupElements: Readonly<Record<string, ReadonlyArray<string>>> = ${JSON.stringify(markupOwn)};`,
    "",
  ];
  return lines.join("\n");
}

type HtmlAttribute = {
  name: string;
  description?: { kind: "markdown"; value: string };
  values?: Array<{ name: string }>;
};

export function htmlData(): string {
  const { checker, elements, markup, modifiers } = load();
  const described = (
    symbol: ts.Symbol | undefined,
  ): Pick<HtmlAttribute, "description"> => {
    const text = ts.displayPartsToString(
      symbol?.getDocumentationComment(checker),
    );
    return text === ""
      ? {}
      : { description: { kind: "markdown", value: text } };
  };
  const attributes = (
    type: ts.Type,
    node: ts.Node,
    skipped: ReadonlySet<string>,
  ): Array<HtmlAttribute> => {
    const seen = new Set(skipped);
    const found: Array<HtmlAttribute> = [];
    for (const member of variants(type)) {
      for (const property of checker.getPropertiesOfType(member)) {
        const name = property.getName();
        if (isBinding(name) || seen.has(name)) continue;
        seen.add(name);
        const allowed = literals(
          checker,
          checker.getNonNullableType(
            checker.getTypeOfSymbolAtLocation(property, node),
          ),
        )?.filter((value) => value !== "--*");
        found.push({
          name,
          ...described(property),
          ...(allowed != null &&
            allowed.length > 0 && {
              values: allowed.map((value) => ({ name: value })),
            }),
        });
      }
    }
    return found.toSorted((a, b) => a.name.localeCompare(b.name));
  };
  const globalAttributes = attributes(
    checker.getTypeAtLocation(modifiers),
    modifiers,
    new Set(),
  );
  const shared = new Set(globalAttributes.map((attribute) => attribute.name));
  const tags = [];
  for (const member of elements.members) {
    if (!ts.isPropertySignature(member) || member.type == null) continue;
    tags.push({
      name: member.name.getText().replaceAll('"', ""),
      ...described(checker.getSymbolAtLocation(member.name)),
      attributes: attributes(
        checker.getTypeFromTypeNode(member.type),
        member,
        shared,
      ),
    });
  }
  for (const member of markup.members) {
    if (!ts.isPropertySignature(member) || member.type == null) continue;
    tags.push({
      name: member.name.getText().replaceAll('"', ""),
      ...described(checker.getSymbolAtLocation(member.name)),
      attributes: attributes(
        checker.getTypeFromTypeNode(member.type),
        member,
        shared,
      ),
    });
  }
  return `${JSON.stringify({ version: 1.1, tags, globalAttributes }, null, 2)}\n`;
}

function hasColorForm(type: ts.Type): boolean {
  return variants(type).some(
    (member) =>
      (member.flags & ts.TypeFlags.TemplateLiteral) !== 0 &&
      (member as ts.TemplateLiteralType).texts[0] === "#",
  );
}

export function colorAttributes(): Array<string> {
  const { checker, elements, markup, modifiers } = load();
  const found = new Set<string>();
  const collect = (type: ts.Type, node: ts.Node): void => {
    for (const member of variants(type)) {
      for (const property of checker.getPropertiesOfType(member)) {
        const value = checker.getNonNullableType(
          checker.getTypeOfSymbolAtLocation(property, node),
        );
        if (hasColorForm(value)) found.add(property.getName());
      }
    }
  };
  collect(checker.getTypeAtLocation(modifiers), modifiers);
  for (const member of [...elements.members, ...markup.members]) {
    if (ts.isPropertySignature(member) && member.type != null)
      collect(checker.getTypeFromTypeNode(member.type), member);
  }
  return [...found].toSorted((a, b) => a.localeCompare(b));
}

export function markupAttributes(): Record<string, Array<string>> {
  const { checker, markup } = load();
  const found: Record<string, Array<string>> = {};
  for (const member of markup.members) {
    if (!ts.isPropertySignature(member) || member.type == null) continue;
    const type = checker.getTypeFromTypeNode(member.type);
    found[member.name.getText()] = checker
      .getPropertiesOfType(type)
      .map((property) => property.getName())
      .filter((name) => !isBinding(name));
  }
  return found;
}

export function colorNames(): Record<
  "named" | "system" | "css",
  Array<string>
> {
  const { checker, colors } = load();
  const names = (node: ts.Node): Array<string> =>
    literals(checker, checker.getTypeAtLocation(node)) ?? [];
  return {
    named: names(colors.named),
    system: names(colors.system),
    css: names(colors.css),
  };
}

if (import.meta.main) {
  const { writeFileSync } = await import("node:fs");
  writeFileSync(path.join(root, "src/known.ts"), generate());
  writeFileSync(path.join(root, "src/html-data.json"), htmlData());
}
