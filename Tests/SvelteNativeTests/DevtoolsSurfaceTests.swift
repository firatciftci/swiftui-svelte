#if DEBUG && canImport(UIKit)
    import SwiftUI
    import Testing
    import UIKit

    @testable import SvelteNative

    @MainActor
    private final class Taps {
        var total = 0
    }

    @MainActor
    struct DevtoolsSurfaceTests {
        @Test func activatesSwiftUIControlsThroughAccessibility() async throws {
            let taps = Taps()
            let hosted = HostedView(
                VStack {
                    Button("Save") { taps.total += 1 }
                    Button("Off") {}.disabled(true)
                    Toggle("Milk", isOn: .constant(false))
                })
            defer { hosted.close() }
            hosted.layout()
            let surface = WindowSurface(window: hosted.window)
            await surface.settle()
            let elements = surface.elements(probing: nil)
            let save = try #require(elements.first { $0.label == "Save" })
            #expect(save.isReachable)
            #expect(save.isEnabled)
            #expect(save.activate())
            for _ in 0..<30 where taps.total < 1 { try await Task.sleep(for: .milliseconds(16)) }
            #expect(taps.total == 1)
            #expect(elements.first { $0.label == "Off" }?.isEnabled == false)
            #expect(elements.contains { $0.label == "Milk" })
        }

        @Test func seesAViewThatCoversAControl() async throws {
            let hosted = HostedView(Button("Under") {}.frame(maxWidth: .infinity, maxHeight: .infinity))
            defer { hosted.close() }
            hosted.layout()
            let cover = UIView(frame: hosted.window.bounds)
            hosted.window.addSubview(cover)
            let surface = WindowSurface(window: hosted.window)
            await surface.settle()
            let under = try #require(surface.elements(probing: nil).first { $0.label == "Under" })
            #expect(!under.isReachable)
            cover.removeFromSuperview()
            #expect(surface.elements(probing: nil).first { $0.label == "Under" }?.isReachable == true)
        }

        @Test func typesIntoATextField() throws {
            let field = UITextField(frame: CGRect(x: 20, y: 100, width: 200, height: 30))
            field.placeholder = "Name"
            let hosted = HostedView(Color.clear)
            defer { hosted.close() }
            hosted.window.addSubview(field)
            let surface = WindowSurface(window: hosted.window)
            let input = try #require(surface.textInput(covering: field.frame, placeholder: nil))
            #expect(input.isReachable)
            #expect(input.focus())
            input.insert("Ada")
            input.deleteBackward()
            #expect(field.text == "Ad")
            #expect(surface.textInput(covering: nil, placeholder: "Name") != nil)
        }
    }
#endif
