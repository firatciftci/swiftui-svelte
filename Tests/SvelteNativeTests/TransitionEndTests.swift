import Foundation
import Testing

@testable import SvelteNative

private func batch(_ tokens: Array<Any>) -> String {
    let data = (try? JSONSerialization.data(withJSONObject: tokens)) ?? Data()
    return String(bytes: data, encoding: .utf8) ?? ""
}

@MainActor
private final class Ends {
    var reported: Array<String> = []
}

struct TransitionEndTests {
    private func store(_ ends: Ends) -> NodeStore {
        let store = NodeStore()
        store.onTransitionEnd = { id, type in ends.reported.append("\(type) \(id)") }
        store.apply(
            batch([
                0, 1, NodeStore.protocolVersion, 0,
                7, "vstack", 7, "transition", 7, "animation", 7, "listens",
                1, 1, 0, 2, 0, 0, 0,
            ]))
        return store
    }

    @Test func reportsAnUnanimatedTransitionAsEndedRightAway() {
        let ends = Ends()
        let store = store(ends)
        store.apply(batch([1, 2, 0, 5, 0, 3, 1, "opacity", 2, false, 3, ["introend", "outroend"], 0]))
        #expect(ends.reported == ["introend 5"])
        store.apply(batch([3, 5]))
        #expect(ends.reported == ["introend 5", "outroend 5"])
    }

    @Test func reportsOnlyWhatTheElementListensTo() {
        let ends = Ends()
        let store = store(ends)
        store.apply(batch([1, 2, 0, 5, 0, 3, 1, "opacity", 2, false, 3, ["outroend"], 0]))
        store.apply(batch([1, 2, 0, 6, 0, 2, 2, false, 3, ["introend", "outroend"], 0]))
        #expect(ends.reported.isEmpty)
        store.apply(batch([3, 5, 3, 6]))
        #expect(ends.reported == ["outroend 5"])
    }

    @Test func reportsAnAnimatedTransitionWhenSwiftUIFinishesIt() async {
        let ends = Ends()
        let store = store(ends)
        store.apply(batch([1, 2, 0, 5, 0, 2, 1, "opacity", 3, ["introend"], 0]))
        for _ in 0..<50 where ends.reported.isEmpty { await Task.yield() }
        #expect(ends.reported == ["introend 5"])
    }

    @Test func skipsTheElementTransitionInABatchWithoutAnimation() {
        let ends = Ends()
        let store = store(ends)
        store.apply(batch([1, 2, 0, 5, 0, 2, 1, "opacity", 3, ["introend", "outroend"], 0]), animation: "false")
        #expect(ends.reported == ["introend 5"])
        store.apply(batch([3, 5]), animation: "false")
        #expect(ends.reported == ["introend 5", "outroend 5"])
    }

    @Test func completesAnAnimatedBatch() async {
        let ends = Ends()
        let store = store(ends)
        store.onAnimationEnd = { ends.reported.append("animation \($0)") }
        store.apply(batch([1, 2, 0, 5, 0, 0, 0]), animation: "true", completion: 4)
        for _ in 0..<50 where ends.reported.isEmpty { await Task.yield() }
        #expect(ends.reported == ["animation 4"])
    }

    @Test func completesAnUnanimatedBatchRightAway() {
        let ends = Ends()
        let store = store(ends)
        store.onAnimationEnd = { ends.reported.append("animation \($0)") }
        store.apply(batch([1, 2, 0, 5, 0, 0, 0]), completion: 4)
        #expect(ends.reported == ["animation 4"])
    }

    @Test func reportsATransitionWhoseParentWentAwayInTheSameBatch() {
        let ends = Ends()
        let store = store(ends)
        store.apply(batch([1, 2, 0, 5, 0, 3, 1, "opacity", 2, false, 3, ["outroend"], 0]))
        store.apply(batch([3, 5, 3, 2]))
        #expect(ends.reported == ["outroend 5"])
    }
}
