import Foundation
import ImageIO
import Synchronization

nonisolated struct ImageRequest: Hashable, Sendable {
    enum Cache: String, Sendable {
        case `default`, memory
        case uncached = "none"

        init?(_ value: JSONValue?) {
            guard let value else {
                self = .default
                return
            }
            guard let cache = value.string.flatMap(Self.init(rawValue:)) else { return nil }
            self = cache
        }
    }

    let url: URL
    let cache: Cache
    let pixels: Int?

    var key: String {
        "\(url.absoluteString)|\(pixels.map(String.init) ?? "full")"
    }
}

nonisolated enum ImageLoadError: Error, Equatable {
    case status(Int)
    case notAnImage

    var message: String {
        switch self {
        case let .status(code): "The server responded with status \(code), so the image didn't load."
        case .notAnImage: "The data at the image's src isn't an image that iOS can decode, so it didn't load."
        }
    }
}

nonisolated final class DecodedImages: Sendable {
    private struct Entry {
        let image: CGImage
        let cost: Int
        var use: Int
    }

    private struct State {
        var entries: [String: Entry] = [:]
        var total = 0
        var clock = 0
    }

    let budget: Int
    private let state = Mutex(State())

    init(budget: Int) {
        self.budget = budget
    }

    func image(_ key: String) -> CGImage? {
        state.withLock { state in
            guard var entry = state.entries[key] else { return nil }
            state.clock += 1
            entry.use = state.clock
            state.entries[key] = entry
            return entry.image
        }
    }

    func store(_ image: CGImage, _ key: String) {
        let cost = image.bytesPerRow * image.height
        guard cost <= budget else { return }
        state.withLock { state in
            state.total -= state.entries[key]?.cost ?? 0
            state.clock += 1
            state.entries[key] = Entry(image: image, cost: cost, use: state.clock)
            state.total += cost
            while state.total > budget, let oldest = state.entries.min(by: { $0.value.use < $1.value.use }) {
                state.entries[oldest.key] = nil
                state.total -= oldest.value.cost
            }
        }
    }

    func removeAll() {
        state.withLock { $0 = State() }
    }
}

nonisolated enum ImagePipeline {
    static let memory = DecodedImages(budget: Int(min(ProcessInfo.processInfo.physicalMemory / 16, 256 * 1024 * 1024)))

    private static let ephemeral = URLSession(configuration: .ephemeral)

    static func pixels(_ points: JSONValue?, scale: CGFloat) -> Int? {
        guard let points = points?.number, points > 0 else { return nil }
        return Int((points * scale).rounded(.up))
    }

    static func cached(_ request: ImageRequest, in images: DecodedImages = memory) -> CGImage? {
        guard request.cache == .memory else { return nil }
        return images.image(request.key)
    }

    static func pixelSize(of url: URL) -> CGSize? {
        guard let source = CGImageSourceCreateWithURL(url as CFURL, nil),
            let properties = CGImageSourceCopyPropertiesAtIndex(source, 0, nil) as? [CFString: Any],
            let width = properties[kCGImagePropertyPixelWidth] as? Int, let height = properties[kCGImagePropertyPixelHeight] as? Int
        else { return nil }
        let orientation = properties[kCGImagePropertyOrientation] as? Int ?? 1
        return orientation >= 5 ? CGSize(width: height, height: width) : CGSize(width: width, height: height)
    }

    @concurrent static func load(_ request: ImageRequest, into images: DecodedImages = memory) async throws -> CGImage {
        if let image = cached(request, in: images) { return image }
        let source: CGImageSource?
        if request.url.isFileURL {
            source = CGImageSourceCreateWithURL(request.url as CFURL, nil)
        } else {
            source = CGImageSourceCreateWithData(try await data(request) as CFData, nil)
        }
        try Task.checkCancellation()
        guard let source, let image = decode(source, pixels: request.pixels) else { throw ImageLoadError.notAnImage }
        if request.cache == .memory {
            images.store(image, request.key)
        }
        return image
    }

    private static func data(_ request: ImageRequest) async throws -> Data {
        var urlRequest = URLRequest(url: request.url)
        if request.cache == .uncached { urlRequest.cachePolicy = .reloadIgnoringLocalCacheData }
        let (data, response) = try await (request.cache == .uncached ? ephemeral : URLSession.shared).data(for: urlRequest)
        if let response = response as? HTTPURLResponse, !(200..<300).contains(response.statusCode) {
            throw ImageLoadError.status(response.statusCode)
        }
        return data
    }

    private static func decode(_ source: CGImageSource, pixels: Int?) -> CGImage? {
        guard CGImageSourceGetCount(source) > 0 else { return nil }
        var options: [CFString: Any] = [
            kCGImageSourceCreateThumbnailFromImageAlways: true,
            kCGImageSourceCreateThumbnailWithTransform: true,
            kCGImageSourceShouldCacheImmediately: true,
        ]
        if let pixels {
            options[kCGImageSourceThumbnailMaxPixelSize] = pixels
        } else if let properties = CGImageSourceCopyPropertiesAtIndex(source, 0, nil) as? [CFString: Any],
            let width = properties[kCGImagePropertyPixelWidth] as? Int, let height = properties[kCGImagePropertyPixelHeight] as? Int
        {
            options[kCGImageSourceThumbnailMaxPixelSize] = max(width, height)
        }
        return CGImageSourceCreateThumbnailAtIndex(source, 0, options as CFDictionary)
    }
}
