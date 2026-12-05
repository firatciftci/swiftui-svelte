import SwiftUI
import Testing

@testable import SvelteNative

@MainActor private final class Placements {
    var latest: [Int: Array<String>] = [:]
}

private struct Recorder: Layout {
    let id: Int
    let label: String
    let placements: Placements

    func sizeThatFits(proposal: ProposedViewSize, subviews: Subviews, cache _: inout Void) -> CGSize {
        subviews.first?.sizeThatFits(proposal) ?? .zero
    }

    func placeSubviews(in bounds: CGRect, proposal: ProposedViewSize, subviews: Subviews, cache _: inout Void) {
        guard let text = subviews.first else { return }
        let widest = text.sizeThatFits(.unspecified)
        let ideal = text.sizeThatFits(ProposedViewSize(width: proposal.width, height: nil))
        var shortfalls: Array<String> = []
        if let width = proposal.width, width < widest.width {
            shortfalls.append("\(label) is proposed a width of \(width) under its ideal \(widest.width)")
        }
        if let height = proposal.height, height < ideal.height {
            shortfalls.append("\(label) is proposed a height of \(height) under its ideal \(ideal.height)")
        }
        if bounds.height < ideal.height {
            shortfalls.append("\(label) is placed \(bounds.height) tall under its ideal \(ideal.height)")
        }
        MainActor.assumeIsolated { placements.latest[id] = shortfalls }
        text.place(at: bounds.origin, proposal: proposal)
    }
}

@MainActor
@Suite(.serialized)
final class BoxPrecisionTests {
    private var ids = 0

    private func element(_ name: String, _ attributes: [String: JSONValue] = [:], _ children: Array<Node> = []) -> Node {
        ids += 1
        let node = Node(id: ids, kind: .element, name: name, text: "")
        node.setOwnAttributes(attributes)
        node.children = children
        return node
    }

    private func texts(in parent: String, lines: Int = 2) -> Array<Node> {
        (11...31).reversed().flatMap { size in
            [1, 2].map { thirds in
                element(
                    "probe",
                    [
                        "size": .number(Double(size)), "thirds": .number(Double(thirds)), "lines": .number(Double(lines)),
                        "parent": .string(parent),
                    ])
            }
        }
    }

    @Test func proposesAndPlacesTextAtItsFullIdealSizeInANonLazyScrollingDiv() async throws {
        let placements = Placements()
        let probe = NativeComponent("probe") { element in
            let size = element.number("size") ?? 17
            let thirds = element.number("thirds") ?? 1
            let text = element.number("lines") == 1 ? "One line at \(size) points" : "Two lines\nat \(size) points"
            let label = "\(text) with \(thirds)/3 line spacing in \(element.string("parent") ?? "")"
            Recorder(id: element.id, label: label, placements: placements) {
                Text(verbatim: text).font(.system(size: size)).lineSpacing(thirds / 3)
            }
        }
        let groups = [
            texts(in: "a column", lines: 1), texts(in: "a column of its own"), texts(in: "a block div"), texts(in: "a wrapping flex row"),
        ]
        let stacks = groups[1].map { element("sn:column", [:], [$0]) }
        let blocks = [
            element("sn:column", ["alignment": "leading", "spacing": 8], groups[0]), element("div", [:], groups[2]),
            element("div", ["boxstyle": [1, 1, 7, 1]], groups[3]),
        ]
        let root = element("div", ["boxstyle": [5, 3]], stacks + blocks)
        let script = FileManager.default.temporaryDirectory.appending(path: "\(UUID().uuidString).js")
        try "".write(to: script, atomically: true, encoding: .utf8)
        let runtime = SvelteRuntime(source: .bundle(script), components: [probe])
        let host = HostedView(
            NodeView(node: root).environment(runtime).environment(\.displayScale, 3).frame(width: 320, height: 480, alignment: .topLeading))
        defer { host.close() }
        try await eventually {
            host.layout()
            return placements.latest.count == groups.joined().count
        }
        for _ in 0..<3 {
            host.layout()
            await Task.yield()
        }
        let shortfalls = placements.latest.sorted { $0.key < $1.key }.flatMap(\.value)
        #expect(shortfalls.isEmpty, "\(shortfalls.joined(separator: "\n"))")
    }
}
