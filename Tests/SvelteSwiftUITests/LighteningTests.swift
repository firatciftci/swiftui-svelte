import SwiftUI
import Testing

@testable import SvelteSwiftUI

@MainActor
private enum Evaluations {
    static var count = 0
}

private struct Counted: View {
    var body: some View {
        Evaluations.count += 1
        return Color(.sRGB, red: 0.8, green: 0.4, blue: 0.1)
    }
}

@MainActor
struct LighteningTests {
    private func center(_ view: some View) throws -> Array<UInt8> {
        let renderer = ImageRenderer(content: view.frame(width: 10, height: 10))
        renderer.scale = 1
        let space = try #require(CGColorSpace(name: CGColorSpace.sRGB))
        var pixels: Array<UInt8> = []
        for _ in 0..<3 where !pixels.contains(where: { $0 != 0 }) {
            let image = try #require(renderer.cgImage)
            pixels = Array(repeating: 0, count: image.width * image.height * 4)
            let context = try #require(
                CGContext(
                    data: &pixels, width: image.width, height: image.height, bitsPerComponent: 8,
                    bytesPerRow: image.width * 4, space: space, bitmapInfo: CGImageAlphaInfo.premultipliedLast.rawValue))
            context.draw(image, in: CGRect(x: 0, y: 0, width: image.width, height: image.height))
        }
        let offset = (5 * 10 + 5) * 4
        return Array(pixels[offset..<offset + 4])
    }

    @Test func multipliesEachChannelAndKeepsTheAlpha() throws {
        let opaque = try center(Color(.sRGB, red: 0.8, green: 0.4, blue: 0.1).modifier(Lightening(amount: 0.125)))
        #expect(zip(opaque, [230, 115, 29, 255]).allSatisfy { abs(Int($0) - $1) <= 1 }, "\(opaque)")
        let bright = try center(Color(.sRGB, red: 0.95, green: 0.2, blue: 0).modifier(Lightening(amount: 0.5)))
        #expect(bright[0] == 255 && abs(Int(bright[1]) - 77) <= 1, "\(bright)")
        let translucent = try center(Color(.sRGB, red: 0.2, green: 0.5, blue: 0.9, opacity: 0.5).modifier(Lightening(amount: 0.125)))
        #expect(abs(Int(translucent[3]) - 128) <= 1, "\(translucent)")
    }

    @Test func buildsItsContentOnce() throws {
        Evaluations.count = 0
        _ = try center(Counted().modifier(Lightening(amount: 0.125)))
        #expect(Evaluations.count == 1)
    }
}
