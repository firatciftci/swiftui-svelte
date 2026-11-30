import { mkdirSync, mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import ts from "typescript";
import { describe, expect, it } from "vitest";
import { nativeTypes, syncNativeTypes } from "../src/native-types.ts";

const swift = String.raw`import SvelteSwiftUI

/* A photo, with "quotes" and { braces } in a comment. */
struct Photo: Codable {
    let width: Int
    var caption: String?
    let data: Data
    let takenAt: Date
    let tags: [String]
    let meta: [String: Double]
    var size: CGSize
    var rating = 3
    static let empty = Photo(width: 0)
    var area: Int { width * 2 }

    enum CodingKeys: String, CodingKey {
        case width, caption = "title", data, takenAt = "taken_at", tags, meta, size, rating
    }

    func describe() -> String {
        let label = "\(width) {"
        return label
    }
}

enum Filter: String, Codable { case none, sepia = "Sepia" }

enum Level: Int, Codable {
    case low = 1
    case high
}

indirect enum Shape: Codable {
    case circle(radius: Double)
    case square(Double)
    case empty
}

struct Page<Item: Codable>: Codable {
    let items: [Item]
    let next: Int?
}

typealias Photos = Page<Photo>

enum CameraError: NativeError {
    case denied
    case busy(seconds: Int)
    case failed(String, Int)
}

final class Session {}

struct Pin: Decodable {
    let latitude: Double
    var label: String?

    enum CodingKeys: String, CodingKey {
        case latitude, label = "title"
    }
}

struct Blank: Decodable {}

let components = [
    NativeComponent("blankview", of: Blank.self) { _, _ in EmptyView() },
    NativeComponent("pinview", of: Pin.self, events: [Event("move", of: Pin.self), Event("tap"), Event("titlechange", of: String.self)]) { _, pin in
        Text(pin.label ?? "")
    },
    NativeComponent("plainview", attributes: ["color"]) { _ in EmptyView() },
]

enum Module {
    static var module: NativeModule {
        NativeModule("camera") {
            Event("taken", of: Photo.self)
            Event("cleared")
            Function("take") { @MainActor (filter: Filter, level: Level?) async throws(CameraError) -> Photo in
                throw .denied
            }
            Function("page") { (cursor: Int?) -> Photos in Page(items: [], next: nil) }
            Function("frames") { () -> some AsyncSequence<Shape, Never> in AsyncStream { _ in } }
            Function("open") { [weak self] () -> NativeHandle<Session> in NativeHandle(Session()) }
            Function("close") { (session: NativeHandle<Session>, force: Bool?, note: String) in }
            Function("loose") { 42 }
            if Bool.random() {
                Function("lookup") { (\`default\`: String) -> [Int: String] in [:] }
            }
        }
    }
}
`.replaceAll("\\`", "`");

const usage = `import type { SvelteHTMLElements } from "svelte/elements";
import { isNativeError, nativeModule } from "swiftui-svelte/native";
import type { NativeTypes } from "swiftui-svelte/native";

const camera = nativeModule("camera");
const photo: NativeTypes.Photo = await camera.take("Sepia", 2);
const width: number = photo.width;
const title: string | null | undefined = photo.title;
const bytes: Uint8Array = photo.data;
await camera.take("none", undefined, AbortSignal.timeout(10));
const page: Array<NativeTypes.Photo> = (await camera.page()).items;
for await (const shape of camera.frames()) {
  if ("circle" in shape) void shape.circle.radius;
}
const session = await camera.open();
await camera.close(session, null, "bye");
camera.on("taken", (taken) => void taken.taken_at.toUpperCase());
camera.on("cleared", () => {});
try {
  await camera.lookup("key");
} catch (error) {
  if (isNativeError(error, "camera", "busy")) void error.details.seconds;
}
void [width, title, bytes, page];

const pin: SvelteHTMLElements["pinview"] = {
  latitude: 1,
  title: "Home",
  "bind:title": "Work",
  padding: 8,
  onmove: (moved) => void moved.latitude.toFixed(),
  ontap: () => {},
};
void pin;

const blank: SvelteHTMLElements["blankview"] = { padding: 8 };
void blank;
`;

const source = path.resolve(import.meta.dirname, "../src");

const options: ts.CompilerOptions = {
    strict: true,
    noEmit: true,
    skipLibCheck: true,
    target: ts.ScriptTarget.ES2023,
    module: ts.ModuleKind.ESNext,
    moduleResolution: ts.ModuleResolutionKind.Bundler,
    allowImportingTsExtensions: true,
    lib: ["lib.es2024.d.ts", "lib.dom.d.ts", "lib.esnext.disposable.d.ts"],
    types: [],
    paths: {
      "swiftui-svelte/native": [path.join(source, "native.ts")],
      "swiftui-svelte/elements": [path.join(source, "elements.ts")],
      "svelte/elements": [
        path.resolve(
          import.meta.dirname,
          "../node_modules/svelte/elements.d.ts",
        ),
      ],
    },
  };

const host = ts.createCompilerHost(options);

const readSourceFile = host.getSourceFile.bind(host);

const shared = new Map<string, ts.SourceFile | undefined>();

host.getSourceFile = (fileName, language) => {
  if (fileName.startsWith(tmpdir())) return readSourceFile(fileName, language);
  if (!shared.has(fileName))
    shared.set(fileName, readSourceFile(fileName, language));
  return shared.get(fileName);
};

function check(files: Record<string, string>): Array<string> {
  const directory = mkdtempSync(path.join(tmpdir(), "native-types-"));
  for (const [name, text] of Object.entries(files))
    writeFileSync(path.join(directory, name), text);
  const program = ts.createProgram({
    rootNames: [
      ...Object.keys(files).map((name) => path.join(directory, name)),
      path.join(source, "globals.d.ts"),
    ],
    options,
    host,
  });
  return ts
    .getPreEmitDiagnostics(program)
    .filter(({ file }) => file?.fileName.startsWith(directory) === true)
    .map(({ file, start, messageText }) => {
      const line =
        file == null || start == null
          ? 0
          : file.getLineAndCharacterOfPosition(start).line + 1;
      return `${String(line)}: ${ts.flattenDiagnosticMessageText(messageText, " ")}`;
    });
}

function generate(): ReturnType<typeof nativeTypes> {
  const root = mkdtempSync(path.join(tmpdir(), "native-swift-"));
  mkdirSync(path.join(root, "App"));
  writeFileSync(path.join(root, "App", "Camera.swift"), swift);
  return nativeTypes([root], root);
}

describe("native module types from Swift", () => {
  it("writes TypeScript for functions, events, errors, and Codable types", () => {
    const { code, warnings } = generate();
    expect(code).toContain(
      "take: (filter: NativeTypes.Filter, level?: NativeTypes.Level | null) => Promise<NativeTypes.Photo>;",
    );
    expect(code).toContain(
      'close: (session: NativeHandle<"Session">, force: boolean | null, note: string) => Promise<void>;',
    );
    expect(code).toContain("frames: () => AsyncIterable<NativeTypes.Shape>;");
    expect(code).toContain(
      "lookup: (default_: string) => Promise<Record<string, string>>;",
    );
    expect(code).toContain(
      "type Photo = { width: number; title?: string | null; data: Uint8Array; taken_at: string; tags: Array<string>; meta: Record<string, number>; size: [number, number]; rating: number };",
    );
    expect(code).toContain('type Filter = "none" | "Sepia";');
    expect(code).toContain("type Level = 1 | 2;");
    expect(code).toContain(
      "type Shape = { circle: { radius: number } } | { square: { _0: number } } | { empty: Record<string, never> };",
    );
    expect(code).toContain(
      "type Page<Item> = { items: Array<Item>; next?: number | null };",
    );
    expect(code).toContain(
      "busy: { seconds: number };\n      failed: [string, number];",
    );
    expect(code).toContain("cleared: void;");
    expect(code).toContain(
      "pinview: NativeElement<NativeTypes.Pin, { move: NativeTypes.Pin; tap: void; titlechange: string }>;",
    );
    expect(code).toContain(
      "type Pin = { latitude: number; title?: string | null };",
    );
    expect(code).toContain(
      "blankview: NativeElement<Record<never, never>, Record<never, never>>;",
    );
    expect(code).not.toContain("plainview");
    expect(code).not.toContain("Session =");
    expect(warnings).toEqual([
      "App/Camera.swift:85: camera.loose has no closure signature, so TypeScript gets () => Promise<unknown>. Write the closure's types, like { (id: String) -> Photo in … }.",
    ]);
  });

  it("type checks code that matches the Swift signatures", () => {
    const { code } = generate();
    expect(check({ "native.d.ts": code, "usage.ts": usage })).toEqual([]);
  }, 60_000);

  it("fails the type check when a Swift signature changes", () => {
    const { code } = generate();
    const changed = code.replace(
      "take: (filter: NativeTypes.Filter,",
      "take: (filter: number,",
    );
    expect(check({ "native.d.ts": changed, "usage.ts": usage })).toEqual([
      "6: Argument of type 'string' is not assignable to parameter of type 'number'.",
      "10: Argument of type 'string' is not assignable to parameter of type 'number'.",
    ]);
  }, 60_000);

  it("fails the type check when a component's Swift attribute is renamed", () => {
    const { code } = generate();
    const renamed = code.replace(
      "latitude: number; title?",
      "lat: number; title?",
    );
    expect(check({ "native.d.ts": renamed, "usage.ts": usage })).toEqual([
      "27: Object literal may only specify known properties, and 'latitude' does not exist in type 'NativeElement<Pin, { move: Pin; tap: void; titlechange: string; }>'.",
      "31: Property 'latitude' does not exist on type 'Pin'.",
    ]);
  }, 60_000);

  it("types bind: for each attribute whose change event the component declares", () => {
    const { code } = generate();
    const mistyped = usage.replace('"bind:title": "Work"', '"bind:title": 4');
    expect(check({ "native.d.ts": code, "usage.ts": mistyped })).toEqual([
      "29: Type 'number' is not assignable to type 'string'.",
    ]);
    const unbindable = usage.replace('"bind:title"', '"bind:latitude"');
    expect(check({ "native.d.ts": code, "usage.ts": unbindable })).toEqual([
      `29: Object literal may only specify known properties, and '"bind:latitude"' does not exist in type 'NativeElement<Pin, { move: Pin; tap: void; titlechange: string; }>'.`,
    ]);
  }, 60_000);

  it("writes the declarations into the generated types folder", () => {
    const root = mkdtempSync(path.join(tmpdir(), "native-sync-"));
    mkdirSync(path.join(root, "ios", "build"), { recursive: true });
    writeFileSync(path.join(root, "ios", "Camera.swift"), swift);
    writeFileSync(
      path.join(root, "ios", "build", "Stale.swift"),
      'let stale = NativeModule("stale") {}',
    );
    const warnings = syncNativeTypes(root, [path.join(root, "ios")]);
    const file = readFileSync(
      path.join(root, ".swiftui-svelte", "types", "native.d.ts"),
      "utf8",
    );
    expect(file).toContain("camera: {");
    expect(file).not.toContain("stale");
    expect(warnings).toHaveLength(1);
    expect(
      JSON.parse(
        readFileSync(
          path.join(root, ".swiftui-svelte", "types", "native.json"),
          "utf8",
        ),
      ),
    ).toEqual({
      components: { blankview: [], pinview: ["move", "tap", "titlechange"] },
    });
  });
});
