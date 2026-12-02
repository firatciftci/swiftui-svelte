import Foundation
import Testing

@testable import SvelteNative

nonisolated private let conformance = URL(filePath: #filePath).deletingLastPathComponent().appending(path: "../../conformance")

nonisolated private func fixture<Value: Decodable>(_ name: String, as type: Value.Type) throws -> Value {
    try JSONDecoder().decode(type, from: Data(contentsOf: conformance.appending(path: name)))
}

nonisolated private struct Recording: Decodable {
    struct Step: Decodable {
        let label: String
        let commits: Array<String>
        let tree: String
    }

    let steps: Array<Step>
}

nonisolated struct HeldEvent: Decodable, Sendable, Equatable {
    let id: Int
    let type: String

    init(from decoder: any Decoder) throws {
        var container = try decoder.unkeyedContainer()
        id = try container.decode(Int.self)
        type = try container.decode(String.self)
    }
}

nonisolated struct ConformanceCases: Decodable, Sendable {
    struct Case: Decodable, Sendable, CustomTestStringConvertible {
        struct Batch: Decodable, Sendable {
            let commit: String
            let result: String
        }

        struct Snapshot: Decodable, Sendable {
            let mount: Int
            let commit: String
        }

        let label: String
        let rule: String
        let snapshot: Snapshot?
        let held: Array<HeldEvent>?
        let batches: Array<Batch>
        let kept: Array<Int>?
        let delivered: Array<HeldEvent>?
        let tree: String

        var testDescription: String { label }
    }

    let `protocol`: Int
    let cases: Array<Case>
}

nonisolated private let cases = (try? fixture("batches.json", as: ConformanceCases.self).cases) ?? []

struct ConformanceTests {
    @Test func replaysTheRendererOpLog() throws {
        let recording = try fixture("renderer.json", as: Recording.self)
        #expect(recording.steps.count > 10)
        let store = NodeStore()
        for step in recording.steps {
            for commit in step.commits { store.apply(commit) }
            #expect(dump(store.root) == step.tree, "\(step.label)")
        }
    }

    @Test func coversTheProtocolThisHostImplements() throws {
        #expect(try fixture("batches.json", as: ConformanceCases.self).`protocol` == NodeStore.protocolVersion)
        #expect(cases.count > 20)
    }

    @Test(arguments: cases)
    func appliesOrRejectsEachBatch(_ fixture: ConformanceCases.Case) {
        let store = NodeStore()
        if let snapshot = fixture.snapshot {
            #expect(store.showSnapshot(snapshot.commit, mount: snapshot.mount, ownedNames: [:]))
        }
        let before = (1...64).map { store.node($0) }
        var held: Array<HeldEvent> = []
        for event in fixture.held ?? [] where store.isPrerendered(event.id) { held.append(event) }
        var claimed: Set<Int> = []
        for (index, batch) in fixture.batches.enumerated() {
            let isApplied = store.apply(batch.commit)
            let result = !store.isCompatible ? "incompatible" : isApplied ? "applied" : "malformed"
            #expect(result == batch.result, "batch \(index) (\(fixture.rule))")
            if let hydration = store.takeHydration() { claimed = hydration }
        }
        #expect(dump(store.root) == fixture.tree, "\(fixture.rule)")
        if let kept = fixture.kept {
            let survivors = (1...64).filter { id in store.node(id).map { $0 === before[id - 1] } ?? false }
            #expect(survivors == kept, "\(fixture.rule)")
        }
        #expect(held.filter { claimed.contains($0.id) } == fixture.delivered ?? [], "\(fixture.rule)")
    }
}
