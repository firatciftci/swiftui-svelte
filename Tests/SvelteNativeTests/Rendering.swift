import SwiftUI
import Testing

@MainActor
struct Pixels {
    let bytes: Array<UInt8>
    let width: Int
    let height: Int

    init(_ renderer: ImageRenderer<some View>) throws {
        let space = try #require(CGColorSpace(name: CGColorSpace.sRGB))
        var bytes: Array<UInt8> = []
        var width = 0
        var height = 0
        let deadline = ContinuousClock.now + .seconds(30)
        while !bytes.contains(where: { $0 != 0 }), ContinuousClock.now < deadline {
            let image = try #require(renderer.cgImage)
            width = image.width
            height = image.height
            bytes = Array(repeating: 0, count: width * height * 4)
            let context = try #require(
                CGContext(
                    data: &bytes, width: width, height: height, bitsPerComponent: 8, bytesPerRow: width * 4,
                    space: space, bitmapInfo: CGImageAlphaInfo.premultipliedLast.rawValue))
            context.draw(image, in: CGRect(x: 0, y: 0, width: width, height: height))
        }
        self.bytes = bytes
        self.width = width
        self.height = height
    }

    func pixel(_ x: Int, _ y: Int) -> Array<Int> {
        let offset = (y * width + x) * 4
        return bytes[offset..<offset + 4].map(Int.init)
    }
}
