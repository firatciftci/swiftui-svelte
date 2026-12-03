import Foundation
import Testing

@testable import SvelteNative

@Suite(.serialized)
struct NodeMemoryTests {
    private let rows = 4000
    private let budget = 380.0

    private func allocated() -> Int {
        var statistics = malloc_statistics_t()
        malloc_zone_statistics(nil, &statistics)
        return statistics.size_in_use
    }

    private func batch(rows: Int) -> String {
        var tokens = ["0,1,\(NodeStore.protocolVersion),0", "7,\"list\",7,\"hstack\",7,\"txt\",7,\"btn\",7,\"weight\"", "1,1,0,2,0,0,0"]
        for row in 0..<rows {
            let id = 3 + row * 5
            tokens.append("1,2,0,\(id),1,0,2,\(id + 1),2,1,4,\"regular\",1,-\(id + 2),\"Row \(row)\",\(id + 3),3,0,1,-\(id + 4),\"Select\"")
        }
        return "[\(tokens.joined(separator: ","))]"
    }

    @Test func keepsEachNativeNodeWithinBudget() {
        let json = batch(rows: rows)
        var samples: Array<Double> = []
        for _ in 0..<10 {
            let store = NodeStore()
            let before = allocated()
            store.apply(json)
            let after = allocated()
            #expect(store.nodeCount == 2 + rows * 5)
            samples.append(Double(after - before) / Double(rows * 5))
            withExtendedLifetime(store) {}
        }
        let perNode = samples.min() ?? 0
        #expect(perNode <= budget, "\(perNode) bytes per node")
    }

    @MainActor @Test func storesFocusOnlyOnceANodeHasBeenFocused() {
        let node = Node(id: 1, kind: .element, name: "input", text: "")
        node.isFocused = false
        #expect(!node.isFocused)
        node.isFocused = true
        #expect(node.isFocused)
        node.isFocused = false
        #expect(!node.isFocused)
    }
}
