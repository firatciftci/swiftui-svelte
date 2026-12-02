import { existsSync, readdirSync, readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { elements, modifiers } from "@sveltenative/swiftui/known";
import changelog from "../changelogithub.config.ts";
import {
  colorAttributes,
  colorNames,
  markupAttributes,
} from "../scripts/elements.ts";
import { opcodes, protocol } from "../src/protocol.ts";

function captures(text: string, pattern: RegExp): Array<string> {
  const names: Array<string> = [];
  for (const [, name] of text.matchAll(pattern))
    if (name != null) names.push(name);
  return names;
}

const directory = path.resolve(import.meta.dirname, "../Sources/SvelteNative");
const files = readdirSync(directory, { encoding: "utf8", recursive: true })
  .filter((file) => file.endsWith(".swift"))
  .map((file) => ({
    file,
    text: readFileSync(path.join(directory, file), "utf8"),
  }));
const swift = files.map(({ text }) => text).join("\n");
const quoted = new Set(captures(swift, /"([a-z][\w-]*)"/gi));
const typed = new Set([...modifiers, ...Object.values(elements).flat()]);
const resolvedInJavaScript = new Set(["class", "style"]);
const readByTheParent = new Set(["selfalign", "completion", "id"]);
const readByStateFeedback = new Set(["pressed", "hovered"]);
const cssLayoutDirectory = path.join(directory, "CSSLayout");
const readByTheCSSLayout = new Set(
  readdirSync(cssLayoutDirectory, { encoding: "utf8" })
    .filter((file) => file.endsWith(".swift"))
    .flatMap((file) =>
      captures(
        readFileSync(path.join(cssLayoutDirectory, file), "utf8"),
        /"([a-z][\w-]*)"/gi,
      ),
    ),
);
const dispatchedPerAction = new Set(["ona11yaction"]);
const dispatchedByTheStore = new Set(["onintroend", "onoutroend"]);
const htmlAndSvgReaders = new Set(["Markup.swift", "Vector.swift"]);
const internal = new Set(["listens"]);
const stampedInDevelopment = new Set(["data-loc"]);

const modifierSet =
  files.find(({ file }) => file === "ModifierSet.swift")?.text ?? "";

function between(start: string, end: string): Set<string> {
  const section = modifierSet.slice(
    modifierSet.indexOf(start),
    modifierSet.indexOf(end),
  );
  return new Set(captures(section, /"([a-z\d]+)"/g));
}

const groupedAttributes = between("byAttribute", "byEvent");
const groupedEvents = between("byEvent", "byAttachment");

describe("the element schema and the Swift host", () => {
  it("has a Swift reader for every typed attribute", () => {
    const unread = [...typed].filter(
      (name) =>
        !resolvedInJavaScript.has(name) &&
        !quoted.has(name.startsWith("on") ? name.slice(2) : name),
    );
    expect(unread).toEqual([]);
  });

  it("types every attribute that Swift reads", () => {
    const untyped = new Set<string>();
    for (const { file, text } of files) {
      if (htmlAndSvgReaders.has(file)) continue;
      for (const name of captures(text, /attributes\[\s*"([\w-]+)"\s*\]/g)) {
        if (
          !typed.has(name) &&
          !internal.has(name) &&
          !stampedInDevelopment.has(name)
        )
          untyped.add(name);
      }
    }
    expect([...untyped]).toEqual([]);
  });

  it("puts every shared modifier in a ModifierSet group", () => {
    const ungrouped = [...modifiers].filter((name) =>
      name.startsWith("on")
        ? !groupedEvents.has(name.slice(2)) &&
          !dispatchedPerAction.has(name) &&
          !dispatchedByTheStore.has(name)
        : !groupedAttributes.has(name) &&
          !resolvedInJavaScript.has(name) &&
          !readByTheParent.has(name) &&
          !readByStateFeedback.has(name) &&
          !readByTheCSSLayout.has(name),
    );
    expect(ungrouped).toEqual([]);
  });

  it("checks every attribute whose type takes a color", () => {
    const checks =
      files.find(({ file }) => file === "AttributeChecks.swift")?.text ?? "";
    const styles = checks.slice(
      checks.indexOf("static let styles"),
      checks.indexOf("private static let vector"),
    );
    expect(
      captures(styles, /"([a-z]+)"/g).toSorted((a, b) => a.localeCompare(b)),
    ).toEqual(colorAttributes().filter((name) => name !== "value"));
    expect(checks).toContain('name == "value" && node.name == "colorpicker"');
  });

  it("tells Swift about every event that turns on a ModifierSet group", () => {
    const renderer = readFileSync(
      path.resolve(import.meta.dirname, "../src/renderer.ts"),
      "utf8",
    );
    const list = renderer.slice(
      renderer.indexOf("const observedEvents"),
      renderer.indexOf("]);", renderer.indexOf("const observedEvents")),
    );
    const observed = new Set(captures(list, /"([a-z\d]+)"/g));
    expect([...groupedEvents].filter((name) => !observed.has(name))).toEqual(
      [],
    );
  });

  it("groups only typed modifiers", () => {
    const unknown: Array<string> = [];
    for (const name of groupedAttributes)
      if (!modifiers.has(name)) unknown.push(name);
    expect(unknown).toEqual([]);
  });
});

describe("the markup subset and the Swift host", () => {
  const readers = files.filter(({ file }) => htmlAndSvgReaders.has(file));
  const read = new Set(
    readers.flatMap(({ text }) =>
      captures(text, /(?:attributes\[|value\(|first\(|offset\()\s*"([\w-]+)"/g),
    ),
  );
  const inherited = new Set([
    ...modifiers,
    ...(elements.txt ?? []),
    ...(elements.asyncimage ?? []),
  ]);
  const accepted = new Set(["xmlns"]);
  const own = new Set(
    Object.values(markupAttributes())
      .flat()
      .filter((name) => !inherited.has(name)),
  );

  it("has a Swift reader for every attribute the markup types add", () => {
    expect(
      [...own].filter((name) => !quoted.has(name) && !accepted.has(name)),
    ).toEqual([]);
  });

  it("types every attribute that Markup.swift and Vector.swift read", () => {
    expect(
      [...read].filter((name) => !own.has(name) && !inherited.has(name)),
    ).toEqual([]);
  });
});

function sorted(list: Iterable<string>): Array<string> {
  return [...new Set(list)].toSorted((a, b) => a.localeCompare(b));
}

describe("the color names and the Swift host", () => {
  const palette =
    files.find(({ file }) => file === "Palette.swift")?.text ?? "";
  const section = (start: string, end: string): string =>
    palette.slice(
      palette.indexOf(start),
      palette.indexOf(end, palette.indexOf(start)),
    );
  const names = colorNames();

  it("types every SwiftUI color name that Palette reads", () => {
    const cases = section("func named(", "default: nil");
    expect(sorted(captures(cases, /"(\w+)"/g))).toEqual(sorted(names.named));
  });

  it("types every system color name that Palette reads on each platform", () => {
    const body = section("func system(", "\n    }\n");
    for (const platform of body.split("#elseif").slice(0, 2))
      expect(sorted(captures(platform, /"(\w+)"/g))).toEqual(
        sorted(names.system),
      );
  });

  it("types the CSS color names that Palette reads", () => {
    const table = section(`let table = """`, `        """`);
    expect(sorted(captures(table, /\b([a-z]+) [\da-f]{6}\b/g))).toEqual(
      sorted(names.css),
    );
  });
});

describe("the bridge globals", () => {
  const declarations = readFileSync(
    path.resolve(import.meta.dirname, "../src/globals.d.ts"),
    "utf8",
  );
  const declared = new Set(
    captures(declarations, /declare (?:function|var) (__\w+)/g),
  );
  const globals = new Set(captures(swift, /"(__\w+)"/g));
  const named = (prefix: string): Array<string> =>
    [...globals]
      .filter((name) => name.startsWith(prefix))
      .toSorted((a, b) => a.localeCompare(b));

  it("declares every global that Swift installs, and nothing else", () => {
    expect(named("__native")).toEqual(
      [...declared]
        .filter((name) => name.startsWith("__native"))
        .toSorted((a, b) => a.localeCompare(b)),
    );
  });

  it("declares every JavaScript function that Swift calls", () => {
    expect(named("__svelte").filter((name) => !declared.has(name))).toEqual([]);
  });
});

it("leaves concurrency checking on everywhere in the Swift package", () => {
  const escapes = files.flatMap(({ file, text }) =>
    captures(
      text,
      /(@unchecked Sendable|nonisolated\(unsafe\)|\bUnchecked\b|dispatchPrecondition)/g,
    ).map((escape) => `${file}: ${escape}`),
  );
  expect(escapes).toEqual([]);
});

it("keeps public value types off the main actor, and views and the runtime on it", () => {
  const mainActor = new Set([
    "NativeElement",
    "NativeHandle",
    "SvelteNotificationsDelegate",
    "SvelteRuntime",
    "SvelteView",
  ]);
  const sources = [
    ...files.map(({ text }) => text),
    ...[
      "SvelteNativeCharts",
      "SvelteNativeMaps",
      "SvelteNativeNotifications",
    ].flatMap((product) => {
      const folder = path.resolve(import.meta.dirname, "../Sources", product);
      return readdirSync(folder)
        .filter((file) => file.endsWith(".swift"))
        .map((file) => readFileSync(path.join(folder, file), "utf8"));
    }),
  ].join("\n");
  const misplaced: Array<string> = [];
  for (const [
    ,
    modifiers = "",
    kind,
    name = "",
    conformances = "",
  ] of sources.matchAll(
    /^[ \t]*((?:(?:nonisolated|public|final|@MainActor)[ \t]+)+)(struct|enum|class|protocol)[ \t]+(\w+)((?:[^\w{][^{]*)?)\{/gm,
  )) {
    if (!modifiers.includes("public")) continue;
    const isNonisolated = modifiers.includes("nonisolated");
    const isSendable = kind === "protocol" || conformances.includes("Sendable");
    if (mainActor.has(name) ? isNonisolated : !isNonisolated || !isSendable)
      misplaced.push(name);
  }
  expect(misplaced).toEqual([]);
});

it("declares dev server sources only in debug builds", () => {
  const source =
    files.find(({ file }) => file === "SvelteSource.swift")?.text ?? "";
  const debug = source.slice(
    source.indexOf("#if DEBUG"),
    source.indexOf("#endif"),
  );
  expect(captures(source, /(static func devServer)/g)).toHaveLength(2);
  expect(captures(debug, /(static func devServer)/g)).toHaveLength(2);
});

it("runs the Swift tests without a JIT, as JavaScriptCore runs on iPhone and iPad", () => {
  const root = path.resolve(import.meta.dirname, "..");
  const { scripts } = JSON.parse(
    readFileSync(path.join(root, "package.json"), "utf8"),
  ) as { scripts: Record<string, string> };
  const workflow = readFileSync(
    path.join(root, ".github/workflows/ci.yml"),
    "utf8",
  );
  expect(scripts["test:swift"]).toMatch(/^JSC_useJIT=0 xcrun swift test /);
  expect(workflow).toContain("JSC_useJIT=0 xcrun swift test ");
  expect(workflow).toContain('TEST_RUNNER_JSC_useJIT: "0"');
});

it("groups every commit type that a pull request title may use in the release notes", () => {
  const workflow = readFileSync(
    path.resolve(import.meta.dirname, "../.github/workflows/pr-title.yml"),
    "utf8",
  );
  const pattern = /grep -qE '\^\(([a-z|]+)\)/.exec(workflow)?.[1] ?? "";
  const listed = /Allowed types: ([a-z, ]+)\./.exec(workflow)?.[1] ?? "";
  const allowed = new Set(pattern.split("|"));
  expect(allowed.size).toBeGreaterThan(5);
  expect(new Set(listed.split(", "))).toEqual(allowed);
  expect(new Set(Object.keys(changelog.types))).toEqual(allowed);
});

function readRepoFile(file: string): string {
  return readFileSync(path.resolve(import.meta.dirname, "..", file), "utf8");
}

it("keeps the bridge protocol frozen at the version that 1.0 ships", () => {
  const swift = /static let protocolVersion = (\d+)/.exec(
    readRepoFile("Sources/SvelteNative/NodeStore.swift"),
  )?.[1];
  const conformance: unknown = JSON.parse(
    readRepoFile("conformance/batches.json"),
  );
  const spec = readRepoFile("docs/protocol.md");
  expect({ protocol, opcodes }).toEqual({
    protocol: 4,
    opcodes: {
      root: 0,
      insert: 1,
      move: 2,
      remove: 3,
      attr: 4,
      unattr: 5,
      text: 6,
      name: 7,
    },
  });
  expect(Number(swift)).toBe(protocol);
  expect(conformance).toMatchObject({ protocol });
  expect(new Set(spec.match(/protocol (?:version )?\d+/g))).toEqual(
    new Set([
      `protocol version ${String(protocol)}`,
      `protocol ${String(protocol)}`,
    ]),
  );
  expect(spec).not.toContain("__nativeProtocols");
});

it("tags a release only after npm publishes every package of that version", async () => {
  const { default: bump } = await import("../bump.config.ts");
  const packages = readdirSync(path.resolve(import.meta.dirname, "../packages"))
    .map((name) => `packages/${name}/package.json`)
    .filter((file) =>
      existsSync(path.resolve(import.meta.dirname, "..", file)),
    );
  expect(bump.tag).toBe(false);
  expect(
    new Set(bump.files?.filter((file) => file.startsWith("packages/"))),
  ).toEqual(new Set(packages));
  const workflow = readRepoFile(".github/workflows/release.yml");
  expect(workflow).toContain("workflow_dispatch:");
  expect(workflow).not.toMatch(/^\s+tags:/m);
  const order = [
    "Refuse a version that's already tagged",
    "Require green CI for this commit",
    "pnpm run check",
    "pnpm test",
    "pnpm run package",
    "pnpm stage publish --access public --provenance",
    "Wait for npm to publish every package",
    "Check each package's provenance",
    "Create the tag",
  ].map((step) => workflow.indexOf(step));
  expect(order).not.toContain(-1);
  expect(order.toSorted((a, b) => a - b)).toEqual(order);
  const verify = workflow.slice(workflow.indexOf("\n  verify:\n"));
  for (const step of [
    "needs: release",
    'npx --yes "@sveltenative/cli@$VERSION" create hello-app',
    "-resolvePackageDependencies",
    "Package.resolved",
    "npm run ios",
    "npx sveltenative doctor",
  ])
    expect(verify).toContain(step);
});

it("documents the Svelte range that the package accepts", () => {
  const manifest: unknown = JSON.parse(readRepoFile("package.json"));
  const range =
    typeof manifest === "object" &&
    manifest != null &&
    "peerDependencies" in manifest &&
    typeof manifest.peerDependencies === "object" &&
    manifest.peerDependencies != null &&
    "svelte" in manifest.peerDependencies
      ? manifest.peerDependencies.svelte
      : undefined;
  expect(range).toBeTypeOf("string");
  expect(readRepoFile("docs/getting-started.md")).toContain(
    `npm install -D @sveltenative/swiftui @sveltenative/cli "svelte@${String(range)}"`,
  );
  expect(readRepoFile("docs/svelte-versions.md")).toContain(
    `The current range is \`${String(range)}\`.`,
  );
  expect(readRepoFile("docs/README.md")).toContain("(svelte-versions.md)");
});

it("states the bundle budget that the size test enforces", () => {
  const limits =
    /const budget = \{ minified: ([\d_]+), gzipped: ([\d_]+) \}/.exec(
      readRepoFile("test/vite.test.ts"),
    );
  const [minified, gzipped] = [limits?.[1], limits?.[2]].map((value) =>
    Math.floor(Number(value?.replaceAll("_", "")) / 1000),
  );
  expect(readRepoFile("CONTRIBUTING.md")).toContain(
    `about ${minified} KB minified or ${gzipped} KB gzipped`,
  );
});

it("answers every Tailwind warning in the debugging FAQ", () => {
  const headings = new Set(
    Array.from(
      readRepoFile("docs/debugging.md").matchAll(/^### (.+)$/gm),
      (match) => match[1],
    ),
  );
  const build = readRepoFile("src/tailwind/build.ts");
  for (const [phrase, heading] of [
    [
      "isn't supported by Svelte Native: ",
      'Tailwind class "…" isn\'t supported by Svelte Native',
    ],
    ["isn't a Tailwind utility.", '"…" isn\'t a Tailwind utility'],
  ]) {
    expect(build).toContain(phrase);
    expect(headings).toContain(heading);
  }
});
