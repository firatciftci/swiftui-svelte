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

enum Module {
    static var module: NativeModule {
        NativeModule("camera") {
            Event("taken", of: Photo.self)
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

const usage = `import { isNativeError, nativeModule } from "swiftui-svelte/native";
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
try {
  await camera.lookup("key");
} catch (error) {
  if (isNativeError(error, "camera", "busy")) void error.details.seconds;
}
void [width, title, bytes, page];
`;

function check(files: Record<string, string>): Array<string> {
  const directory = mkdtempSync(path.join(tmpdir(), "native-types-"));
  for (const [name, text] of Object.entries(files))
    writeFileSync(path.join(directory, name), text);
  const source = path.resolve(import.meta.dirname, "../src");
  const program = ts.createProgram({
    rootNames: [
      ...Object.keys(files).map((name) => path.join(directory, name)),
      path.join(source, "globals.d.ts"),
    ],
    options: {
      strict: true,
      noEmit: true,
      skipLibCheck: true,
      target: ts.ScriptTarget.ES2023,
      module: ts.ModuleKind.ESNext,
      moduleResolution: ts.ModuleResolutionKind.Bundler,
      allowImportingTsExtensions: true,
      lib: ["lib.es2024.d.ts", "lib.dom.d.ts", "lib.esnext.disposable.d.ts"],
      types: [],
      paths: { "swiftui-svelte/native": [path.join(source, "native.ts")] },
    },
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
    expect(code).not.toContain("Session =");
    expect(warnings).toEqual([
      "App/Camera.swift:65: camera.loose has no closure signature, so TypeScript gets () => Promise<unknown>. Write the closure's types, like { (id: String) -> Photo in … }.",
    ]);
  });

  it("type checks code that matches the Swift signatures", () => {
    const { code } = generate();
    expect(check({ "native.d.ts": code, "usage.ts": usage })).toEqual([]);
  });

  it("fails the type check when a Swift signature changes", () => {
    const { code } = generate();
    const changed = code.replace(
      "take: (filter: NativeTypes.Filter,",
      "take: (filter: number,",
    );
    expect(check({ "native.d.ts": changed, "usage.ts": usage })).toEqual([
      "5: Argument of type 'string' is not assignable to parameter of type 'number'.",
      "9: Argument of type 'string' is not assignable to parameter of type 'number'.",
    ]);
  });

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
  });
});
