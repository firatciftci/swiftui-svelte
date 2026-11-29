import SwiftUI
import Testing

@testable import SvelteSwiftUI

@MainActor
struct ColorFilterTests {
    private func pixel(_ attributes: [String: JSONValue], fill: String = "#ff0000", backdrop: Color? = .white) throws -> Array<Int> {
        let node = Node(id: 1, kind: .element, name: "rectangle", text: "")
        node.setOwnAttributes(attributes.merging(["fill": .string(fill), "width": .number(20), "height": .number(20)]) { $1 })
        let content = AnyView(NodeShape.view(of: node))
        let renderer = ImageRenderer(content: content.background(backdrop ?? .clear))
        renderer.scale = 1
        let image = try #require(renderer.cgImage)
        var pixels = Array(repeating: UInt8(0), count: image.width * image.height * 4)
        let space = try #require(CGColorSpace(name: CGColorSpace.sRGB))
        let context = try #require(
            CGContext(
                data: &pixels, width: image.width, height: image.height, bitsPerComponent: 8, bytesPerRow: image.width * 4,
                space: space, bitmapInfo: CGImageAlphaInfo.premultipliedLast.rawValue))
        context.draw(image, in: CGRect(x: 0, y: 0, width: image.width, height: image.height))
        let center = ((image.height / 2) * image.width + image.width / 2) * 4
        return pixels[center..<center + 4].map(Int.init)
    }

    @Test func leavesColorsAloneByDefault() throws {
        let red = try pixel([:])
        #expect(red[0] > 220 && red[1] < 60 && red[2] < 60)
    }

    @Test func drainsColorWithGrayscaleAndSaturation() throws {
        for attributes: [String: JSONValue] in [
            ["grayscale": .number(1)], ["grayscale": .bool(true)], ["saturation": .number(0)],
        ] {
            let gray = try pixel(attributes)
            #expect(abs(gray[0] - gray[1]) < 12 && abs(gray[1] - gray[2]) < 12, "\(attributes)")
        }
        let half = try pixel(["grayscale": .number(0.5)])
        #expect(half[0] < 220 && half[0] > half[1] + 40 && half[1] > 10)
    }

    @Test func flattensContrastTowardGray() throws {
        let flat = try pixel(["contrast": .number(0)])
        #expect(abs(flat[0] - flat[1]) < 12 && flat[0] > 90 && flat[0] < 170)
    }

    @Test func rotatesTheHue() throws {
        let rotated = try pixel(["huerotation": .number(120)])
        #expect(rotated[1] > rotated[0] && rotated[1] > rotated[2])
    }

    @Test func invertsColors() throws {
        let cyan = try pixel(["colorinvert": .bool(true)])
        #expect(cyan[0] < 60 && cyan[1] > 200 && cyan[2] > 200)
        let red = try pixel(["colorinvert": .bool(false)])
        #expect(red[0] > 220 && red[1] < 60)
    }

    @Test func turnsLuminanceIntoAlpha() throws {
        let white = try pixel(["luminancetoalpha": .bool(true)], fill: "#ffffff", backdrop: nil)
        let gray = try pixel(["luminancetoalpha": .bool(true)], fill: "#808080", backdrop: nil)
        let black = try pixel(["luminancetoalpha": .bool(true)], fill: "#000000", backdrop: nil)
        #expect(white == [0, 0, 0, 255])
        #expect(gray[0] == 0 && gray[3] > 90 && gray[3] < 170)
        #expect(black[3] < 30)
    }
}
