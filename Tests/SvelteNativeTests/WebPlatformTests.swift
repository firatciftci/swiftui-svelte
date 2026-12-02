#if os(macOS)
    import Foundation
    import JavaScriptCore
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
                globalThis.gc = __wptCollectGarbage;
                {
                  const { href, origin, protocol, host, hostname, port, pathname, search, hash } = new URL(\(location));
                  globalThis.location = { href, origin, protocol, host, hostname, port, pathname, search, hash, toString: () => href };
                  const resolve = (input) =>
                    typeof input === "string" && !/^[a-z][a-z0-9+.-]*:/i.test(input) ? new URL(input, location.href).href : input;
                  const platformFetch = globalThis.fetch;
                  globalThis.fetch = function fetch(input, init) {
                    return platformFetch(resolve(input), init);
                  };
                  for (const name of ["Request", "EventSource", "WebSocket"]) {
                    const resolving = new Proxy(globalThis[name], {
                      construct: (target, [input, ...rest], newTarget) =>
                        Reflect.construct(target, [resolve(input), ...rest], newTarget === resolving ? target : newTarget),
                    });
                    globalThis[name] = resolving;
                  }
                }
                """
        }

        static func substitute(_ text: String, in path: String, port: UInt16) -> String {
            guard path.contains(".sub.") else { return text }
            return text.replacing(/\{\{(host|domains\[\w*\]|hosts\[alt\]\[\w*\]|ports\[(?:http|ws)\]\[\d\])\}\}/) { match in
                switch match.output.1 {
                case let name where name.hasPrefix("ports"): String(port)
                case let name where name.hasPrefix("hosts"): "127.0.0.1"
                default: "localhost"
                }
            }
        }

        private func run(_ file: String, variant: String, web: URL, origin: String) async throws -> Report? {
            let runtime = SvelteRuntime(source: .bundle(web))
            runtime.start()
            let port = UInt16(origin.split(separator: ":").last ?? "") ?? 0
            let source = Self.substitute(
                try String(contentsOf: Self.tree.appending(path: file), encoding: .utf8), in: file, port: port)
            var scripts = [(try prelude(file: file, variant: variant, origin: origin), "prelude.js")]
            for script in ["/resources/testharness.js"] + meta("script", in: source) {
                let url = url(of: script, from: file)
                let path = url.path(percentEncoded: false)
                scripts.append((Self.substitute(try String(contentsOf: url, encoding: .utf8), in: path, port: port), path))
            }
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
            scripts.append((source, Self.tree.appending(path: file).path(percentEncoded: false)))
            for (script, name) in scripts {
                _ = runtime.evaluate { context in
                    let collect: @convention(block) () -> Void = {
                        JSGarbageCollect(JSContext.current().jsGlobalContextRef)
                    }
                    context.globalObject.setValue(collect, forProperty: "__wptCollectGarbage")
                    context.evaluateScript(script, withSourceURL: URL(filePath: name))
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
                    let value = context.objectForKeyedSubscript("__wptReport")
                    return value?.isString == true ? value?.toString() : nil
                }.flatMap(\.self)
                if let report { return report }
            }
            return nil
        }

        private func expectations() throws -> (failures: [String: Set<String>], variants: Array<String>) {
            let expectations = try JSONDecoder().decode(
                Expectations.self, from: Data(contentsOf: Self.root.appending(path: "wpt.json")))
            var expected: [String: Set<String>] = [:]
            for failure in expectations.fail {
                #expect(!failure.reason.isEmpty && failure.issue > 0)
                for (key, names) in failure.tests { expected[key, default: []].formUnion(names) }
            }
            for skip in expectations.skip { #expect(!skip.reason.isEmpty && skip.issue > 0) }
            return (expected, expectations.skip.flatMap(\.files).filter { $0.contains("?") })
        }

        private func isSkipped(_ file: String, variant: String, by entries: Array<String>) -> Bool {
            entries.contains { entry in
                let parts = entry.split(separator: "?", maxSplits: 1, omittingEmptySubsequences: false)
                let prefix = String(parts[0])
                return "?\(parts[1])" == variant && (prefix.hasSuffix("/") ? file.hasPrefix(prefix) : file == prefix)
            }
        }

        private func failures(
            of file: String, web: URL, origin: String, skipping skipped: Array<String>
        ) async throws -> [String: [String: String]] {
            let source = try String(contentsOf: Self.tree.appending(path: file), encoding: .utf8)
            let variants = meta("variant", in: source)
            var failures: [String: [String: String]] = [:]
            for variant in variants.isEmpty ? [""] : variants where !isSkipped(file, variant: variant, by: skipped) {
                let key = file + variant
                guard let report = try await run(file, variant: variant, web: web, origin: origin) else {
                    failures[key] = ["(no report)": "The harness didn't report, even after a timeout."]
                    continue
                }
                let port = ":" + (origin.split(separator: ":").last ?? "")
                if report.status != 0 { failures[key, default: [:]]["(harness)"] = report.message ?? "The file timed out." }
                for test in report.tests where test.status != 0 {
                    failures[key, default: [:]][test.name.replacing(port, with: ":{port}")] = test.message ?? ""
                }
            }
            return failures
        }

        @Test func passesTheWebPlatformTestsOutsideTheAllowList() async throws {
            let (expected, skipped) = try expectations()
            let web = try #require(Bundle.module.url(forResource: "web", withExtension: "js", subdirectory: "Fixtures"))
            let paths = try paths()
            let files = paths.filter { $0.hasSuffix(".any.js") }
            let server = try TestServer()
            let port = try await server.start()
            let origin = "http://localhost:\(port)"
            for path in paths where !path.hasSuffix(".any.js") {
                if let text = try? String(contentsOf: Self.tree.appending(path: path), encoding: .utf8) {
                    server.serve(Self.substitute(text, in: path, port: port), at: "/\(path)")
                }
            }
            let filter = ProcessInfo.processInfo.environment["WPT_FILTER"] ?? ""
            let isSelected = { (file: Substring) in filter.isEmpty || file.contains(filter) }
            var failures: [String: [String: String]] = [:]
            for file in files where isSelected(file[...]) {
                failures.merge(try await self.failures(of: file, web: web, origin: origin, skipping: skipped)) { $1 }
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
