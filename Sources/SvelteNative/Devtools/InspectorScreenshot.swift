#if DEBUG
    import CoreGraphics
    import Foundation

    #if canImport(UIKit)
        import UIKit
    #elseif canImport(AppKit)
        import AppKit
    #endif

    enum InspectorScreenshot {
        static func capture(region: CGRect?, scale: Double?) throws(InspectorError) -> JSONValue {
            #if canImport(UIKit)
                guard let window = keyWindow else { throw .failed("The app has no key window.") }
                let bounds = region ?? window.bounds
                let pixelScale = scale.map { CGFloat($0) } ?? window.traitCollection.displayScale
                let format = UIGraphicsImageRendererFormat()
                format.scale = pixelScale
                let renderer = UIGraphicsImageRenderer(size: bounds.size, format: format)
                let image = renderer.image { _ in
                    let origin = CGPoint(x: -bounds.minX, y: -bounds.minY)
                    window.drawHierarchy(in: CGRect(origin: origin, size: window.bounds.size), afterScreenUpdates: true)
                }
                guard let png = image.pngData() else { throw .failed("The screenshot could not be encoded as PNG.") }
                return [
                    "format": "png",
                    "width": JSONValue(Int((bounds.width * pixelScale).rounded())),
                    "height": JSONValue(Int((bounds.height * pixelScale).rounded())),
                    "scale": JSONValue(pixelScale),
                    "data": .string(png.base64EncodedString()),
                ]
            #else
                throw .unsupported("Screenshots are only available on iOS, iPadOS, and visionOS.")
            #endif
        }

        static var screen: JSONValue {
            #if os(visionOS)
                return .null
            #elseif canImport(UIKit)
                guard let screen = keyWindow?.windowScene?.screen else { return .null }
                return [
                    "width": JSONValue(screen.bounds.width), "height": JSONValue(screen.bounds.height), "scale": JSONValue(screen.scale),
                ]
            #elseif canImport(AppKit)
                guard let screen = NSScreen.main else { return .null }
                return [
                    "width": JSONValue(screen.frame.width), "height": JSONValue(screen.frame.height),
                    "scale": JSONValue(screen.backingScaleFactor),
                ]
            #else
                return .null
            #endif
        }

        #if canImport(UIKit)
            private static var keyWindow: UIWindow? {
                UIApplication.shared.connectedScenes.compactMap { $0 as? UIWindowScene }.flatMap(\.windows).first(where: \.isKeyWindow)
            }
        #endif
    }
#endif
