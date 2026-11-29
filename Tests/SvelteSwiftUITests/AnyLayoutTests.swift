#if canImport(AppKit)
    import AppKit
    import SwiftUI
    import Testing

    @testable import SvelteSwiftUI

    @MainActor
    struct AnyLayoutTests {
        @Observable final class Model {
            var attributes: [String: JSONValue] = [:]
            var appearances = 0
            var origins: [Int: CGPoint] = [:]
        }

        private struct Probe: View {
            let index: Int
            let model: Model

            var body: some View {
                Color.red.frame(width: 20, height: 20)
                    .onAppear { model.appearances += 1 }
                    .onGeometryChange(for: CGPoint.self, of: { $0.frame(in: .global).origin }, action: { model.origins[index] = $0 })
            }
        }

        private struct Host: View {
            let model: Model

            var body: some View {
                let layout = AnyLayoutElement.layout(model.attributes)
                layout {
                    Probe(index: 0, model: model)
                    Probe(index: 1, model: model)
                }
                .frame(width: 200, height: 200, alignment: .topLeading)
            }
        }

        @Test func switchesBetweenAColumnAndARowWithoutRemountingTheChildren() async throws {
            let model = Model()
            model.attributes = ["layout": .string("vstack"), "spacing": .number(4)]
            let host = NSHostingView(rootView: Host(model: model))
            host.sizingOptions = []
            host.frame = CGRect(x: 0, y: 0, width: 200, height: 200)
            let window = NSWindow(contentRect: host.frame, styleMask: [.borderless], backing: .buffered, defer: false)
            window.isReleasedWhenClosed = false
            window.contentView = host
            window.orderBack(nil)
            defer { window.close() }
            try await eventually {
                host.layoutSubtreeIfNeeded()
                return model.origins.count == 2
            }
            #expect(model.origins[1].map { $0.y - (model.origins[0]?.y ?? 0) } == 24)
            #expect(model.origins[1]?.x == model.origins[0]?.x)

            model.attributes = ["layout": .string("hstack"), "spacing": .number(6)]
            try await eventually {
                host.layoutSubtreeIfNeeded()
                return model.origins[1]?.y == model.origins[0]?.y
            }
            #expect(model.origins[1].map { $0.x - (model.origins[0]?.x ?? 0) } == 26)
            #expect(model.appearances == 2)
        }

        @Test func readsTheLayoutAndItsAlignment() {
            #expect(AnyLayoutElement.kind(nil) == .vstack)
            #expect(AnyLayoutElement.kind(.string("hstack")) == .hstack)
            #expect(AnyLayoutElement.kind(.string("zstack")) == .zstack)
            #expect(AnyLayoutElement.kind(.string("flowstack")) == .flowstack)
            #expect(AnyLayoutElement.kind(.string("grid")) == .vstack)
            #expect(AnyLayoutElement.flowFraction(nil) == 0)
            #expect(AnyLayoutElement.flowFraction("leading") == 0)
            #expect(AnyLayoutElement.flowFraction("bottom") == 0.5)
            #expect(AnyLayoutElement.flowFraction("topTrailing") == 1)
        }
    }
#endif
