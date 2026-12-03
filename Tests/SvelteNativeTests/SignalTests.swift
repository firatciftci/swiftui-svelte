import Foundation
import Testing

@testable import SvelteNative

nonisolated struct SignalConformance: Decodable, Sendable {
    struct Case: Decodable, Sendable, CustomTestStringConvertible {
        let label: String
        let binding: JSONValue
        let result: JSONValue
        let tolerance: Double?

        var testDescription: String { label }
    }

    struct Failure: Decodable, Sendable, CustomTestStringConvertible {
        let label: String
        let binding: JSONValue

        var testDescription: String { label }
    }

    let sources: [String: JSONValue]
    let environment: JSONValue
    let time: Double
    let cases: Array<Case>
    let errors: Array<Failure>

    var inputs: SignalInputs {
        SignalInputs(source: { [sources] id in sources[String(id)] }, environment: environment, time: time)
    }
}

nonisolated private let signalConformance: SignalConformance? = {
    let url = URL(filePath: #filePath).deletingLastPathComponent().appending(path: "../../conformance/signals.json")
    return try? JSONDecoder().decode(SignalConformance.self, from: Data(contentsOf: url))
}()

private func isClose(_ actual: JSONValue, _ expected: JSONValue, tolerance: Double?) -> Bool {
    guard let tolerance, case let .number(a) = actual, case let .number(b) = expected else { return actual == expected }
    return abs(a - b) <= tolerance * max(1, abs(b))
}

private func find(_ testID: String, in node: Node?) -> Node? {
    guard let node else { return nil }
    if node.attributes["testid"] == .string(testID) { return node }
    for child in node.children {
        if let found = find(testID, in: child) { return found }
    }
    return nil
}

private func dragged(x: Double, y: Double = 0, isActive: Bool = true) -> JSONValue {
    let origin: JSONValue = ["x": 0, "y": 0]
    return [
        "active": .bool(isActive), "translation": ["x": .number(x), "y": .number(y)], "location": origin, "start": origin,
        "velocity": origin, "predictedEnd": origin,
    ]
}

@MainActor
private func fixture() throws -> SvelteRuntime {
    let url = try #require(Bundle.module.url(forResource: "app", withExtension: "js", subdirectory: "Fixtures"))
    return SvelteRuntime(source: .bundle(url))
}

@MainActor
private func counts(_ runtime: SvelteRuntime) -> (calls: Int, commits: Int) {
    runtime.engine.stats.withLock { ($0.calls, $0.commits) }
}

struct SignalExpressionTests {
    @Test(arguments: signalConformance?.cases ?? [])
    func agreesWithJavaScript(_ item: SignalConformance.Case) throws {
        let conformance = try #require(signalConformance)
        let binding = try SignalBinding(parsing: item.binding)
        let value = try binding.value(conformance.inputs)
        #expect(isClose(value, item.result, tolerance: item.tolerance), "\(value) != \(item.result)")
    }

    @Test(arguments: signalConformance?.errors ?? [])
    func refuses(_ item: SignalConformance.Failure) throws {
        let conformance = try #require(signalConformance)
        #expect(throws: SignalError.self) {
            try SignalBinding(parsing: item.binding).value(conformance.inputs)
        }
    }

    @Test func readsTheSharedFixtures() throws {
        let conformance = try #require(signalConformance)
        #expect(conformance.cases.count > 80)
        #expect(conformance.errors.count > 5)
    }

    @Test func refusesMalformedBindings() {
        let malformed: Array<JSONValue> = [
            ["$derive": ["+", 1]],
            ["$derive": ["s", "a", "x"]],
            ["$derive": ["e", ""]],
            ["$derive": ["obj", "x"]],
            ["$derive": ["obj", 1, 2]],
            ["$derive": [1, 2]],
            ["$derive": ["atan2", 1]],
            ["$derive": ["x": 1]],
            ["$derive": 1, "sources": ["a"]],
            ["value": 1],
        ]
        for value in malformed {
            #expect(throws: SignalError.self) { try SignalBinding(parsing: value) }
        }
    }

    @Test func refusesExpressionsNestedTooDeeply() {
        var expression: JSONValue = 1
        for _ in 0...SignalExpression.maximumDepth { expression = ["neg", expression] }
        #expect(throws: SignalError.self) { try SignalBinding(parsing: ["$derive": expression]) }
    }

    @Test func knowsWhatABindingReads() throws {
        let binding = try SignalBinding(parsing: [
            "$derive": ["+", ["p", 0], ["e", "fontScale"]], "sources": [3],
            "params": [["$derive": ["*", ["s", 0, "y"], ["t"]], "sources": [4], "params": []]],
        ])
        #expect(binding.sourceIDs == [3, 4])
        #expect(binding.readsEnvironment)
        #expect(binding.readsTime)
    }
}

@MainActor
private final class Recorder {
    let signals = Signals(diagnostics: Diagnostics())
    var writes: Array<JSONValue> = []
    var sent: Array<String> = []
    var sentValues: Array<JSONValue> = []

    var last: JSONValue? { writes.last }

    init() {
        signals.write = { [weak self] _, value in self?.writes.append(value ?? .null) }
        signals.send = { [weak self] id, values, phase, waits in
            self?.sent.append("\(id):\(phase):\(waits)")
            self?.sentValues.append(values)
        }
    }
}

@MainActor
struct SignalGraphTests {
    private let rotation = Signals.Key(node: 7, attribute: "rotation")
    private let binding: JSONValue = ["$derive": ["/", ["s", 0, "translation.x"], 20], "sources": [1], "params": []]

    @Test func evaluatesABindingWhenItsSourceChanges() {
        let recorder = Recorder()
        let signals = recorder.signals
        signals.register(7, [["id": 1, "kind": "drag", "live": false, "end": false]])
        #expect(signals.apply(rotation, binding) == 0)
        signals.update(1, dragged(x: 100))
        #expect(recorder.last == 5)
        signals.update(1, dragged(x: 100))
        #expect(recorder.writes.count == 1)
        #expect(recorder.sent.isEmpty)
    }

    @Test func readsTheSourceThatTheSameInsertDeclares() throws {
        let store = NodeStore()
        let tokens: Array<Any> = [
            0, 1, NodeStore.protocolVersion, 0, 7, "zstack", 7, "signals", 7, "offset",
            1, 1, 0, 2, 0, 2,
            1, [["id": 1, "kind": "drag", "live": false]],
            2, ["$derive": ["??", ["s", 0, "translation"], 5], "sources": [1], "params": []],
            0,
        ]
        let data = try JSONSerialization.data(withJSONObject: tokens)
        store.apply(try #require(String(bytes: data, encoding: .utf8)))
        #expect(store.error == nil)
        #expect(store.node(2)?.attributes["offset"] == ["x": 0, "y": 0])
    }

    @Test func letsALaterPlainValueReplaceTheBinding() {
        let recorder = Recorder()
        let signals = recorder.signals
        signals.register(7, [["id": 1, "kind": "drag", "live": false]])
        _ = signals.apply(rotation, binding)
        #expect(signals.apply(rotation, 45) == 45)
        signals.update(1, dragged(x: 100))
        #expect(recorder.writes.isEmpty)
    }

    @Test func forgetsTheBindingsAndSourcesOfARemovedNode() {
        let recorder = Recorder()
        let signals = recorder.signals
        signals.register(7, [["id": 1, "kind": "drag", "live": true]])
        _ = signals.apply(rotation, binding)
        signals.forget(7)
        signals.update(1, dragged(x: 100))
        signals.end(1, with: dragged(x: 100, isActive: false))
        #expect(recorder.writes.isEmpty)
        #expect(recorder.sent.isEmpty)
    }

    @Test func coalescesTheValuesALiveSourceSendsToJavaScript() async throws {
        let recorder = Recorder()
        let signals = recorder.signals
        signals.register(7, [["id": 1, "kind": "drag", "live": true]])
        for x in 1...5 { signals.update(1, dragged(x: Double(x))) }
        #expect(recorder.sent.isEmpty)
        try await eventually { !recorder.sent.isEmpty }
        #expect(recorder.sent == ["1:change:false"])
    }

    @Test func waitsForJavaScriptAtTheEndOfADragAndThenRests() {
        let recorder = Recorder()
        let signals = recorder.signals
        signals.register(7, [["id": 1, "kind": "drag", "live": false, "end": true]])
        _ = signals.apply(rotation, binding)
        signals.update(1, dragged(x: 200))
        signals.end(1, with: dragged(x: 210, isActive: false))
        #expect(recorder.sent == ["1:end:true"])
        #expect(recorder.last == 0)
        signals.end(1, with: dragged(x: 0, isActive: false))
        #expect(recorder.sent.count == 1)
    }

    @Test func endsACanceledDrag() {
        let recorder = Recorder()
        let signals = recorder.signals
        signals.register(7, [["id": 1, "kind": "drag", "live": true]])
        signals.update(1, dragged(x: 50))
        signals.cancel(1)
        #expect(recorder.sent == ["1:end:false"])
        #expect(recorder.sentValues.last?["active"] == false)
    }

    @Test func settlesAScrollWhenItStops() {
        let recorder = Recorder()
        let signals = recorder.signals
        signals.register(3, [["id": 2, "kind": "scroll", "live": false]])
        let height = Signals.Key(node: 3, attribute: "height")
        _ = signals.apply(
            height, ["$derive": ["interpolate", ["s", 0, "y"], ["arr", 0, 120], ["arr", 180, 64], "clamp"], "sources": [2]])
        signals.scrollPhase(2, isActive: true)
        signals.scroll(2, ["y": 60])
        #expect(recorder.last == 122)
        signals.scrollPhase(2, isActive: false)
        #expect(recorder.sent == ["2:settle:false"])
    }

    @Test func reevaluatesWhenTheEnvironmentChanges() {
        let recorder = Recorder()
        let signals = recorder.signals
        let width = Signals.Key(node: 3, attribute: "width")
        _ = signals.apply(width, ["$derive": ["*", ["e", "viewportWidth"], 0.5]])
        signals.updateEnvironment(["viewportWidth": 390])
        #expect(recorder.last == 195)
        signals.updateEnvironment(["viewportWidth": 844])
        #expect(recorder.last == 422)
    }

    @Test func keepsTheLastValueAndReportsWhenEvaluationFails() {
        let diagnostics = Diagnostics()
        let signals = Signals(diagnostics: diagnostics)
        signals.register(7, [["id": 1, "kind": "drag"]])
        let generation = diagnostics.generation
        let value = signals.apply(rotation, ["$derive": ["-", ["p", 0], ["s", 0, "translation.x"]], "sources": [1], "params": ["a"]])
        #expect(value == nil)
        #expect(
            diagnostics.report(
                "The rotation attribute can't be computed natively because it expected a number, but found a string.", attribute: "rotation"
            ) == false)
        #expect(diagnostics.generation == generation)
    }
}

@MainActor
struct SignalRuntimeTests {
    @Test func movesAPlacedCardWithoutCrossingTheBridge() throws {
        let runtime = try fixture()
        let id = runtime.mount("SignalCard", props: "{}", actions: [:])
        runtime.settle()
        let card = try #require(find("card", in: runtime.store.root(for: id)))
        let source = try #require(SignalSource.all(in: card.attributes["signals"]).first { $0.kind == .drag })
        #expect(!source.isLive)
        let before = counts(runtime)
        for frame in 0...120 {
            let x = Double(frame) * 2.5
            runtime.store.signals.update(source.id, dragged(x: x, y: x / 2))
            runtime.settle()
            #expect(card.attributes["rotation"] == .number(x / 20))
            #expect(card.attributes["offset"] == ["x": .number(x), "y": .number(x / 2)])
        }
        let after = counts(runtime)
        #expect(after.calls == before.calls)
        #expect(after.commits == before.commits)
    }

    @Test func crossesTheBridgeOnEveryFrameWithEventHandlers() throws {
        let runtime = try fixture()
        let id = runtime.mount("SignalEvents", props: "{}", actions: [:])
        runtime.settle()
        let card = try #require(find("card", in: runtime.store.root(for: id)))
        let before = counts(runtime)
        for frame in 0...120 {
            let x = Double(frame) * 2.5
            runtime.dispatch(
                card.id, "drag",
                ["phase": "changed", "start": ["x": 0, "y": 0], "location": ["x": .number(x), "y": .number(x / 2)]])
            runtime.settle()
            #expect(card.attributes["rotation"] == .number(x / 20))
        }
        let after = counts(runtime)
        #expect(after.calls - before.calls >= 121)
        #expect(after.commits - before.commits >= 120)
    }

    @Test func runsOnendInJavaScriptBeforeTheCardRests() throws {
        let runtime = try fixture()
        let id = runtime.mount("SignalCard", props: "{}", actions: [:])
        runtime.settle()
        let root = runtime.store.root(for: id)
        let card = try #require(find("card", in: root))
        let source = try #require(SignalSource.all(in: card.attributes["signals"]).first { $0.kind == .drag })
        runtime.store.signals.update(source.id, dragged(x: 200))
        runtime.store.signals.end(source.id, with: dragged(x: 200, isActive: false))
        runtime.settle()
        #expect(find("ended", in: root)?.children.first?.text == "Ended at 200")
        #expect(card.attributes["offset"] == ["x": 600, "y": 0])
        #expect(card.attributes["rotation"] == 30)
    }

    @Test func sendsValuesToALiveSource() async throws {
        let runtime = try fixture()
        let id = runtime.mount("SignalLive", props: "{}", actions: [:])
        runtime.settle()
        let root = runtime.store.root(for: id)
        let card = try #require(find("card", in: root))
        let source = try #require(SignalSource.all(in: card.attributes["signals"]).first { $0.kind == .drag })
        #expect(source.isLive)
        runtime.store.signals.update(source.id, dragged(x: 42))
        #expect(card.attributes["rotation"] == .number(4.2))
        try await eventually {
            runtime.settle()
            return find("value", in: root)?.children.first?.text == "42"
        }
    }

    @Test func dropsTheSourceWhenTheNodeGoesAway() throws {
        let runtime = try fixture()
        let id = runtime.mount("SignalCard", props: "{}", actions: [:])
        runtime.settle()
        let card = try #require(find("card", in: runtime.store.root(for: id)))
        let source = try #require(SignalSource.all(in: card.attributes["signals"]).first { $0.kind == .drag })
        runtime.unmount(id)
        runtime.settle()
        let before = counts(runtime)
        runtime.store.signals.update(source.id, dragged(x: 200))
        runtime.store.signals.end(source.id, with: dragged(x: 200, isActive: false))
        runtime.settle()
        #expect(counts(runtime).calls == before.calls)
    }
}
