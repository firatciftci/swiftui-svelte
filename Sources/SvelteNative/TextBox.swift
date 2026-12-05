import CoreText
import SwiftUI

extension EnvironmentValues {
    @Entry var hasContainerFont = false
}

struct TextBox: ViewModifier {
    let node: Node
    @Environment(\.self) private var environment

    func body(content: Content) -> some View {
        if #available(iOS 26, macOS 26, visionOS 26, *), let minContentWidth {
            FitTextLayout(minContentWidth: minContentWidth) { content }
        } else {
            HiddenWordsLayout {
                content
                MinContentText(node: node)
            }
        }
    }

    @available(iOS 26, macOS 26, visionOS 26, *)
    private var minContentWidth: (@MainActor (CGFloat) -> CGFloat)? {
        let base = environment.textBase
        guard environment.textCase == nil, base.weight == nil, base.design == nil, !base.isItalic, !base.isCapitalized,
            base.fontFallbacks.isEmpty, environment.font != nil || !environment.hasContainerFont,
            node.attributes["whitespace"] == nil, Styles.isPlain(node)
        else { return nil }
        let environment = environment
        let node = node
        return { width in
            guard let text = Styles.plainText(node) else { return 0 }
            let words = text.split(whereSeparator: \.isWhitespace)
            let font = (environment.font ?? .body).resolve(in: environment.fontResolutionContext).ctFont
            var longest = 0
            for word in words { longest = max(longest, word.utf16.count) }
            if CGFloat(longest) * CTFontGetSize(font) * 1.5 <= width { return 0 }
            return WordWidth.longest(of: words, font: font, scale: environment.displayScale)
        }
    }
}

struct MinContentText: View {
    let node: Node
    @Environment(\.textBase) private var base
    @Environment(\.dynamicTypeSize) private var dynamicTypeSize

    static func isStyled(_ node: Node) -> Bool {
        MinContentWords.blocks.contains(node.name) && !Styles.isPlain(node)
    }

    var body: some View {
        let string = Styles.attributedString(node, base: base.merged(Markup.implied(node.name)), dynamicTypeSize: dynamicTypeSize)
        var words = AttributedString()
        for run in string.runs {
            let characters = string[run.range].characters.map { $0.isWhitespace ? "\n" : $0 }
            words.append(AttributedString(String(characters), attributes: run.attributes))
        }
        return Text(words).fixedSize().hidden()
    }
}

enum WordWidth {
    static func longest(of words: Array<Substring>, font: CTFont, scale: CGFloat) -> CGFloat {
        var longest: CGFloat = 0
        for word in words { longest = max(longest, of(String(word), font: font, scale: scale)) }
        return longest
    }

    static func of(_ word: String, font: CTFont, scale: CGFloat) -> CGFloat {
        let line = CTLineCreateWithAttributedString(NSAttributedString(string: word, attributes: [.font: font]))
        return (CGFloat(CTLineGetTypographicBounds(line, nil, nil, nil)) * scale).rounded(.up) / scale
    }
}

struct FitTextLayout: Layout {
    let minContentWidth: @MainActor (CGFloat) -> CGFloat

    func sizeThatFits(proposal: ProposedViewSize, subviews: Subviews, cache _: inout Void) -> CGSize {
        guard let text = subviews.first else { return .zero }
        let ideal = text.sizeThatFits(.unspecified)
        guard let width = proposal.width, width < ideal.width else { return ideal }
        let fitted = max(onMain { minContentWidth(width) } ?? 0, width)
        return CGSize(width: fitted, height: text.sizeThatFits(ProposedViewSize(width: fitted, height: nil)).height)
    }

    func placeSubviews(in bounds: CGRect, proposal _: ProposedViewSize, subviews: Subviews, cache _: inout Void) {
        guard let text = subviews.first else { return }
        let isFitting = bounds.width >= text.sizeThatFits(.unspecified).width
        text.place(
            at: bounds.origin, anchor: .topLeading,
            proposal: isFitting ? .unspecified : ProposedViewSize(width: bounds.width, height: nil))
    }
}

struct HiddenWordsLayout: Layout {
    func sizeThatFits(proposal: ProposedViewSize, subviews: Subviews, cache _: inout Void) -> CGSize {
        guard let content = subviews.first else { return .zero }
        let ideal = content.sizeThatFits(.unspecified)
        guard let width = proposal.width, width < ideal.width else { return ideal }
        let fitted = max(subviews.dropFirst().first?.sizeThatFits(.unspecified).width ?? 0, width)
        return CGSize(width: fitted, height: content.sizeThatFits(ProposedViewSize(width: fitted, height: nil)).height)
    }

    func placeSubviews(in bounds: CGRect, proposal _: ProposedViewSize, subviews: Subviews, cache _: inout Void) {
        for subview in subviews {
            subview.place(at: bounds.origin, anchor: .topLeading, proposal: ProposedViewSize(width: bounds.width, height: nil))
        }
    }
}
