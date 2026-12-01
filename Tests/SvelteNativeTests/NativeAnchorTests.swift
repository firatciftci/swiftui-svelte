import SwiftUI
import Testing

@testable import SvelteNative

@MainActor private final class Frames {
    var pin: CGRect?
    var probe: CGRect?
}

@MainActor
@Suite(.serialized)
struct NativeAnchorTests {
    @Test func positionsAnOverlayAgainstAnAnchorThatANativeComponentPublishes() async throws {
        let url = try #require(Bundle.module.url(forResource: "app", withExtension: "js", subdirectory: "Fixtures"))
        let frames = Frames()
        let pinboard = NativeComponent("pinboard") { _ in
            Color.clear.frame(width: 200, height: 200)
                .overlay(alignment: .topLeading) {
                    Color.red.frame(width: 20, height: 20)
                        .svelteAnchor("pin")
                        .onGeometryChange(for: CGRect.self, of: { $0.frame(in: .global) }, action: { frames.pin = $0 })
                        .padding(.leading, 120)
                        .padding(.top, 60)
                }
        }
        let probe = NativeComponent("probe") { _ in
            Color.blue.frame(width: 40, height: 10)
                .onGeometryChange(for: CGRect.self, of: { $0.frame(in: .global) }, action: { frames.probe = $0 })
        }
        let host = HostedView(SvelteView(source: .bundle(url), component: "Anchored", components: [pinboard, probe]))
        defer { host.close() }
        try await eventually {
            host.layout()
            return frames.pin != nil && frames.probe != nil
        }
        let pin = try #require(frames.pin)
        let placed = try #require(frames.probe)
        #expect(abs(placed.midX - pin.midX) < 0.5, "The probe is at \(placed), and the pin is at \(pin).")
        #expect(abs(placed.minY - pin.minY) < 0.5, "The probe is at \(placed), and the pin is at \(pin).")
    }
}
