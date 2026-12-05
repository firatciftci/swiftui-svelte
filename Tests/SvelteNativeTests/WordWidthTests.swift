import CoreText
import SwiftUI
import Testing

@testable import SvelteNative

nonisolated private final class Sizes: @unchecked Sendable {
    var ideal: Array<CGSize> = []
    var fitted: Array<CGSize> = []
}

private struct Probe: Layout {
    let widths: Array<CGFloat>
    let sizes: Sizes

    func sizeThatFits(proposal _: ProposedViewSize, subviews: Subviews, cache _: inout Void) -> CGSize {
        sizes.ideal = subviews.map { $0.sizeThatFits(.unspecified) }
        sizes.fitted = zip(subviews, widths).map { $0.sizeThatFits(ProposedViewSize(width: $1, height: nil)) }
        return CGSize(width: 10, height: 10)
    }

    func placeSubviews(in bounds: CGRect, proposal _: ProposedViewSize, subviews: Subviews, cache _: inout Void) {
        for subview in subviews { subview.place(at: bounds.origin, proposal: .unspecified) }
    }
}

@MainActor
struct WordWidthTests {
    private let words = ["meaning", "Entry", "wrap.", "Changed!", "a", "WWWWW", "ffi", "café", "naïve", "日本語", "👍🏽", "1234567890"]
    private let fonts: Array<(String, Font)> = [
        ("body", .body), ("headline", .headline), ("caption", .caption), ("title", .title),
        ("Georgia", .custom("Georgia", size: 15, relativeTo: .body)), ("Menlo", .custom("Menlo", fixedSize: 13)),
    ]

    @available(iOS 26, macOS 26, visionOS 26, *)
    @Test func coreTextWordWidthsMatchTextAndFitOnOneLine() {
        var mismatches: Array<String> = []
        for scale in [CGFloat(2), 3] {
            for size in [DynamicTypeSize.large, .xxxLarge, .accessibility2] {
                for weight in [LegibilityWeight.regular, .bold] {
                    for (name, font) in fonts {
                        var environment = EnvironmentValues()
                        environment.displayScale = scale
                        environment.dynamicTypeSize = size
                        environment.legibilityWeight = weight
                        let ctFont = font.resolve(in: environment.fontResolutionContext).ctFont
                        let widths = words.map { WordWidth.of($0, font: ctFont, scale: scale) }
                        let sizes = Sizes()
                        let host = HostedView(
                            Probe(widths: widths, sizes: sizes) {
                                ForEach(words, id: \.self) { Text(verbatim: $0).font(font) }
                            }
                            .environment(\.displayScale, scale).environment(\.dynamicTypeSize, size)
                            .environment(\.legibilityWeight, weight))
                        host.layout()
                        host.close()
                        for (index, word) in words.enumerated() where sizes.ideal.count == words.count {
                            let ideal = sizes.ideal[index]
                            if abs(ideal.width - widths[index]) > 0.001 || sizes.fitted[index] != ideal {
                                mismatches.append("\(name) \(scale)x \(size) \(weight) \(word): \(ideal) vs \(widths[index])")
                            }
                        }
                        #expect(sizes.ideal.count == words.count)
                    }
                }
            }
        }
        #expect(mismatches.isEmpty, "\(mismatches.prefix(20).joined(separator: "; "))")
    }
}
