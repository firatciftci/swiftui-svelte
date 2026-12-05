import Foundation
import Testing

@testable import SvelteNative

nonisolated private let directory = ProcessInfo.processInfo.environment["SVELTENATIVE_TIMINGS"]

nonisolated private let exampleBundle = URL(filePath: #filePath).deletingLastPathComponent()
    .appending(path: "../../example/ios/SvelteHost/Resources/app.js").standardized

nonisolated private func write(_ timings: [String: Double], to name: String) throws {
    let folder = URL(filePath: try #require(directory))
    try FileManager.default.createDirectory(at: folder, withIntermediateDirectories: true)
    let data = try JSONSerialization.data(withJSONObject: timings, options: [.prettyPrinted, .sortedKeys])
    try data.write(to: folder.appending(path: "\(name).json"))
}

nonisolated private func milliseconds(_ work: () -> Void) -> Double {
    let start = ContinuousClock.now
    work()
    return (ContinuousClock.now - start) / .milliseconds(1)
}

@Suite(.serialized, .enabled(if: directory != nil, "Set SVELTENATIVE_TIMINGS to a folder, as pnpm timings does"))
struct TimingTests {
    @Test func timesRowBatches() async throws {
        let url = try #require(Bundle.module.url(forResource: "app", withExtension: "js", subdirectory: "Fixtures"))
        var timings: [String: Double] = [:]
        for count in [1000, 10_000] {
            let runtime = SvelteRuntime(source: .bundle(url))
            let id = runtime.mount("Table", props: "{}", actions: [:])
            let rows = { runtime.store.root(for: id)?.children.first?.children.count ?? 0 }
            for _ in 0..<2 {
                for operation in ["create", "update", "swap", "reverse", "clear"] {
                    await Task.yield()
                    let before = runtime.engine.stats.withLock(\.applyTime)
                    runtime.evaluate { _ = $0.evaluateScript("__bench('\(operation)', \(count))") }
                    runtime.settle()
                    let elapsed = runtime.engine.stats.withLock(\.applyTime) - before
                    let key = "swift apply \(operation) \(count) rows"
                    timings[key] = min(timings[key] ?? elapsed, elapsed)
                    #expect(rows() == (operation == "clear" ? 0 : count), "\(operation)")
                }
            }
            #expect(runtime.error == nil)
        }
        try write(timings, to: "swift-rows")
    }

    @Test(.enabled(if: FileManager.default.fileExists(atPath: exampleBundle.path), "Run pnpm build to build the example bundle"))
    func timesStartingARuntimeAndShowingAnotherView() throws {
        var started: Array<Double> = []
        var shared: Array<Double> = []
        var runtimes: Array<SvelteRuntime> = []
        for _ in 0..<6 {
            started.append(
                milliseconds {
                    let runtime = SvelteRuntime(source: .bundle(exampleBundle))
                    _ = runtime.mount("default", props: "{}", actions: [:])
                    runtime.settle()
                    runtimes.append(runtime)
                })
        }
        for _ in 0..<5 {
            shared.append(
                milliseconds {
                    _ = runtimes[0].mount("default", props: "{}", actions: [:])
                    runtimes[0].settle()
                })
        }
        #expect(runtimes.allSatisfy { $0.error == nil })
        let median = { (values: Array<Double>) in values.sorted()[values.count / 2] }
        try write(
            ["swift start a runtime": median(Array(started.dropFirst())), "swift show another view": median(shared)],
            to: "swift-engine")
    }
}
