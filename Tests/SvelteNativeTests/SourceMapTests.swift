import Foundation
import Testing

@testable import SvelteNative

struct SourceMapTests {
    private func fixture(_ name: String) throws -> URL {
        try #require(Bundle.module.url(forResource: name, withExtension: nil, subdirectory: "Fixtures"))
    }

    private func map() throws -> SourceMap {
        try SourceMap(json: Data(contentsOf: fixture("sourcemap.js.map")))
    }

    @Test(arguments: [
        (6, 20, MappedLocation(file: "../src/app.ts", line: 4, column: 5)),
        (6, 26, MappedLocation(file: "../src/app.ts", line: 4, column: 11)),
        (6, 29, MappedLocation(file: "../src/app.ts", line: 4, column: 11)),
        (6, 30, MappedLocation(file: "../src/app.ts", line: 4, column: 15)),
        (4, 2, MappedLocation(file: "../src/app.ts", line: 1, column: 1)),
        (9, 2, MappedLocation(file: "../src/app.ts", line: 9, column: 1)),
    ])
    func mapsGeneratedPositions(line: Int, column: Int, expected: MappedLocation) throws {
        #expect(try map().location(line: line, column: column) == expected)
    }

    @Test(arguments: [(1, 1), (6, 1), (0, 5), (99, 1)])
    func returnsNothingOutsideTheMappings(line: Int, column: Int) throws {
        #expect(try map().location(line: line, column: column) == nil)
    }

    @Test func appliesTheSourceRoot() throws {
        let map = try SourceMap(json: Data(#"{"version":3,"sourceRoot":"root","sources":["a.ts"],"mappings":"AAAA"}"#.utf8))
        #expect(map.location(line: 1, column: 1) == MappedLocation(file: "root/a.ts", line: 1, column: 1))
    }

    @Test func rejectsInvalidMappings() {
        #expect(throws: (any Error).self) { try SourceMap(json: Data(#"{"version":3,"sources":[],"mappings":"!"}"#.utf8)) }
        #expect(throws: (any Error).self) { try SourceMap(json: Data("{}".utf8)) }
        let overlong = String(repeating: "/", count: 13) + "D"
        #expect(throws: (any Error).self) {
            try SourceMap(json: Data(#"{"version":3,"sources":["a.ts"],"mappings":"\#(overlong)"}"#.utf8))
        }
        let largest = try? SourceMap(json: Data(#"{"version":3,"sources":["a.ts"],"mappings":"A,+/////D"}"#.utf8))
        #expect(largest != nil)
    }

    @Test func mapsStackFramesFromTheBundle() throws {
        let maps = ScriptError.maps(bundle: URL(filePath: "/app/app.js"), map: try map())
        #expect(
            ScriptError.frame("greet@file:///app/app.js:6:26", maps: maps)
                == .init(function: "greet", location: "src/app.ts:4:11"))
        #expect(
            ScriptError.frame("@file:///other/lib.js:3:4", maps: maps)
                == .init(function: "", location: "lib.js:3:4"))
        #expect(ScriptError.frame("[native code]", maps: maps) == nil)
        #expect(
            ScriptError.frame("forEach@[native code]", maps: maps) == .init(function: "forEach", location: "[native code]"))
        #expect(
            ScriptError.frame("fetchQuery@file:///app/node_modules/@tanstack/query-core/build/index.js:12:3", maps: maps)
                == .init(function: "fetchQuery", location: "index.js:12:3"))
        #expect(
            ScriptError.frame("@http://user@localhost:5173/@fs/app/lib.js:3:4", maps: maps)
                == .init(function: "", location: "lib.js:3:4"))
        #expect(
            ScriptError.frame("global code@/app/node_modules/@scope/pkg/x.js:1:2", maps: maps)
                == .init(function: "global code", location: "x.js:1:2"))
    }

    @Test func symbolicatesBundleFramesInLoggedText() throws {
        let source = URL(filePath: "/app/app.js")
        let text = "Error: empty name\ngreet@file:///app/app.js:6:26\n@file:///other/lib.js:3:4\nmail user@example.com: hi"
        #expect(
            ScriptError.symbolicate(text, maps: ScriptError.maps(bundle: source, map: try map()))
                == "Error: empty name\ngreet@src/app.ts:4:11\n@file:///other/lib.js:3:4\nmail user@example.com: hi")
        #expect(ScriptError.symbolicate(text, maps: ScriptError.maps(bundle: source, map: nil)) == text)
    }

    @Test func mapsAnExceptionThrownByTheBundle() throws {
        let directory = FileManager.default.temporaryDirectory.appending(path: UUID().uuidString)
        try FileManager.default.createDirectory(at: directory, withIntermediateDirectories: true)
        let source = directory.appending(path: "app.js")
        try FileManager.default.copyItem(at: fixture("sourcemap.js"), to: source)
        try FileManager.default.copyItem(at: fixture("sourcemap.js.map"), to: directory.appending(path: "app.js.map"))
        let runtime = SvelteRuntime(source: .bundle(source))
        runtime.start()
        runtime.settle()
        let error = try #require(runtime.error)
        #expect(error.message == "Error: empty name")
        #expect(error.frames.first?.function == "greet")
        #expect(error.frames.first?.location.hasPrefix("src/app.ts:4:") == true)
    }

    @Test(.enabled(if: JavaScriptEngine.default == .hermes)) func mapsAnExceptionThrownByBytecode() throws {
        let directory = FileManager.default.temporaryDirectory.appending(path: UUID().uuidString)
        try FileManager.default.createDirectory(at: directory, withIntermediateDirectories: true)
        for (fixtureName, name) in [
            ("sourcemap.js.map", "app.js.map"), ("sourcemap.hbc", "app.hbc"), ("sourcemap.hbc.map", "app.hbc.map"),
        ] {
            try FileManager.default.copyItem(at: fixture(fixtureName), to: directory.appending(path: name))
        }
        let runtime = SvelteRuntime(source: .bundle(directory.appending(path: "app.js")), engine: .hermes)
        runtime.start()
        runtime.settle()
        let error = try #require(runtime.error)
        #expect(error.message == "Error: empty name")
        #expect(error.frames.first?.location.hasPrefix("src/app.ts:4:") == true)
    }

    @Test func mapsAnExceptionThrownByAModuleFromTheDevServer() async throws {
        let runtime = try runtime(
            #"""
            const code = 'function fail() {\n  throw new Error("Broken module");\n}\nfail();\n//# sourceURL=/app/src/Page.svelte\n//# sourceMappingSource=vite-generated\n//# sourceMappingURL=data:application/json;base64,eyJ2ZXJzaW9uIjozLCJzb3VyY2VzIjpbIlBhZ2Uuc3ZlbHRlIl0sIm1hcHBpbmdzIjoiOzs7O0FBTUUifQ==\n';
            const run = __nativeEvaluate(`(async function anonymous(a\n) {\n"use strict";\n${code}\n})`, "file:///app/src/Page.svelte");
            run().catch((error) => setTimeout(() => { throw error; }, 0));
            """#)
        try await eventually {
            runtime.settle()
            return runtime.error != nil
        }
        let error = try #require(runtime.error)
        #expect(error.message == "Error: Broken module")
        #expect(error.frames.first == .init(function: "fail", location: "Page.svelte:7:3"))
    }

    @Test(.enabled(if: JavaScriptEngine.default == .hermes)) func mapsAnExceptionThrownByModuleBytecodeFromTheDevServer() async throws {
        let code = try String(contentsOf: fixture("module.js"), encoding: .utf8)
        let bytecode = try Data(contentsOf: fixture("module.hbc")).base64EncodedString()
        let map = try String(contentsOf: fixture("module.hbc.map"), encoding: .utf8)
        let runtime = try runtime(
            #"""
            globalThis.runModule = (code, bytecode, map) => {
              const run = __nativeEvaluate(code.replace("Broken module", "Source ran"), "file:///app/src/Page.svelte", bytecode, map);
              run().catch((error) => setTimeout(() => { throw error; }, 0));
            };
            """#)
        runtime.evaluate { context in
            _ = context.global.invoke("runModule", [context.string(code), context.string(bytecode), context.string(map)])
        }
        try await eventually {
            runtime.settle()
            return runtime.error != nil
        }
        let error = try #require(runtime.error)
        #expect(error.message == "Error: Broken module")
        #expect(error.frames.first == .init(function: "fail", location: "Page.svelte:7:3"))
    }

    @Test func refusesModuleBytecodeThatIsNotHermesBytecode() throws {
        let runtime = try runtime(
            #"""
            const attempt = (bytecode, map) => {
              try {
                return String(__nativeEvaluate("6 * 7", "file:///app/src/Hostile.svelte", bytecode, map));
              } catch (error) {
                return `${error.name}: ${error.message}`;
              }
            };
            globalThis.results = JSON.stringify([
              attempt(undefined, undefined),
              attempt(42, {}),
              attempt(null, "{"),
              attempt("not base64!", "{"),
              attempt("NiAqIDc=", "[]"),
              attempt("", "{}"),
            ]);
            """#)
        let results = runtime.evaluate { $0.evaluateScript("results")?.toString() }.flatMap(\.self)
        let refused = "TypeError: __nativeEvaluate got module bytecode for file:///app/src/Hostile.svelte that isn't Hermes bytecode."
        let expected =
            JavaScriptEngine.default == .hermes
            ? ["42", "42", "42", refused, refused, refused] : ["42", "42", "42", "42", "42", "42"]
        #expect(results.flatMap { try? JSONDecoder().decode(Array<String>.self, from: Data($0.utf8)) } == expected)
        #expect(runtime.error == nil)
    }

    @Test(.enabled(if: JavaScriptEngine.default == .hermes)) func reportsTruncatedModuleBytecodeWithoutCrashing() throws {
        let bytecode = try Data(contentsOf: fixture("module.hbc"))
        let truncated = [bytecode.prefix(8), bytecode.prefix(bytecode.count / 2), bytecode.dropLast()]
        let runtime = try runtime("globalThis.ran = [];")
        for (index, data) in truncated.enumerated() {
            runtime.evaluate { context in
                _ = context.global.property("__nativeEvaluate").call([
                    context.string("ran.push(\(index))"), context.string("file:///app/src/Truncated\(index).svelte"),
                    context.string(data.base64EncodedString()),
                ])
            }
            runtime.settle()
        }
        #expect(runtime.error != nil)
        #expect(runtime.evaluate { $0.evaluateScript("ran.length")?.toInt32() } == 0)
    }
}
