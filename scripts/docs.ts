import { readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import ts from "typescript";
import { modifierGroups, sections } from "../example/src/catalog/sections.ts";
import { slugify } from "./check-docs.ts";
import { load } from "./elements.ts";

const root = path.resolve(import.meta.dirname, "..");
const catalog = path.join(root, "example/src/catalog");
const reference = path.join(root, "documentation/docs/98-reference");
const repository = "https://github.com/sveltenative/sveltenative/blob/main";
const printer = ts.createPrinter({ removeComments: true });
const classForms: ReadonlyMap<string, string> = new Map([
  ["aspectratio", "aspect"],
  ["grow", "grow"],
  ["shrink", "shrink"],
]);

type Attribute = { name: string; types: Array<string>; doc: string };
type Entry = { doc: string; own: Array<Attribute>; isModified: boolean };

function cell(text: string): string {
  return text
    .replaceAll(/\s+/g, " ")
    .trim()
    .replaceAll("|", String.raw`\|`);
}

function spelled(type: string): string {
  const match = /^DetailHandler(?:<(.+)>)?$/s.exec(type.trim());
  if (match == null) return type;
  const parameters = match[1] ?? "null";
  let depth = 0;
  let split = -1;
  for (const [index, character] of [...parameters].entries()) {
    if ("<({[".includes(character)) depth += 1;
    if (">)}]".includes(character)) depth -= 1;
    if (character === "," && depth === 0) split = index;
  }
  const detail = split < 0 ? parameters : parameters.slice(0, split);
  const result = split < 0 ? "void" : parameters.slice(split + 1).trim();
  return `(event: CustomEvent<${detail.trim()}>) => ${result}`;
}

function union(types: Array<string>): string {
  const spelledTypes = types.map((type) => spelled(type));
  if (spelledTypes.length === 1) return spelledTypes[0] ?? "";
  return spelledTypes
    .map((type) =>
      type.startsWith("(") && type.includes("=>") ? `(${type})` : type,
    )
    .join(" | ");
}

function table(attributes: Array<Attribute>): Array<string> {
  return [
    "| Attribute | Type | Description |",
    "| --- | --- | --- |",
    ...attributes.map(
      (attribute) =>
        `| \`${attribute.name}\` | \`${cell(union(attribute.types))}\` | ${cell(attribute.doc)} |`,
    ),
  ];
}

function example(folder: string, name: string, uses: Array<string>): string {
  const file = path.join(catalog, folder, `${name.replace(":", "-")}.svelte`);
  const source = readFileSync(file, "utf8").trim();
  for (const used of uses) {
    const form = classForms.get(used);
    const hasClassForm =
      form != null &&
      new RegExp(String.raw`class="[^"]*\b${form}\b`).test(source);
    if (
      !hasClassForm &&
      !new RegExp(String.raw`[\s{<]${used}[\s=/>}]`).test(source)
    )
      throw new Error(`${path.relative(root, file)} doesn't use ${used}.`);
  }
  return ["```svelte", source, "```"].join("\n");
}

function checkListed(
  kind: string,
  known: ReadonlySet<string>,
  listed: Array<string>,
): void {
  const missing = [...known].filter((name) => !listed.includes(name));
  const unknown = listed.filter((name) => !known.has(name));
  if (
    missing.length === 0 &&
    unknown.length === 0 &&
    new Set(listed).size === listed.length
  )
    return;
  throw new Error(
    `List every ${kind} in example/src/catalog/sections.ts once. Missing: ${missing.join(", ") || "none"}. Unknown: ${unknown.join(", ") || "none"}.`,
  );
}

function hasIndexedAccess(node: ts.Node): boolean {
  return (
    ts.isIndexedAccessTypeNode(node) ||
    (ts.forEachChild(node, (child) => hasIndexedAccess(child) || undefined) ??
      false)
  );
}

class Reader {
  private readonly aliases = new Map<string, ts.TypeAliasDeclaration>();
  private readonly checker: ts.TypeChecker;
  private readonly file: ts.SourceFile;
  readonly referenced = new Set<string>();

  constructor(
    checker: ts.TypeChecker,
    file: ts.SourceFile,
    modifiers: ts.TypeAliasDeclaration,
  ) {
    this.checker = checker;
    this.file = file;
    for (const statement of file.statements) {
      if (statement !== modifiers && ts.isTypeAliasDeclaration(statement))
        this.aliases.set(statement.name.text, statement);
    }
  }

  private body(name: string, alias: ts.TypeAliasDeclaration): string {
    if (!hasIndexedAccess(alias.type))
      return alias.getText(this.file).replace(/^export /, "");
    const type = this.checker.getTypeFromTypeNode(alias.type);
    const text = this.checker.typeToString(
      type,
      undefined,
      ts.TypeFormatFlags.NoTruncation,
    );
    return `type ${name} = ${text};`;
  }

  private add(found: Array<Attribute>, property: ts.Symbol): void {
    const declaration = property.declarations?.[0];
    if (
      declaration == null ||
      !ts.isPropertySignature(declaration) ||
      declaration.type == null
    )
      return;
    this.collect(declaration.type);
    const nodes = ts.isUnionTypeNode(declaration.type)
      ? [...declaration.type.types]
      : [declaration.type];
    const types = nodes
      .map((node) =>
        printer.printNode(ts.EmitHint.Unspecified, node, this.file),
      )
      .filter((text) => text !== "undefined");
    const name = property.getName();
    const description = this.doc(property);
    const known = found.find((attribute) => attribute.name === name);
    if (known == null) {
      found.push({ name, types, doc: description });
      return;
    }
    for (const text of types) {
      if (!known.types.includes(text)) known.types.push(text);
    }
    if (!known.doc.includes(description))
      known.doc = `${known.doc} ${description}`;
  }

  private collect(node: ts.Node): void {
    if (ts.isTypeReferenceNode(node)) {
      const name = node.typeName.getText(this.file);
      const alias = this.aliases.get(name);
      if (alias != null && !this.referenced.has(name)) {
        this.referenced.add(name);
        this.collect(alias.type);
      }
    }
    ts.forEachChild(node, (child) => {
      this.collect(child);
    });
  }

  doc(symbol: ts.Symbol | undefined): string {
    if (symbol == null) return "";
    const text = ts.displayPartsToString(
      symbol.getDocumentationComment(this.checker),
    );
    const isIOS = symbol
      .getJsDocTags(this.checker)
      .some(
        (tag) =>
          tag.name === "platform" &&
          ts.displayPartsToString(tag.text).trim() === "ios",
      );
    return isIOS ? `${text} _iOS-specific._` : text;
  }

  attributes(type: ts.Type): Array<Attribute> {
    const found: Array<Attribute> = [];
    const members = type.isUnion() ? type.types : [type];
    for (const member of members) {
      for (const property of this.checker.getPropertiesOfType(member))
        this.add(found, property);
    }
    return found;
  }

  aliasSections(): Array<string> {
    const names = [...this.referenced].toSorted((a, b) => a.localeCompare(b));
    return names.flatMap((name) => {
      const alias = this.aliases.get(name);
      if (alias == null) return [];
      const description = this.doc(
        this.checker.getSymbolAtLocation(alias.name),
      );
      return [
        "",
        `## \`${name}\``,
        ...(description === "" ? [] : ["", description]),
        "",
        "```ts",
        this.body(name, alias),
        "```",
      ];
    });
  }
}

function entrySection(
  name: string,
  entry: Entry,
  heading: string,
): Array<string> {
  return [
    "",
    `${heading} \`${name}\``,
    "",
    entry.doc,
    "",
    ...(entry.own.length === 0
      ? ["This element has no attributes of its own."]
      : table(entry.own)),
    ...(entry.isModified ? [] : ["", "This element doesn't take modifiers."]),
  ];
}

function eventsPage(
  entries: ReadonlyMap<string, Entry>,
  shared: Array<Attribute>,
  link: (name: string) => string,
): Array<string> {
  const events = new Map<
    string,
    { elements: Array<string>; types: Set<string> }
  >();
  const note = (name: string, element: string, attribute: Attribute): void => {
    const event = events.get(name) ?? { elements: [], types: new Set() };
    event.elements.push(element);
    event.types.add(union(attribute.types));
    events.set(name, event);
  };
  for (const attribute of shared)
    if (/^on[a-z]/.test(attribute.name))
      note(
        attribute.name,
        "Every element (see [modifiers](modifiers))",
        attribute,
      );
  const elements = sections.flatMap((section) => section.elements);
  for (const name of elements) {
    const own = entries.get(name)?.own ?? [];
    for (const attribute of own)
      if (/^on[a-z]/.test(attribute.name))
        note(attribute.name, `[\`${name}\`](${link(name)})`, attribute);
  }
  const sorted = [...events].toSorted(([a], [b]) => a.localeCompare(b));
  return [
    "",
    "Every event that an element fires, with the elements that fire it and the type of its handler. Each element's entry describes when its events run.",
    "",
    "| Event | Elements | Handler |",
    "| --- | --- | --- |",
    ...sorted.map(([name, event]) => {
      const types = [...event.types];
      const handler =
        types.length === 1
          ? `\`${cell(spelled(types[0] ?? ""))}\``
          : "Differs by element; see its entry";
      return `| \`${name}\` | ${event.elements.join(", ")} | ${handler} |`;
    }),
  ];
}

const examplePages = new Map([["input", "input-text"]]);

function elementSection(name: string, entry: Entry): Array<string> {
  return [
    ...entrySection(name, entry, "###"),
    "",
    example("elements", examplePages.get(name) ?? name, [name]),
  ];
}

function read(): {
  entries: Map<string, Entry>;
  markup: Map<string, Entry>;
  shared: Array<Attribute>;
  reader: Reader;
} {
  const { checker, file, elements, markup: markupElements, modifiers } = load();
  const reader = new Reader(checker, file, modifiers);
  const shared = reader.attributes(checker.getTypeAtLocation(modifiers));
  const modifierNames = shared.map((attribute) => attribute.name);
  const htmlModifiers = file.statements.find(
    (statement) =>
      ts.isTypeAliasDeclaration(statement) &&
      statement.name.text === "HTMLModifiers",
  );
  const sharedAttributes = [
    ...shared,
    ...(htmlModifiers == null
      ? []
      : reader.attributes(checker.getTypeAtLocation(htmlModifiers))),
  ];
  const isShared = (attribute: Attribute): boolean =>
    sharedAttributes.some(
      (modifier) =>
        modifier.name === attribute.name &&
        modifier.doc === attribute.doc &&
        union(modifier.types) === union(attribute.types),
    );
  const collect = (
    declaration: ts.InterfaceDeclaration,
  ): Map<string, Entry> => {
    const found = new Map<string, Entry>();
    for (const member of declaration.members) {
      if (!ts.isPropertySignature(member) || member.type == null) continue;
      const all = reader.attributes(checker.getTypeFromTypeNode(member.type));
      const own = all.filter((attribute) => !isShared(attribute));
      found.set(member.name.getText(file).replaceAll('"', ""), {
        doc: reader.doc(checker.getSymbolAtLocation(member.name)),
        own,
        isModified: modifierNames.every((name) =>
          all.some((attribute) => attribute.name === name),
        ),
      });
    }
    return found;
  };
  const coveredElsewhere = new Set([
    "option",
    "optgroup",
    "summary",
    "legend",
    "output",
    "section",
    "header",
    "footer",
    "nav",
    "main",
    "article",
    "aside",
  ]);
  const entries = collect(elements);
  const markup = collect(markupElements);
  const knownElements = new Set<string>();
  for (const name of entries.keys())
    if (!coveredElsewhere.has(name)) knownElements.add(name);
  checkListed("element", knownElements, [
    ...new Set(
      sections
        .flatMap((section) => section.elements)
        .filter((name) => !markup.has(name))
        .map((name) => (name.startsWith("input-") ? "input" : name)),
    ),
  ]);
  checkListed(
    "modifier",
    new Set(modifierNames),
    modifierGroups.flatMap((group) => group.modifiers),
  );
  return { entries, markup, shared, reader };
}

function documentedSections(): Array<{
  title: string;
  elements: Array<string>;
}> {
  const seen = new Set<string>();
  return sections.map((section) => ({
    title: section.title,
    elements: section.elements
      .map((name) => (name.startsWith("input-") ? "input" : name))
      .filter((name) => {
        if (seen.has(name)) return false;
        seen.add(name);
        return true;
      }),
  }));
}

function page(title: string, lines: Array<string>): string {
  return ["---", `title: ${title}`, "---", ...lines, ""].join("\n");
}

function generate(): Map<string, string> {
  const { entries, markup, shared, reader } = read();
  const documented = documentedSections();
  const anchors = new Map<string, string>();
  for (const section of documented)
    for (const name of section.elements)
      anchors.set(
        name,
        markup.has(name)
          ? `html-and-svg#${slugify(name)}`
          : `elements#${slugify(section.title)}-${slugify(name)}`,
      );
  const anchor = (name: string): string => {
    const found = anchors.get(name);
    if (found == null) throw new Error(`${name} isn't in any section.`);
    return found;
  };
  const contents = documented.map((section) => {
    const links = section.elements.map(
      (name) => `[\`${name}\`](${anchor(name).replace(/^elements#/, "#")})`,
    );
    return `- [${section.title}](#${slugify(section.title)}): ${links.join(", ")}`;
  });
  const groups = modifierGroups.map(
    (group) =>
      `[${group.title.toLowerCase()}](modifiers#${slugify(group.title)})`,
  );
  const elements = page("Elements", [
    "",
    `These reference pages list every element and modifier in Svelte Native, with the type of each attribute and an example of its use. A script generates them from the TSDoc in [\`src/elements.ts\`](${repository}/src/elements.ts) and the examples in [\`example/src/catalog\`](${repository}/example/src/catalog), which the example app shows in its Catalog tab; to change the pages, edit those files and run \`pnpm run docs\`.`,
    "",
    "Every element also takes the [modifiers](modifiers), unless its entry says it doesn't.",
    "",
    "Descriptions that end in _iOS-specific_ use iOS names or features, so a host for another platform might not support them.",
    "",
    ...contents,
    "- [HTML and SVG](html-and-svg)",
    `- [Modifiers](modifiers): ${groups.join(", ")}`,
    "- [Events](events)",
    "- [Value types](value-types)",
    ...documented.flatMap((section) => [
      "",
      `## ${section.title}`,
      ...section.elements.flatMap((name) => {
        const entry = entries.get(name);
        return entry == null ? [] : elementSection(name, entry);
      }),
    ]),
  ]);
  const html = page("HTML and SVG", [
    "",
    "Besides its own elements, Svelte Native draws the HTML and SVG elements below, and each one takes only the attributes in its table. With `svelteOptions.namespace` set to `svelteNative` in `tsconfig.json`, as the template sets it, `svelte-check` reports any other HTML or SVG element or attribute. Most HTML elements also take the modifiers. The elements inside an `svg` take only their SVG attributes, and an `svg` passes its own presentation attributes, such as `fill` and `stroke`, down to them.",
    ...[...markup].flatMap(([name, entry]) => entrySection(name, entry, "##")),
  ]);
  const modifiers = page("Modifiers", [
    "",
    "Every element takes these attributes, except the few whose entries say they don't. They're grouped by what they do, and each group ends with an example.",
    ...modifierGroups.flatMap((group) => [
      "",
      `## ${group.title}`,
      "",
      ...(group.modifiers.length === 0
        ? []
        : [
            ...table(
              group.modifiers.flatMap((name) =>
                shared.filter((attribute) => attribute.name === name),
              ),
            ),
            "",
          ]),
      example("modifiers", group.name, group.modifiers),
    ]),
  ]);
  const events = page("Events", eventsPage(entries, shared, anchor));
  const values = page("Value types", [
    "",
    "The attribute types on the other reference pages refer to these types from `src/elements.ts`.",
    ...reader.aliasSections(),
  ]);
  return new Map([
    ["10-elements.md", elements],
    ["20-html-and-svg.md", html],
    ["30-modifiers.md", modifiers],
    ["40-events.md", events],
    ["50-value-types.md", values],
  ]);
}

if (import.meta.main)
  for (const [name, text] of generate())
    writeFileSync(path.join(reference, name), text);
