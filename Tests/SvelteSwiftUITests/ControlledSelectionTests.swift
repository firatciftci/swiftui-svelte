#if canImport(AppKit)
    import AppKit
    import SwiftUI
    import Testing

    @testable import SvelteSwiftUI

    @MainActor
    struct ControlledSelectionTests {
        private final class Field {
            var text = ""
            var selection: Binding<TextSelection?>?
            var carets: Array<Int> = []
        }

        private struct Capture: View {
            let selection: Binding<TextSelection?>
            let field: Field

            var body: some View {
                Color.clear.frame(width: 10, height: 10)
                    .onAppear { field.selection = selection }
                    .onChange(of: selection.wrappedValue) { _, value in
                        if case let .selection(range) = value?.indices {
                            field.carets.append(range.lowerBound.utf16Offset(in: field.text))
                        }
                    }
            }
        }

        private func host(_ node: Node, _ field: Field, in runtime: SvelteRuntime) -> (NSHostingView<AnyView>, NSWindow) {
            let text = Binding {
                field.text
            } set: {
                field.text = $0
            }
            let host = NSHostingView(
                rootView: AnyView(
                    ControlledSelection(node: node, text: text) { Capture(selection: $0, field: field) }.environment(runtime)))
            host.frame = CGRect(x: 0, y: 0, width: 40, height: 40)
            let window = NSWindow(contentRect: host.frame, styleMask: [.borderless], backing: .buffered, defer: false)
            window.isReleasedWhenClosed = false
            window.contentView = host
            window.orderBack(nil)
            host.layoutSubtreeIfNeeded()
            return (host, window)
        }

        private func settle(_ host: NSHostingView<AnyView>) async throws {
            for _ in 0..<5 {
                try await Task.sleep(for: .milliseconds(5))
                host.layoutSubtreeIfNeeded()
            }
        }

        @Test func keepsTheCaretWhereTypingMovedIt() async throws {
            let runtime = try runtime(mountScript)
            let node = try #require(runtime.store.node(2))
            let field = Field()
            let (host, window) = host(node, field, in: runtime)
            defer { window.close() }
            let selection = try #require(field.selection)
            field.text = "N"
            selection.wrappedValue = TextSelection(insertionPoint: field.text.endIndex)
            DispatchQueue.main.async {
                field.text = "No"
                selection.wrappedValue = TextSelection(insertionPoint: field.text.endIndex)
            }
            host.layoutSubtreeIfNeeded()
            try await settle(host)
            #expect(field.carets == [1, 2])
            #expect(node.attributes["selection"] == ["start": 2, "end": 2])
        }

        @Test func movesTheCaretWhereJavaScriptPutsIt() async throws {
            let runtime = try runtime(mountScript)
            let node = try #require(runtime.store.node(2))
            let field = Field()
            let (host, window) = host(node, field, in: runtime)
            defer { window.close() }
            let selection = try #require(field.selection)
            field.text = "No"
            selection.wrappedValue = TextSelection(insertionPoint: field.text.endIndex)
            try await settle(host)
            for offset in [0, 2] {
                runtime.dispatch(node.id, "selection", ["start": JSONValue(offset), "end": JSONValue(offset)], waits: true)
                try await settle(host)
            }
            #expect(field.carets == [2, 0, 2])
        }
    }
#endif
