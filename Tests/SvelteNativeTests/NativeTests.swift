import Foundation
import Security
import Synchronization
import Testing

@testable import SvelteNative

struct NativeTests {
    private struct Point: Codable, Equatable {
        let x: Double
        let y: Double
    }

    private let mount = """
        __nativeCommit(JSON.stringify([0, 1, 4, 0, 7, "span", 1, 1, 0, 2, 0, 0, 0]));
        let names = 1;
        const attr = (id, name, value) => __nativeCommit(JSON.stringify([7, name, 4, id, names++, value]));
        const bytes = (buffers) => (buffers ?? []).map((buffer) => Array.from(buffer));
        globalThis.__svelteNativeReply = (id, error, json, buffers) =>
            attr(2, `reply${id}`, buffers?.length > 0 ? { error, json, bytes: bytes(buffers) } : { error, json });
        globalThis.__svelteNativeEvent = (module, event, json, buffers) =>
            attr(2, `${module}.${event}`, buffers?.length > 0 ? { json, bytes: bytes(buffers) } : json);
        const chunks = {};
        globalThis.__svelteNativeChunk = (id, json) => {
            chunks[id] = [...(chunks[id] ?? []), json];
            attr(2, `chunks${id}`, chunks[id]);
        };
        globalThis.pull = (id) => __nativePull(id);
        globalThis.cancel = (id) => __nativeCancel(id);
        globalThis.release = (id) => __nativeRelease(id);
        globalThis.callNative = (id, module, method, json) => __nativeCall(id, module, method, json, []);
        globalThis.callNativeWithBytes = (id, module, method, json, bytes) =>
            __nativeCall(id, module, method, json, [new Uint8Array(bytes)]);

        """

    private func reply(_ runtime: SvelteRuntime, _ id: Int) async throws -> [String: JSONValue]? {
        try await attribute(runtime, "reply\(id)").flatMap {
            guard case let .object(reply) = $0 else { return nil }
            return reply
        }
    }

    private func attribute(_ runtime: SvelteRuntime, _ name: String) async throws -> JSONValue? {
        for _ in 0..<200 where runtime.store.node(2)?.attributes[name] == nil {
            runtime.settle()
            try await Task.sleep(for: .milliseconds(5))
        }
        return runtime.store.node(2)?.attributes[name]
    }

    private func settles(_ runtime: SvelteRuntime, _ condition: ([String: JSONValue]) -> Bool) async throws {
        try await eventually {
            runtime.settle()
            return condition(runtime.store.node(2)?.attributes ?? [:])
        }
    }

    private func error(_ runtime: SvelteRuntime, _ id: Int) async throws -> [String: JSONValue]? {
        guard let text = try await reply(runtime, id)?["error"]?.string, case let .object(error) = try JSONValue(parsing: text)
        else { return nil }
        return error
    }

    private var geometry: NativeModule {
        NativeModule("geometry") {
            Function("add") { (a: Double, b: Double) -> Double in a + b }
            Function("mirror") { (point: Point) -> Point in Point(x: -point.x, y: point.y) }
            Function("origin") { () -> Point in Point(x: 0, y: 0) }
            Function("greet") { (name: String?) -> String in "Hello, \(name ?? "you")" }
            Function("fail") { () async throws in
                try await Task.sleep(for: .milliseconds(5))
                throw NativeModuleError(code: "nope", message: "It failed")
            }
        }
    }

    @Test func callsModuleFunctionsWithTypedArgumentsAndResults() async throws {
        let runtime = try runtime(
            mount + """
                __nativeCall(1, "geometry", "add", "[2, 3.5]");
                __nativeCall(2, "geometry", "mirror", '[{"x": 4, "y": 1}]');
                __nativeCall(3, "geometry", "origin", "[]");
                __nativeCall(4, "geometry", "greet", "[]");
                """,
            modules: [geometry])
        #expect(try await reply(runtime, 1) == ["error": .null, "json": .string("5.5")])
        let mirrored = try await reply(runtime, 2)?["json"]?.string.flatMap { Data($0.utf8) }
        #expect(try mirrored.map { try JSONDecoder().decode(Point.self, from: $0) } == Point(x: -4, y: 1))
        #expect(try await reply(runtime, 3)?["error"] == .null)
        #expect(try await reply(runtime, 4)?["json"] == .string("\"Hello, you\""))
    }

    @Test func passesDatesAsISOStringsBothWays() async throws {
        let calendar = NativeModule("calendar") {
            Function("later") { (date: Date) -> Date in date.addingTimeInterval(60) }
        }
        let runtime = try runtime(
            mount + """
                __nativeCall(1, "calendar", "later", JSON.stringify([new Date(0)]));
                __nativeCall(2, "calendar", "later", "[1000]");
                """,
            modules: [calendar])
        #expect(try await reply(runtime, 1)?["json"] == .string(#""1970-01-01T00:01:00.000Z""#))
        #expect(try await reply(runtime, 2)?["json"] == .string(#""1970-01-01T00:01:01.000Z""#))
        runtime.emit("changed", from: "calendar", ["at": Date(timeIntervalSince1970: 0)])
        runtime.settle()
        #expect(runtime.store.node(2)?.attributes["calendar.changed"] == .string(#"{"at":"1970-01-01T00:00:00.000Z"}"#))
    }

    @Test func repliesWithErrorsForThrowsBadArgumentsAndUnknownFunctions() async throws {
        let runtime = try runtime(
            mount + """
                __nativeCall(1, "geometry", "fail", "[]");
                __nativeCall(2, "geometry", "add", '["two", 3]');
                __nativeCall(3, "geometry", "subtract", "[]");
                __nativeCall(4, "nowhere", "add", "[]");
                """,
            modules: [geometry])
        func code(_ id: Int) async throws -> String? {
            try await error(runtime, id)?["code"]?.string
        }
        #expect(try await code(1) == "nope")
        #expect(try await code(2) == "invalidArguments")
        #expect(try await code(3) == "unknownFunction")
        #expect(try await code(4) == "unknownModule")
    }

    @Test func queuesRepliesInsteadOfWaitingForTheJavaScriptThread() async throws {
        let runtime = try runtime(mount, modules: [])
        runtime.callModule(NativeRequest(id: 7, module: "missing", method: "run", json: "[]", buffers: []))
        #expect(runtime.queuedCalls.map(\.function) == ["__svelteNativeReply"])
        #expect(runtime.store.node(2)?.attributes["reply7"] == nil)
        #expect(try await error(runtime, 7)?["code"] == .string("unknownModule"))
    }

    @Test func emitsModuleEventsToJavaScript() throws {
        let runtime = try runtime(mount, modules: [])
        runtime.emit("moved", from: "geometry", Point(x: 1, y: 2))
        runtime.emit("reset", from: "geometry")
        runtime.settle()
        #expect(runtime.store.node(2)?.attributes["geometry.moved"] == .string(#"{"x":1,"y":2}"#))
        #expect(runtime.store.node(2)?.attributes["geometry.reset"] == nil)
    }

    #if os(macOS)
        @Test func refusesKeychainValuesThatArentUTF8Text() async throws {
            let key = "test-\(UUID().uuidString)"
            defer { Task { try? await Keychain.delete(key) } }
            var item = Keychain.query(key)
            item[kSecValueData as String] = Data([0xff, 0xfe, 0x00])
            #expect(SecItemAdd(item as CFDictionary, nil) == errSecSuccess)
            await #expect(throws: NativeModuleError(code: "keychain", message: "The value stored for \(key) isn't UTF-8 text.")) {
                try await Keychain.read(key)
            }
            try await Keychain.write("token", for: key)
            #expect(try await Keychain.read(key) == "token")
            try await Keychain.delete(key)
            #expect(try await Keychain.read(key) == nil)
        }
    #endif

    @Test func keepsFilesInsideTheAppContainer() throws {
        #expect(throws: NativeModuleError.self) { try AppFiles.url(for: "../secrets") }
        #expect(throws: NativeModuleError.self) { try AppFiles.url(for: "/etc/hosts") }
        #expect(throws: NativeModuleError.self) { try AppFiles.url(for: "notes/./a.txt") }
        #expect(try AppFiles.url(for: "notes/today.txt") == AppFiles.root(nil).appending(path: "notes").appending(path: "today.txt"))
    }

    @Test func roundTripsFilesInADirectoryWhosePathHasSpaces() async throws {
        let runtime = try runtime(mount, modules: [])
        let folder = "tests \(UUID().uuidString)"
        var next = 0
        func run(_ name: String, _ arguments: String) async throws -> JSONValue? {
            next += 1
            runtime.call("callNative", [JSONValue(next), "files", .string(name), .string(arguments)])
            return try await reply(runtime, next)?["json"]
        }
        #expect(AppFiles.root(nil).path(percentEncoded: false).contains(" "))
        #expect(try await run("exists", #"["\#(folder)/a b.txt"]"#) == "false")
        _ = try await run("writeText", #"["\#(folder)/a b.txt", "Hello"]"#)
        #expect(try await run("exists", #"["\#(folder)/a b.txt"]"#) == "true")
        #expect(try await run("readText", #"["\#(folder)/a b.txt"]"#) == #""Hello""#)
        #expect(try await run("list", #"["\#(folder)"]"#) == #"["a b.txt"]"#)
        _ = try await run("delete", #"["\#(folder)/a b.txt"]"#)
        #expect(try await run("readText", #"["\#(folder)/a b.txt"]"#) == "null")
        try FileManager.default.removeItem(at: try AppFiles.url(for: folder))
    }

    @Test func roundTripsEveryByteValueThroughFiles() async throws {
        let runtime = try runtime(mount, modules: [])
        let folder = "tests \(UUID().uuidString)"
        defer { try? FileManager.default.removeItem(at: AppFiles.url(for: folder)) }
        let bytes = (0...255).map { JSONValue(Double($0)) } + [0, 255, 0].map { JSONValue(Double($0)) }
        let path = "\(folder)/bytes.bin"
        runtime.call(
            "callNativeWithBytes", [1, "files", "write", .string(#"["\#(path)", {"$bytes": 0}]"#), .array(bytes)])
        #expect(try await reply(runtime, 1)?["error"] == .null)
        runtime.call("callNative", [2, "files", "read", .string(#"["\#(path)"]"#)])
        let read = try await reply(runtime, 2)
        #expect(read?["bytes"] == .array([.array(bytes)]))
        #expect(try Data(contentsOf: AppFiles.url(for: path)) == Data((0...255).map(UInt8.init) + [0, 255, 0]))
    }

    @Test func registersTheBuiltInModules() {
        let runtime = SvelteRuntime(source: .bundle(URL(filePath: "/dev/null")))
        for name in ["haptics", "clipboard", "share", "links", "secureStorage", "files"] {
            #expect(runtime.modules[name] != nil, "\(name)")
        }
        #expect(runtime.modules["files"]?.functions["writeText"] != nil)
    }

    private enum WeatherError: NativeError {
        case notFound(city: String)
        case offline
        case slow(Double, String)
    }

    @Test func turnsTypedErrorsIntoCodesAndDetails() async throws {
        let weather = NativeModule("weather") {
            Function("forecast") { (city: String) throws(WeatherError) -> Double in
                switch city {
                case "offline": throw .offline
                case "slow": throw .slow(1.5, "minutes")
                default: throw .notFound(city: city)
                }
            }
        }
        let runtime = try runtime(
            mount + """
                callNative(1, "weather", "forecast", '["Atlantis"]');
                callNative(2, "weather", "forecast", '["offline"]');
                callNative(3, "weather", "forecast", '["slow"]');
                """,
            modules: [weather])
        #expect(
            try await error(runtime, 1) == [
                "code": "notFound", "message": "The native call failed with notFound.", "details": ["city": "Atlantis"],
            ])
        #expect(try await error(runtime, 2) == ["code": "offline", "message": "The native call failed with offline."])
        #expect(try await error(runtime, 3)?["details"] == [1.5, "minutes"])
    }

    @Test func cancelsACallWhenJavaScriptAbortsIt() async throws {
        let started = Flag()
        let canceled = Flag()
        let slow = NativeModule("slow") {
            Function("wait") { () async throws -> Bool in
                started.set()
                do {
                    try await Task.sleep(for: .seconds(30))
                } catch {
                    canceled.set()
                    throw error
                }
                return true
            }
        }
        let runtime = try runtime(mount + #"callNative(1, "slow", "wait", "[]");"#, modules: [slow])
        try await eventually { started.isSet }
        runtime.call("cancel", [JSONValue(1)])
        try await eventually { canceled.isSet }
        runtime.settle()
        #expect(runtime.store.node(2)?.attributes["reply1"] == nil)
        #expect(runtime.calls.isEmpty)
    }

    @Test func cancelsRunningCallsWhenTheBundleReloads() async throws {
        let canceled = Flag()
        let slow = NativeModule("slow") {
            Function("wait") { () async in
                do { try await Task.sleep(for: .seconds(30)) } catch { canceled.set() }
            }
        }
        let runtime = try runtime(mount + #"callNative(1, "slow", "wait", "[]");"#, modules: [slow])
        try await eventually { !runtime.calls.isEmpty }
        runtime.reload()
        try await eventually { canceled.isSet }
    }

    @Test func streamsOneElementForEachPull() async throws {
        let finished = Flag()
        let ticks = NativeModule("ticks") {
            Function("count") { (limit: Int) -> AsyncStream<Int> in
                AsyncStream { continuation in
                    for value in 1...limit { continuation.yield(value) }
                    continuation.finish()
                }
            }
            Function("forever") { () -> AsyncStream<Int> in
                AsyncStream { continuation in
                    let task = Task {
                        var value = 0
                        while !Task.isCancelled {
                            value += 1
                            continuation.yield(value)
                            await Task.yield()
                        }
                        finished.set()
                    }
                    continuation.onTermination = { _ in task.cancel() }
                }
            }
        }
        let runtime = try runtime(
            mount + #"callNative(1, "ticks", "count", "[3]"); pull(1); pull(1); callNative(2, "ticks", "forever", "[]"); pull(2);"#,
            modules: [ticks])
        try await settles(runtime) { $0["chunks1"] == ["1", "2"] }
        #expect(runtime.store.node(2)?.attributes["reply1"] == nil)
        runtime.call("pull", [JSONValue(1)])
        runtime.call("pull", [JSONValue(1)])
        #expect(try await reply(runtime, 1) == ["error": .null, "json": .null])
        #expect(runtime.store.node(2)?.attributes["chunks1"] == ["1", "2", "3"])
        #expect(try await attribute(runtime, "chunks2") == ["1"])
        runtime.call("cancel", [JSONValue(2)])
        try await eventually { finished.isSet }
        #expect(runtime.credits.isEmpty)
    }

    @Test func passesBytesBothWaysWithoutJSON() async throws {
        let bytes = NativeModule("bytes") {
            Function("reverse") { (data: Data) -> Data in Data(data.reversed()) }
            Function("pair") { (first: Data, second: Data) -> Array<Int> in [first.count, second.count] }
        }
        let runtime = try runtime(
            mount + """
                __nativeCall(1, "bytes", "reverse", '[{"$bytes": 0}]', [new Uint8Array([1, 2, 3])]);
                __nativeCall(2, "bytes", "pair", '[{"$bytes": 1}, {"$bytes": 0}]', [new Uint8Array(2), new Uint8Array(new ArrayBuffer(8), 2, 5)]);
                __nativeCall(3, "bytes", "reverse", '[{"$bytes": 4}]', []);
                __nativeCall(4, "bytes", "reverse", '["AQI="]', []);
                """,
            modules: [bytes])
        #expect(try await reply(runtime, 1) == ["error": .null, "json": #"{"$bytes":0}"#, "bytes": [[3, 2, 1]]])
        #expect(try await reply(runtime, 2)?["json"] == "[5,2]")
        #expect(try await error(runtime, 3)?["code"] == "invalidArguments")
        #expect(try await reply(runtime, 4)?["bytes"] == [[2, 1]])
        runtime.emit("received", from: "bytes", ["data": Data([9])])
        #expect(try await attribute(runtime, "bytes.received") == ["json": #"{"data":{"$bytes":0}}"#, "bytes": [[9]]])
    }

    private final class Counter {
        var value = 0
    }

    private final class Latest {
        weak var counter: Counter?
    }

    @Test func keepsNativeObjectsAliveUntilJavaScriptReleasesThem() async throws {
        let latest = Latest()
        let counters = NativeModule("counters") {
            Function("make") { () -> NativeHandle<Counter> in
                let counter = Counter()
                latest.counter = counter
                return NativeHandle(counter)
            }
            Function("increment") { (counter: NativeHandle<Counter>) -> Int in
                counter.object.value += 1
                return counter.object.value
            }
        }
        let runtime = try runtime(mount + #"callNative(1, "counters", "make", "[]");"#, modules: [counters])
        #expect(try await reply(runtime, 1)?["json"] == #"{"$handle":1,"$type":"Counter"}"#)
        runtime.call("callNative", [2, "counters", "increment", #"[{"$handle": 1}]"#])
        runtime.call("callNative", [3, "counters", "increment", #"[{"$handle": 1}]"#])
        #expect(try await reply(runtime, 3)?["json"] == "2")
        runtime.call("release", [JSONValue(1)])
        runtime.call("callNative", [4, "counters", "increment", #"[{"$handle": 1}]"#])
        #expect(try await error(runtime, 4)?["code"] == "invalidHandle")
        runtime.call("callNative", [5, "counters", "make", "[]"])
        _ = try await reply(runtime, 5)
        #expect(latest.counter != nil)
        runtime.reload()
        #expect(latest.counter == nil)
    }

    @Test func describesItsModulesToJavaScript() async throws {
        let ticks = NativeModule("ticks") {
            Function("count") { (limit: Int) -> AsyncStream<Int> in
                AsyncStream {
                    for value in 0..<limit { $0.yield(value) }
                    $0.finish()
                }
            }
            Function("now") { () -> Double in 0 }
            Event("tick", of: Int.self)
        }
        let runtime = try runtime(mount + #"attr(2, "modules", JSON.parse(__nativeModules()).ticks);"#, modules: [ticks])
        #expect(try await attribute(runtime, "modules") == ["count": "stream", "now": "value"])
        runtime.emit("tock", from: "ticks", 1)
        try await eventually { runtime.diagnostics.contains { $0.message.contains("doesn't declare that event") } }
    }
}

private final class Flag: Sendable {
    private let state = Mutex(false)

    var isSet: Bool { state.withLock { $0 } }

    func set() {
        state.withLock { $0 = true }
    }
}
