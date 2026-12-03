import SwiftUI

nonisolated enum Theme {
    static let colorBrand500 = color(0x499E_56FF)
    static let colorBrand600 = color(0x3881_44FF)
    static let colorBrand700 = color(0x2964_32FF)
    static let textSmLineHeight: CGFloat = 1.4286
    static let textXsLineHeight: CGFloat = 1.3333

    private static func color(_ light: UInt32, dark: UInt32? = nil) -> Color {
        guard let dark else { return rgba(light) }
        #if canImport(UIKit)
            return Color(UIColor { $0.userInterfaceStyle == .dark ? UIColor(rgba(dark)) : UIColor(rgba(light)) })
        #else
            return Color(
                NSColor(name: nil) { $0.bestMatch(from: [.darkAqua, .aqua]) == .darkAqua ? NSColor(rgba(dark)) : NSColor(rgba(light)) })
        #endif
    }

    private static func rgba(_ value: UInt32) -> Color {
        Color(
            .sRGB, red: Double(value >> 24 & 0xFF) / 255, green: Double(value >> 16 & 0xFF) / 255,
            blue: Double(value >> 8 & 0xFF) / 255, opacity: Double(value & 0xFF) / 255)
    }
}
