#if os(macOS)
    import AppKit
    import SwiftUI
    import Testing

    @testable import SvelteNative

    @MainActor
    struct CheckboxLabelTests {
        private func click(_ point: CGPoint, in window: NSWindow) {
            for type in [NSEvent.EventType.leftMouseDown, .leftMouseUp] {
                let event = NSEvent.mouseEvent(
                    with: type, location: point, modifierFlags: [], timestamp: ProcessInfo.processInfo.systemUptime,
                    windowNumber: window.windowNumber, context: nil, eventNumber: 0, clickCount: 1, pressure: 1)
                if let event { window.sendEvent(event) }
            }
        }

        private func toggles(clickingAt x: CGFloat, attributes: [String: JSONValue] = [:]) throws -> Array<Bool> {
            let runtime = try runtime(mountScript)
            let input = Node(id: 50, kind: .element, name: "input", text: "")
            input.setOwnAttributes(attributes.merging(["type": "checkbox"]) { $1 })
            let label = Node(id: 51, kind: .text, name: "", text: "A long label for the checkbox")
            let host = NSHostingView(
                rootView: CheckboxElement(node: input, labelNodes: [label])
                    .frame(maxWidth: .infinity, maxHeight: .infinity, alignment: .topLeading)
                    .environment(runtime))
            host.frame = CGRect(x: 0, y: 0, width: 320, height: 120)
            let window = NSWindow.offscreen(showing: host, size: host.frame.size)
            defer { window.close() }
            host.layoutSubtreeIfNeeded()
            pumpRunLoop()
            var states = Array<Bool>()
            for _ in 0..<2 {
                click(CGPoint(x: x, y: 112), in: window)
                pumpRunLoop()
                states.append(input.attributes["checked"]?.isTrue == true)
            }
            return states
        }

        @Test func clickingTheBoxTogglesOnce() throws {
            #expect(try toggles(clickingAt: 7) == [true, false])
        }

        @Test func clickingBesideTheLabelLeavesItUnchecked() throws {
            #expect(try toggles(clickingAt: 310) == [false, false])
        }

        @Test func clickingTheLabelTogglesOnce() throws {
            #expect(try toggles(clickingAt: 80) == [true, false])
        }

        @Test func clickingTheLabelOfASwitchTogglesOnce() throws {
            #expect(try toggles(clickingAt: 80, attributes: ["switch": true]) == [true, false])
        }
    }
#endif
