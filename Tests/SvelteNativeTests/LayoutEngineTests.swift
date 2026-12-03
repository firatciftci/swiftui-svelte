import CoreText
import SwiftUI
import Testing

@testable import SvelteNative

#if !canImport(UIKit)
    @MainActor
    @Suite(.serialized)
    final class LayoutEngineTests {
        nonisolated struct Fixture: Decodable, Sendable {
            let name: String
            let width: CGFloat
            let height: CGFloat?
            let isRightToLeft: Bool?
            let root: FixtureNode
            let frames: [String: Array<CGFloat>]
        }

        nonisolated struct FixtureNode: Decodable, Sendable {
            let id: Int
            let tag: String
            let text: String?
            let attributes: [String: JSONValue]
            let children: Array<Self>
        }

        nonisolated static let fixtures: Array<Fixture> = {
            guard let url = Bundle.module.url(forResource: "layout-differential", withExtension: "json", subdirectory: "Fixtures"),
                let data = try? Data(contentsOf: url)
            else { return [] }
            nonisolated struct File: Decodable { let fixtures: Array<Fixture> }
            return (try? JSONDecoder().decode(File.self, from: data).fixtures) ?? []
        }()

        static let font: Void = {
            guard let url = Bundle.module.url(forResource: "Ahem", withExtension: "ttf", subdirectory: "Fixtures") else { return }
            CTFontManagerRegisterFontsForURL(url as CFURL, .process, nil)
        }()

        private var ids = 0

        private func node(_ fixture: FixtureNode, into nodes: inout [Int: Node]) -> Node {
            let node = Node(id: fixture.id, kind: .element, name: fixture.tag, text: "")
            node.setOwnAttributes(fixture.attributes)
            node.isMeasured = true
            nodes[fixture.id] = node
            if let text = fixture.text {
                ids += 1
                node.children = [Node(id: 10_000 + ids, kind: .text, name: "", text: text)]
            } else {
                node.children = fixture.children.map { self.node($0, into: &nodes) }
            }
            return node
        }

        private func render(_ fixture: Fixture) async throws -> [Int: CGRect] {
            _ = Self.font
            var nodes: [Int: Node] = [:]
            let root = node(fixture.root, into: &nodes)
            let script = FileManager.default.temporaryDirectory.appending(path: "\(UUID().uuidString).js")
            try "".write(to: script, atomically: true, encoding: .utf8)
            let runtime = SvelteRuntime(source: .bundle(script))
            let height = fixture.height ?? 400
            let content = NodeView(node: root)
                .environment(runtime)
                .font(.custom("Ahem", size: 10))
                .environment(\.layoutDirection, fixture.isRightToLeft == true ? .rightToLeft : .leftToRight)
                .frame(width: fixture.width, height: height, alignment: .topLeading)
            let host = NSHostingView(rootView: content)
            host.sizingOptions = []
            host.frame = CGRect(x: 0, y: 0, width: fixture.width, height: height)
            let window = NSWindow.offscreen(showing: host, size: host.frame.size)
            defer { window.close() }
            host.layoutSubtreeIfNeeded()
            try await eventually { nodes.values.allSatisfy { $0.frame != nil } }
            let origin = root.frame?.origin ?? .zero
            return nodes.mapValues { node in
                let frame = node.frame ?? .zero
                return frame.offsetBy(dx: -origin.x, dy: -origin.y)
            }
        }

        @Test(arguments: fixtures.map(\.name))
        func matchesChromium(_ name: String) async throws {
            let fixture = try #require(Self.fixtures.first { $0.name == name })
            let frames = try await render(fixture)
            var mismatches: Array<String> = []
            for (id, expected) in fixture.frames.sorted(by: { $0.key < $1.key }) {
                guard let key = Int(id), let frame = frames[key], expected.count == 4 else {
                    mismatches.append("#\(id) has no frame")
                    continue
                }
                let actual = [frame.minX, frame.minY, frame.width, frame.height]
                if zip(actual, expected).contains(where: { abs($0 - $1) > 0.5 }) {
                    mismatches.append("#\(id) \(actual) != \(expected)")
                }
            }
            #expect(mismatches.isEmpty, "\(name): \(mismatches.joined(separator: ", "))")
        }
    }
#endif
