#if canImport(AppKit)
    import AppKit
    import SwiftUI
    import Testing

    @testable import SvelteSwiftUI

    @MainActor
    struct ScrollMarginTests {
        private final class Origin { var value: CGPoint? }

        private func origin(
            _ attributes: [String: JSONValue], axes: Axis.Set, around: (AnyView) -> AnyView = \.self
        ) async throws -> CGPoint? {
            let origin = Origin()
            let node = Node(id: 1, kind: .element, name: "scrollview", text: "")
            node.setOwnAttributes(attributes)
            let scroll = ScrollView(axes) {
                Color.red.frame(width: axes == .horizontal ? 50 : nil, height: 50)
                    .onGeometryChange(for: CGPoint.self, of: { $0.frame(in: .global).origin }, action: { origin.value = $0 })
            }
            .modifier(SafeAreaInsets(node: node))
            let host = NSHostingView(rootView: around(AnyView(scroll)).frame(width: 200, height: 200))
            host.sizingOptions = []
            host.frame = CGRect(x: 0, y: 0, width: 200, height: 200)
            let window = NSWindow(contentRect: host.frame, styleMask: [.borderless], backing: .buffered, defer: false)
            window.isReleasedWhenClosed = false
            window.contentView = host
            window.orderBack(nil)
            defer { window.close() }
            try await eventually {
                host.layoutSubtreeIfNeeded()
                return origin.value != nil
            }
            return origin.value
        }

        @Test func startsAHorizontalScrollViewsFirstItemInsideItsSafeAreaPadding() async throws {
            let plain = try await origin([:], axes: .horizontal)
            #expect(plain?.x == 0)
            let padded = try await origin(["safeareapadding": .object(["horizontal": .number(20)])], axes: .horizontal)
            #expect(padded?.x == 20)
        }

        @Test func insetsTheScrollContentByItsMargins() async throws {
            let margins = try await origin(["contentmargins": .object(["top": .number(24)])], axes: .vertical)
            #expect(margins?.y == 24)
        }

        @Test func setsOnlyTheMarginsItNames() async throws {
            let margins = try await origin(["contentmargins": .object(["top": .number(24)])], axes: .vertical) {
                AnyView($0.contentMargins(.horizontal, 30, for: .scrollContent))
            }
            #expect(margins == CGPoint(x: 30, y: 24))
        }
    }
#endif
