#if canImport(AppKit)
    import AppKit
    import SwiftUI
    import Testing

    @testable import SvelteSwiftUI

    @MainActor
    struct ControlledTextTests {
        private final class Field {
            var text: Binding<String>?
            var following: [String: String] = [:]
        }

        private struct Capture: View {
            let text: Binding<String>
            let field: Field

            var body: some View {
                Color.clear.frame(width: 10, height: 10)
                    .onAppear { field.text = text }
                    .onChange(of: text.wrappedValue) {
                        if let next = field.following.removeValue(forKey: text.wrappedValue) { text.wrappedValue = next }
                    }
            }
        }

        private let echo =
            mountScript + """
                const typed = [];
                globalThis.__svelteDispatch = (id, type, payload) => {
                  if (type !== "input") return;
                  typed.push(payload);
                  attr(id, "value", payload);
                  attr(1, "typed", typed.join("|"));
                };

                """

        @Test func keepsAKeystrokeThatArrivesBeforeTheFieldSeesItsOwnWrite() throws {
            let runtime = try runtime(echo)
            let node = try #require(runtime.store.node(2))
            let field = Field()
            let host = NSHostingView(
                rootView: ControlledText(node: node, submits: .text) { Capture(text: $0, field: field) }.environment(runtime))
            host.frame = CGRect(x: 0, y: 0, width: 40, height: 40)
            let window = NSWindow(contentRect: host.frame, styleMask: [.borderless], backing: .buffered, defer: false)
            window.isReleasedWhenClosed = false
            window.contentView = host
            window.orderBack(nil)
            defer { window.close() }
            host.layoutSubtreeIfNeeded()
            let text = try #require(field.text)
            field.following = ["B": "Bu", "Buy": "Buy "]
            for typed in ["B", "Buy", "Buy m"] {
                text.wrappedValue = typed
                for _ in 0..<3 {
                    pumpRunLoop()
                    host.layoutSubtreeIfNeeded()
                }
            }
            runtime.settle()
            #expect(field.following.isEmpty)
            #expect(text.wrappedValue == "Buy m")
            #expect(node.attributes["value"] == .string("Buy m"))
            #expect(runtime.store.node(1)?.attributes["typed"] == .string("B|Bu|Buy|Buy |Buy m"))
        }
    }
#endif
