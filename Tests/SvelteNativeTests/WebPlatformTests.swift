#if os(macOS)
    import Foundation
    import Testing

    @testable import SvelteNative

    struct WebPlatformTests {
        private struct Expectations: Decodable {
            struct Skip: Decodable {
                let reason: String
                let issue: Int
                let files: Array<String>
            }
            struct Failure: Decodable {
                let reason: String
                let issue: Int
                let engine: String?
                let tests: [String: Array<String>]
            }
            let skip: Array<Skip>
            let fail: Array<Failure>
        }

        private struct Report: Decodable {
            struct Subtest: Decodable {
                let name: String
                let status: Int
                let message: String?
            }
            let status: Int
            let message: String?
            let tests: Array<Subtest>
        }

        private static let root = URL(filePath: #filePath).deletingLastPathComponent().deletingLastPathComponent()
            .deletingLastPathComponent().appending(path: "test/web")
        private static let tree = root.appending(path: "wpt")

        private func paths() throws -> Array<String> {
            try FileManager.default.subpathsOfDirectory(atPath: Self.tree.path(percentEncoded: false)).sorted()
        }

        private func meta(_ key: String, in source: String) -> Array<String> {
            source.split(separator: "\n").compactMap { line in
                line.hasPrefix("// META: \(key)=")
                    ? String(line.dropFirst("// META: \(key)=".count)).trimmingCharacters(in: .whitespaces) : nil
            }
        }

        private func url(of reference: String, from file: String) -> URL {
            reference.hasPrefix("/")
                ? Self.tree.appending(path: String(reference.dropFirst()))
                : Self.tree.appending(path: file).deletingLastPathComponent().appending(path: reference).standardized
        }

        private func prelude(file: String, variant: String, origin: String) throws -> String {
            let location = String(bytes: try JSONEncoder().encode("\(origin)/\(file)\(variant)"), encoding: .utf8) ?? ""
            return """
                globalThis.GLOBAL = { isWindow: () => false, isWorker: () => false, isShadowRealm: () => false };
                const { href, origin, protocol, host, hostname, port, pathname, search, hash } = new URL(\(location));
                globalThis.location = { href, origin, protocol, host, hostname, port, pathname, search, hash };
                globalThis.gc = __wptCollectGarbage;
                const platformFetch = globalThis.fetch;
                globalThis.fetch = function fetch(input, init) {
                  const isRelative = typeof input === "string" && !/^[a-z][a-z0-9+.-]*:/i.test(input);
                  return platformFetch(isRelative ? new URL(input, location.href).href : input, init);
                };
                """
        }

        private func run(_ file: String, variant: String, web: URL, origin: String) async throws -> Report? {
            let runtime = SvelteRuntime(source: .bundle(web))
            runtime.start()
            let source = try String(contentsOf: Self.tree.appending(path: file), encoding: .utf8)
            let harness = url(of: "/resources/testharness.js", from: file)
            var scripts = [
                (try prelude(file: file, variant: variant, origin: origin), "prelude.js"),
                (try String(contentsOf: harness, encoding: .utf8), harness.path(percentEncoded: false)),
            ]
            scripts.append(
                (
                    """
                    globalThis.__wptReport = null;
                    add_completion_callback((tests, status) => {
                      globalThis.__wptReport = JSON.stringify({
                        status: status.status,
                        message: status.message,
                        tests: tests.map((test) => ({ name: test.name, status: test.status, message: test.message })),
                      });
                    });
                    """, "report.js"
                ))
            let resources = try meta("script", in: source).map { try String(contentsOf: url(of: $0, from: file), encoding: .utf8) }
            let firstStatement = source.split(separator: "\n").first { !$0.hasPrefix("//") && !$0.allSatisfy(\.isWhitespace) } ?? ""
            let directive = firstStatement.hasPrefix("'use strict'") || firstStatement.hasPrefix("\"use strict\"") ? ["'use strict'"] : []
            scripts.append(
                ((directive + resources + [source]).joined(separator: "\n;\n"), Self.tree.appending(path: file).path(percentEncoded: false))
            )
            for (script, name) in scripts {
                _ = runtime.evaluate { context in
                    context.setGlobal(
                        "__wptCollectGarbage",
                        context.function { context, _ in
                            context.collectGarbage()
                            return context.undefined()
                        })
                    _ = context.evaluate(.source(script), url: URL(filePath: name))
                    return true
                }
            }
            var report = try await report(of: runtime, within: .seconds(20))
            if report == nil {
                _ = runtime.evaluate { $0.evaluateScript("timeout()") != nil }
                report = try await self.report(of: runtime, within: .seconds(2))
            }
            return try report.map { try JSONDecoder().decode(Report.self, from: Data($0.utf8)) }
        }

        private func report(of runtime: SvelteRuntime, within limit: Duration) async throws -> String? {
            let deadline = ContinuousClock.now + limit
            while ContinuousClock.now < deadline {
                pumpRunLoop()
                try await Task.sleep(for: .milliseconds(2))
                let report = runtime.evaluate { context in
                    let value = context.global.property("__wptReport")
                    return value.isString ? value.toString() : nil
                }.flatMap(\.self)
                if let report { return report }
            }
            return nil
        }

        private func expectedFailures() throws -> [String: Set<String>] {
            let expectations = try JSONDecoder().decode(
                Expectations.self, from: Data(contentsOf: Self.root.appending(path: "wpt.json")))
            var expected: [String: Set<String>] = [:]
            let engine = JavaScriptEngine.default == .hermes ? "hermes" : "javaScriptCore"
            for failure in expectations.fail where failure.engine.map({ $0 == engine }) ?? true {
                #expect(!failure.reason.isEmpty && failure.issue > 0)
                for (key, names) in failure.tests { expected[key, default: []].formUnion(names) }
            }
            for skip in expectations.skip { #expect(!skip.reason.isEmpty && skip.issue > 0) }
            return expected
        }

        private func failures(of file: String, web: URL, origin: String) async throws -> [String: [String: String]] {
            let source = try String(contentsOf: Self.tree.appending(path: file), encoding: .utf8)
            let variants = meta("variant", in: source)
            var failures: [String: [String: String]] = [:]
            for variant in variants.isEmpty ? [""] : variants {
                let key = file + variant
                guard let report = try await run(file, variant: variant, web: web, origin: origin) else {
                    failures[key] = ["(no report)": "The harness didn't report, even after a timeout."]
                    continue
                }
                if report.status != 0 { failures[key, default: [:]]["(harness)"] = report.message ?? "The file timed out." }
                for test in report.tests where test.status != 0 { failures[key, default: [:]][test.name] = test.message ?? "" }
            }
            return failures
        }

        @Test func passesTheWebPlatformTestsOutsideTheAllowList() async throws {
            let expected = try expectedFailures()
            let web = try #require(Bundle.module.url(forResource: "web", withExtension: "js", subdirectory: "Fixtures"))
            let paths = try paths()
            let files = paths.filter { $0.hasSuffix(".any.js") }
            let server = try TestServer()
            let origin = "http://127.0.0.1:\(try await server.start())"
            for path in paths where !path.hasSuffix(".js") {
                if let text = try? String(contentsOf: Self.tree.appending(path: path), encoding: .utf8) {
                    server.serve(text, at: "/\(path)")
                }
            }
            let filter = ProcessInfo.processInfo.environment["WPT_FILTER"] ?? ""
            let isSelected = { (file: Substring) in filter.isEmpty || file.contains(filter) }
            var failures: [String: [String: String]] = [:]
            for file in files where isSelected(file[...]) {
                failures.merge(try await self.failures(of: file, web: web, origin: origin)) { $1 }
            }
            if let path = ProcessInfo.processInfo.environment["WPT_RESULTS"] {
                let encoder = JSONEncoder()
                encoder.outputFormatting = [.prettyPrinted, .sortedKeys]
                try encoder.encode(failures).write(to: URL(filePath: path))
            }
            for (key, tests) in failures.sorted(by: { $0.key < $1.key }) {
                for (name, message) in tests.sorted(by: { $0.key < $1.key }) where expected[key]?.contains(name) != true {
                    Issue.record("\(key) failed \"\(name)\": \(message)")
                }
            }
            for (key, names) in expected.sorted(by: { $0.key < $1.key }) {
                let file = key.split(separator: "?", maxSplits: 1)[0]
                if !files.contains(String(file)) { Issue.record("\(key) is in the allow-list but isn't vendored.") }
                for name in names.sorted() where isSelected(file) && failures[key]?[name] == nil {
                    Issue.record("\(key) passes \"\(name)\" now; remove it from the allow-list.")
                }
            }
        }
    }
#endif
