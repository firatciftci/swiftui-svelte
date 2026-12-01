import SwiftUI
import Testing

@MainActor
struct Pixels {
    let bytes: Array<UInt8>
    let width: Int
    let height: Int

    private static var isWarm = false

    init(_ renderer: ImageRenderer<some View>) throws {
        try Self.warmUp()
        var pixels = try Self.draw(renderer)
        for _ in 0..<2 where !pixels.bytes.contains(where: { $0 != 0 }) {
            pixels = try Self.draw(renderer)
        }
        self = pixels
    }

    private init(bytes: Array<UInt8>, width: Int, height: Int) {
        self.bytes = bytes
        self.width = width
        self.height = height
    }

    private static func warmUp() throws {
        guard !isWarm else { return }
        let renderer = ImageRenderer(content: Color.red.frame(width: 4, height: 4))
        let deadline = ContinuousClock.now + .seconds(30)
        while try !draw(renderer).bytes.contains(where: { $0 != 0 }), ContinuousClock.now < deadline {}
        isWarm = true
    }

    private static func draw(_ renderer: ImageRenderer<some View>) throws -> Self {
        let space = try #require(CGColorSpace(name: CGColorSpace.sRGB))
        let image = try #require(renderer.cgImage)
        var bytes = Array<UInt8>(repeating: 0, count: image.width * image.height * 4)
        let context = try #require(
            CGContext(
                data: &bytes, width: image.width, height: image.height, bitsPerComponent: 8,
                bytesPerRow: image.width * 4, space: space, bitmapInfo: CGImageAlphaInfo.premultipliedLast.rawValue))
        context.draw(image, in: CGRect(x: 0, y: 0, width: image.width, height: image.height))
        return Self(bytes: bytes, width: image.width, height: image.height)
    }

    func pixel(_ x: Int, _ y: Int) -> Array<Int> {
        let offset = (y * width + x) * 4
        return bytes[offset..<offset + 4].map(Int.init)
    }
}
