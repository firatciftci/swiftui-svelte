import SwiftUI
import Testing

@testable import SvelteSwiftUI

@MainActor
struct ContainerFrameTests {
    @Test func readsAxesAndTheGridOfTheContainer() {
        let plain = Geometry.ContainerFrame(axes: .horizontal, count: 1, span: 1, spacing: 0, fraction: 1, alignment: .center)
        #expect(Geometry.containerFrame(.bool(true)) == plain)
        #expect(Geometry.containerFrame(.string("both"))?.axes == [.horizontal, .vertical])
        #expect(Geometry.containerFrame(.string("vertical"))?.axes == .vertical)
        let grid = Geometry.containerFrame(
            .object([
                "axes": .string("vertical"), "count": .number(3), "span": .number(2), "spacing": .number(10),
                "alignment": .string("leading"),
            ]))
        #expect(grid == Geometry.ContainerFrame(axes: .vertical, count: 3, span: 2, spacing: 10, fraction: 1, alignment: .leading))
        let clamped = Geometry.containerFrame(
            .object(["count": .number(0), "span": .number(-1), "spacing": .number(-4), "fraction": .number(0)]))
        #expect(clamped == plain)
        #expect(Geometry.containerFrame(.bool(false)) == nil)
        #expect(Geometry.containerFrame(.string("sideways")) == nil)
        #expect(Geometry.containerFrame(nil) == nil)
    }

    @Test func sizesLikeSwiftUIsCountAndSpanThenScalesByTheFraction() {
        let grid = Geometry.ContainerFrame(axes: .horizontal, count: 3, span: 2, spacing: 10, fraction: 1, alignment: .center)
        #expect(grid.length(in: 200) == 130)
        let page = Geometry.ContainerFrame(axes: .horizontal, count: 1, span: 1, spacing: 0, fraction: 0.8, alignment: .center)
        #expect(page.length(in: 200) == 160)
    }

    #if canImport(AppKit)
        @Test func sizesAnElementInAScrollViewIncludingItsPadding() async throws {
            final class Width { var value: CGFloat? }
            let width = Width()
            let node = Node(id: 1, kind: .element, name: "vstack", text: "")
            node.setOwnAttributes([
                "containerrelativeframe": .object(["fraction": .number(0.8)]), "padding": .number(10),
                "background": .string("red"),
            ])
            let view = ScrollView(.horizontal) {
                AnyView(NodeShape.view(of: node)).onGeometryChange(for: CGFloat.self, of: { $0.size.width }, action: { width.value = $0 })
            }
            .frame(width: 200, height: 100)
            let host = NSHostingView(rootView: view)
            host.frame = CGRect(x: 0, y: 0, width: 200, height: 100)
            let window = NSWindow(contentRect: host.frame, styleMask: [.borderless], backing: .buffered, defer: false)
            window.isReleasedWhenClosed = false
            window.contentView = host
            window.orderBack(nil)
            defer { window.close() }
            try await eventually {
                host.layoutSubtreeIfNeeded()
                return width.value != nil
            }
            #expect(width.value == 160)
        }
    #endif
}
