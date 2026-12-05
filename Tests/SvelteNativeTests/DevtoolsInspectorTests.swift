#if DEBUG
    import Foundation
    import Testing

    @testable import SvelteNative

    private func makeNode(_ id: Int, _ name: String, _ attributes: [String: JSONValue] = [:], children: Array<Node> = []) -> Node {
        let node = Node(id: id, kind: .element, name: name, text: "")
        node.setOwnAttributes(attributes)
        node.children = children
        return node
    }

    private func words(_ id: Int, _ text: String) -> Node {
        Node(id: id, kind: .text, name: "", text: text)
    }

    private func selector(_ json: String) throws -> InspectorSelector {
        try JSONDecoder().decode(InspectorSelector.self, from: Data(json.utf8))
    }

    struct DevtoolsSelectorTests {
        private let roots: Array<Node> = [
            makeNode(
                1, "sn:column",
                children: [
                    makeNode(2, "button", ["testid": "save", "a11ylabel": "Save draft"], children: [words(3, "Save")]),
                    makeNode(4, "button", ["testid": "cancel"], children: [words(5, "Cancel")]),
                    makeNode(6, "input", ["testid": "title"]),
                    makeNode(7, "button", ["testid": "save"]),
                ])
        ]

        @Test func matchesEachKey() throws {
            #expect(try selector(#"{"id":6}"#).found(in: roots, all: true).map(\.id) == [6])
            #expect(try selector(#"{"testid":"title"}"#).found(in: roots, all: true).map(\.id) == [6])
            #expect(try selector(#"{"label":"Save draft"}"#).found(in: roots, all: true).map(\.id) == [2])
            #expect(try selector(#"{"name":"input"}"#).found(in: roots, all: true).map(\.id) == [6])
            #expect(try selector(#"{"text":"Cancel"}"#).found(in: roots, all: true).map(\.id) == [5])
        }

        @Test func requiresEveryGivenKeyToMatch() throws {
            #expect(try selector(#"{"name":"button","testid":"title"}"#).found(in: roots, all: true).isEmpty)
            #expect(try selector(#"{"name":"button","testid":"save"}"#).found(in: roots, all: true).map(\.id) == [2, 7])
        }

        @Test func picksOneMatchByIndex() throws {
            #expect(try selector(#"{"testid":"save","index":1}"#).resolve(in: roots).id == 7)
            #expect(try selector(#"{"testid":"save","index":5}"#).found(in: roots, all: false).isEmpty)
        }

        @Test func reportsAmbiguousMatchesWithoutIndex() throws {
            let error = try #require(throws: InspectorError.self) {
                try selector(#"{"testid":"save"}"#).found(in: roots, all: false)
            }
            #expect(error.code == "ambiguous")
        }

        @Test func reportsNotFoundWhenNothingMatches() throws {
            let error = try #require(throws: InspectorError.self) {
                try selector(#"{"testid":"missing"}"#).resolve(in: roots)
            }
            #expect(error.code == "not_found")
        }

        @Test func neverMatchesFragments() throws {
            let fragment = Node(id: 9, kind: .fragment, name: "", text: "")
            fragment.children = [makeNode(10, "button")]
            #expect(try selector(#"{"id":9}"#).found(in: [fragment], all: true).isEmpty)
            #expect(try selector(#"{"name":"button"}"#).found(in: [fragment], all: true).map(\.id) == [10])
        }
    }

    struct DevtoolsSourceTests {
        @Test func parsesLocationsWithSpacesAndColons() throws {
            let source = try #require(InspectorSource("src/My View:v2/list.svelte:12:4"))
            #expect(source.file == "src/My View:v2/list.svelte")
            #expect(source.line == 12)
            #expect(source.column == 5)
        }

        @Test func rejectsMalformedLocations() {
            #expect(InspectorSource("list.svelte:12") == nil)
            #expect(InspectorSource(":12:4") == nil)
            #expect(InspectorSource("list.svelte:x:4") == nil)
        }
    }

    struct DevtoolsReplyTests {
        @Test func encodesTheSuccessEnvelope() throws {
            let reply = InspectorReply.encode(.success(["matches": .array([])]))
            #expect(try JSONValue(parsing: reply) == ["ok": true, "result": ["matches": []]])
        }

        @Test func encodesTheFailureEnvelope() throws {
            let reply = InspectorReply.encode(.failure(.ambiguous("Two nodes match.")))
            #expect(try JSONValue(parsing: reply) == ["ok": false, "error": ["code": "ambiguous", "message": "Two nodes match."]])
        }

        @Test func failsAnAppAskThatAStoppedRuntimeLeavesUnanswered() async throws {
            let runtime = try runtime("globalThis.__svelteDevtoolsAsk = () => {};")
            let ask = Task { await Inspector.reply(to: #"{"op":"logs"}"#, in: runtime) }
            try await eventually { !runtime.devtools.replies.isEmpty }
            runtime.stop()
            let reply = try JSONValue(parsing: await ask.value)
            #expect(reply["ok"] == false)
            #expect(reply["error"]?["code"] == "failed")
            #expect(runtime.devtools.replies.isEmpty)
        }

        @Test func answersAnAppAskWithTheBundlesReply() async throws {
            let runtime = try runtime(
                """
                globalThis.__svelteDevtoolsAsk = (id, json) =>
                  __nativeDevtoolsReply(id, JSON.stringify({ ok: true, result: { asked: JSON.parse(json).op } }));
                """)
            let reply = try JSONValue(parsing: await Inspector.reply(to: #"{"op":"clock"}"#, in: runtime))
            #expect(reply == ["ok": true, "result": ["asked": "clock"]])
            #expect(runtime.devtools.replies.isEmpty)
        }

        @Test func repliesToAnInspectCallFromTheBundle() async throws {
            let runtime = try runtime(
                """
                let replied = null;
                globalThis.__svelteInspectReply = (id, json) => { replied = JSON.stringify({ id, reply: JSON.parse(json) }); };
                globalThis.lastReply = () => replied;
                __nativeInspect(7, JSON.stringify({ op: "nothing" }));
                """)
            try await eventually { runtime.engine.sync { $0.string("lastReply", []) } != nil }
            let reply = try JSONValue(parsing: try #require(runtime.engine.sync { $0.string("lastReply", []) }))
            #expect(reply["id"] == 7)
            #expect(reply["reply"]?["ok"] == false)
            #expect(reply["reply"]?["error"]?["code"] == "invalid")
        }
    }
#endif
