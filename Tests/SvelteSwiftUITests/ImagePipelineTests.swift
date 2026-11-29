import Foundation
import ImageIO
import SwiftUI
import Testing
import UniformTypeIdentifiers

@testable import SvelteSwiftUI

@MainActor
struct ImagePipelineTests {
    private func photo(width: Int, height: Int, orientation: Int = 1, name: String = UUID().uuidString) throws -> URL {
        let space = try #require(CGColorSpace(name: CGColorSpace.sRGB))
        let context = try #require(
            CGContext(
                data: nil, width: width, height: height, bitsPerComponent: 8, bytesPerRow: 0, space: space,
                bitmapInfo: CGImageAlphaInfo.noneSkipLast.rawValue))
        context.setFillColor(red: 1, green: 0, blue: 0, alpha: 1)
        context.fill(CGRect(x: 0, y: 0, width: width, height: height))
        let image = try #require(context.makeImage())
        let url = FileManager.default.temporaryDirectory.appendingPathComponent("\(name).jpg")
        let destination = try #require(CGImageDestinationCreateWithURL(url as CFURL, UTType.jpeg.identifier as CFString, 1, nil))
        CGImageDestinationAddImage(destination, image, [kCGImagePropertyOrientation: orientation] as CFDictionary)
        #expect(CGImageDestinationFinalize(destination))
        return url
    }

    @Test func readsThePixelSizeFromTheHeader() throws {
        let url = try photo(width: 6000, height: 4000)
        #expect(ImagePipeline.pixelSize(of: url) == CGSize(width: 6000, height: 4000))
        let turned = try photo(width: 60, height: 40, orientation: 6)
        #expect(ImagePipeline.pixelSize(of: turned) == CGSize(width: 40, height: 60))
        #expect(ImagePipeline.pixelSize(of: URL(fileURLWithPath: "/missing.jpg")) == nil)
    }

    @Test func decodesALargePhotoAtThumbnailSize() async throws {
        let url = try photo(width: 6000, height: 4000)
        let request = ImageRequest(url: url, cache: .default, pixels: ImagePipeline.pixels(.number(120), scale: 3))
        let image = try await ImagePipeline.load(request)
        #expect(image.width == 360)
        #expect(image.height == 240)
        let full = try await ImagePipeline.load(
            ImageRequest(url: try photo(width: 60, height: 40, orientation: 6), cache: .default, pixels: nil))
        #expect(full.width == 40)
        #expect(full.height == 60)
    }

    @Test func turnsADownsampleSizeInPointsIntoPixels() {
        #expect(ImagePipeline.pixels(.number(120), scale: 3) == 360)
        #expect(ImagePipeline.pixels(.number(100.4), scale: 2) == 201)
        #expect(ImagePipeline.pixels(.number(0), scale: 3) == nil)
        #expect(ImagePipeline.pixels(.string("120"), scale: 3) == 360)
        #expect(ImagePipeline.pixels(.string("big"), scale: 3) == nil)
        #expect(ImagePipeline.pixels(nil, scale: 3) == nil)
    }

    @Test func keepsDecodedImagesInMemoryOnlyWhenAsked() async throws {
        let url = try photo(width: 30, height: 20)
        let images = DecodedImages(budget: 1024 * 1024)
        let shared = ImageRequest(url: url, cache: .default, pixels: nil)
        _ = try await ImagePipeline.load(shared, into: images)
        #expect(ImagePipeline.cached(shared, in: images) == nil)
        let kept = ImageRequest(url: url, cache: .memory, pixels: nil)
        let first = try await ImagePipeline.load(kept, into: images)
        #expect(ImagePipeline.cached(kept, in: images) === first)
        #expect(try await ImagePipeline.load(kept, into: images) === first)
        #expect(ImagePipeline.cached(ImageRequest(url: url, cache: .memory, pixels: 10), in: images) == nil)
    }

    @Test func dropsTheLeastRecentlyUsedImagesOverItsBudget() throws {
        let space = try #require(CGColorSpace(name: CGColorSpace.sRGB))
        let context = try #require(
            CGContext(
                data: nil, width: 10, height: 10, bitsPerComponent: 8, bytesPerRow: 40, space: space,
                bitmapInfo: CGImageAlphaInfo.noneSkipLast.rawValue))
        let image = try #require(context.makeImage())
        let images = DecodedImages(budget: 1000)
        images.store(image, "a")
        images.store(image, "b")
        #expect(images.image("a") === image)
        images.store(image, "c")
        #expect(images.image("b") == nil)
        #expect(images.image("a") === image)
        #expect(images.image("c") === image)
        images.removeAll()
        #expect(images.image("a") == nil)
        let tiny = DecodedImages(budget: 100)
        tiny.store(image, "a")
        #expect(tiny.image("a") == nil)
    }

    @Test func dropsDecodedImagesOnAMemoryWarning() throws {
        let space = try #require(CGColorSpace(name: CGColorSpace.sRGB))
        let context = try #require(
            CGContext(
                data: nil, width: 4, height: 4, bitsPerComponent: 8, bytesPerRow: 16, space: space,
                bitmapInfo: CGImageAlphaInfo.noneSkipLast.rawValue))
        let key = UUID().uuidString
        ImagePipeline.memory.store(try #require(context.makeImage()), key)
        #expect(ImagePipeline.memory.image(key) != nil)
        try runtime("").receiveMemoryWarning()
        #expect(ImagePipeline.memory.image(key) == nil)
    }

    @Test func readsTheCacheModeOfAnImage() {
        #expect(ImageRequest.Cache(.string("memory")) == .memory)
        #expect(ImageRequest.Cache(.string("none")) == .uncached)
        #expect(ImageRequest.Cache(.string("default")) == .default)
        #expect(ImageRequest.Cache(nil) == .default)
        #expect(ImageRequest.Cache(.string("disk")) == nil)
    }

    @Test func failsWithAMessageForDataThatIsntAnImage() async throws {
        let url = FileManager.default.temporaryDirectory.appendingPathComponent("\(UUID().uuidString).txt")
        try Data("not an image".utf8).write(to: url)
        await #expect(throws: ImageLoadError.notAnImage) {
            try await ImagePipeline.load(ImageRequest(url: url, cache: .uncached, pixels: nil))
        }
        #expect(ImageLoadError.status(404).message == "The server responded with status 404, so the image didn't load.")
    }

    @Test func showsAPlaceholderTheSizeOfABundledFileUntilItDecodes() throws {
        let url = try photo(width: 90, height: 60, name: "plate@3x")
        let attributes: [String: JSONValue] = [:]
        let pending = ImageRenderer(content: FileImage(url: url, attributes: attributes))
        pending.scale = 1
        let image = try #require(pending.cgImage)
        #expect(image.width == 30)
        #expect(image.height == 20)
    }

    @Test func findsBundledFilesAndTheirScale() {
        #expect(BundleImages.url("missing.png") == nil)
        #expect(BundleImages.scale(of: URL(fileURLWithPath: "/a/logo@2x.png")) == 2)
        #expect(BundleImages.scale(of: URL(fileURLWithPath: "/a/logo@3x.jpg")) == 3)
        #expect(BundleImages.scale(of: URL(fileURLWithPath: "/a/logo.png")) == 1)
    }
}
