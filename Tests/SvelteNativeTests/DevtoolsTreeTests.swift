#if DEBUG
    import CoreGraphics
    import Foundation
    import Testing

    @testable import SvelteNative

    private func makeNode(_ id: Int, _ name: String, _ attributes: [String: JSONValue] = [:], children: Array<Node> = []) -> Node {
        let node = Node(id: id, kind: .element, name: name, text: "")
        node.setOwnAttributes(attributes)
        node.children = children
        return node
    }

    struct DevtoolsTreeTests {
        private var child: Node {
            let node = makeNode(3, "button", ["testid": "save", "data-loc": "src/App.svelte:4:2", "padding": 8])
            node.frame = CGRect(x: 1, y: 2, width: 30, height: 40)
            return node
        }

        private var root: Node {
            makeNode(
                2, "sn:column", ["spacing": 4],
                children: [
                    child,
                    Node(id: 4, kind: .text, name: "", text: "Hi"),
                    Node(id: 5, kind: .text, name: "", text: "  "),
                    makeNode(6, "button", ["removed": true]),
                ])
        }

        @Test func encodesTheTreeWithSourceFrameAndAttributes() {
            let expected: JSONValue = [
                "id": 2, "name": "sn:column", "kind": "element", "label": "Hi", "attributes": ["spacing": 4],
                "children": [
                    [
                        "id": 3, "name": "button", "kind": "element", "testid": "save",
                        "frame": ["x": 1, "y": 2, "width": 30, "height": 40],
                        "source": ["file": "src/App.svelte", "line": 4, "column": 3],
                        "attributes": ["testid": "save", "data-loc": "src/App.svelte:4:2", "padding": 8],
                        "children": [],
                    ],
                    ["id": 4, "name": "", "kind": "text", "text": "Hi", "attributes": [:], "children": []],
                ],
            ]
            #expect(InspectorTree.tree(of: root, depth: nil) == expected)
        }

        @Test func stopsAtTheRequestedDepth() {
            let shallow = InspectorTree.tree(of: root, depth: 1)
            #expect(
                shallow == ["id": 2, "name": "sn:column", "kind": "element", "label": "Hi", "attributes": ["spacing": 4], "children": []])
        }

        @Test func summarizesWithoutAttributesOrChildren() {
            #expect(
                InspectorTree.summary(of: child) == [
                    "id": 3, "name": "button", "kind": "element", "testid": "save",
                    "frame": ["x": 1, "y": 2, "width": 30, "height": 40],
                    "source": ["file": "src/App.svelte", "line": 4, "column": 3],
                ])
        }

        @Test func flattensRenderedNodesInOrder() {
            #expect(InspectorTree.flatten([root]).map(\.id) == [2, 3, 4])
        }
    }
#endif
