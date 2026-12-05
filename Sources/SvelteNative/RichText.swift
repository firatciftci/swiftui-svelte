import SwiftUI

struct TextBase: nonisolated Equatable {
    var font: String?
    var fontName: String?
    var fontFallbacks: Array<String> = []
    var size: Double?
    var design: Font.Design?
    var weight: Font.Weight?
    var isItalic = false
    var tint: Color?
    var color: JSONValue?
    var isCapitalized = false

    func merged(_ attributes: [String: JSONValue]) -> Self {
        var base = self
        let font = attributes["font"]?.string
        let size = attributes["size"]?.number
        if font != nil || size != nil {
            base.font = font ?? base.font
            base.size = size
        }
        base.fontName = attributes["fontname"]?.string ?? base.fontName
        let fallbacks = Styles.names(attributes["fontfallbacks"])
        if !fallbacks.isEmpty { base.fontFallbacks = fallbacks }
        base.design = Styles.design(attributes["design"]?.string) ?? base.design
        base.weight = Styles.weight(attributes["weight"]?.string) ?? base.weight
        base.isItalic = attributes["italic"].map(\.isTrue) ?? base.isItalic
        base.tint = Palette.color(attributes["tint"]?.string) ?? base.tint
        if let color = attributes["color"], color != .null { base.color = color }
        if let textCase = attributes["textcase"]?.string { base.isCapitalized = textCase == "capitalize" }
        return base
    }
}

extension EnvironmentValues {
    @Entry var textBase = TextBase()
}

struct Span {
    var font: String?
    var fontName: String?
    var fontFallbacks: Array<String> = []
    var size: Double?
    var design: Font.Design?
    var hasFont = false
    var weight: Font.Weight?
    var isItalic = false
    var color: Color?
    var background: Color?
    var isUnderlined = false
    var underlinePattern: Text.LineStyle.Pattern?
    var underlineColor: Color?
    var isMonospacedDigit = false
    var baselineOffset: Double?
    var isStruckThrough = false
    var tracking: Double?
    var link: URL?
    var language: String?
    var tapTarget: Int?
    var hoverTarget: Int?
    let dynamicTypeSize: DynamicTypeSize

    init(root attributes: [String: JSONValue], base: TextBase = TextBase(), dynamicTypeSize: DynamicTypeSize) {
        self.dynamicTypeSize = dynamicTypeSize
        let inherited = base.merged(attributes)
        font = inherited.font
        fontName = inherited.fontName
        fontFallbacks = inherited.fontFallbacks
        size = inherited.size
        design = inherited.design
        tracking = attributes["tracking"]?.number
        language = attributes["lang"]?.string
        apply(decorations: attributes)
    }

    func merged(_ attributes: [String: JSONValue]) -> Self {
        var span = self
        let font = attributes["font"]?.string
        let fontName = attributes["fontname"]?.string
        let size = attributes["size"]?.number
        span.fontName = fontName ?? span.fontName
        let fallbacks = Styles.names(attributes["fontfallbacks"])
        if !fallbacks.isEmpty { span.fontFallbacks = fallbacks }
        if font != nil || size != nil {
            span.font = font ?? span.font
            span.size = size
            span.hasFont = true
        }
        if fontName != nil || !fallbacks.isEmpty { span.hasFont = true }
        if let design = Styles.design(attributes["design"]?.string) {
            span.design = design
            span.hasFont = true
        }
        span.weight = Styles.weight(attributes["weight"]?.string) ?? weight
        span.color = Palette.color(attributes["color"]?.string) ?? color
        span.background = Palette.color(attributes["background"]?.string) ?? background
        span.tracking = attributes["tracking"]?.number ?? tracking
        span.language = attributes["lang"]?.string ?? span.language
        span.apply(decorations: attributes)
        return span
    }

    private mutating func apply(decorations attributes: [String: JSONValue]) {
        if let italic = attributes["italic"] { isItalic = italic.isTrue }
        if let underline = attributes["underline"] { isUnderlined = underline.isTrue }
        if let pattern = attributes["underlinestyle"]?.string { underlinePattern = Self.pattern(pattern) }
        if let color = Palette.color(attributes["underlinecolor"]?.string) { underlineColor = color }
        if let monospaced = attributes["monospaceddigit"] { isMonospacedDigit = monospaced.isTrue }
        if let baseline = attributes["baselineoffset"]?.number { baselineOffset = baseline }
        if let strikethrough = attributes["strikethrough"] { isStruckThrough = strikethrough.isTrue }
    }

    private static func pattern(_ name: String) -> Text.LineStyle.Pattern? {
        switch name {
        case "solid": .solid
        case "dotted": .dot
        case "dashed": .dash
        default: nil
        }
    }

    private var resolvedFont: Font {
        if let fontName {
            return Fonts.custom(fontName, size: size, style: font, fallbacks: fontFallbacks, dynamicTypeSize: dynamicTypeSize)
        }
        if let size { return .system(size: size, design: design) }
        let style = font.flatMap(TextStyle.init(rawValue:)) ?? .body
        if let design { return .system(style.style, design: design) }
        return style.font
    }

    var container: AttributeContainer {
        var container = AttributeContainer()
        var intent: InlinePresentationIntent = []
        if hasFont || (isMonospacedDigit && (fontName != nil || size != nil || font != nil)) || (weight != nil && weight != .bold) {
            var resolved = resolvedFont
            if let weight { resolved = resolved.weight(weight) }
            if isItalic { resolved = resolved.italic() }
            if isMonospacedDigit { resolved = resolved.monospacedDigit() }
            container.swiftUI.font = resolved
        } else {
            if weight == .bold { intent.insert(.stronglyEmphasized) }
            if isItalic { intent.insert(.emphasized) }
        }
        if !intent.isEmpty { container.inlinePresentationIntent = intent }
        if let color { container.swiftUI.foregroundColor = color }
        if let background { container.swiftUI.backgroundColor = background }
        if isUnderlined { container.swiftUI.underlineStyle = Text.LineStyle(pattern: underlinePattern ?? .solid, color: underlineColor) }
        if let baselineOffset { container.baselineOffset = baselineOffset }
        if isStruckThrough { container.swiftUI.strikethroughStyle = .single }
        if let tracking { container.swiftUI.tracking = tracking }
        if let link { container.link = link }
        if let language, !language.isEmpty { container.languageIdentifier = language }
        if let tapTarget { container[SpanTapKey.self] = tapTarget }
        if let hoverTarget { container[SpanHoverKey.self] = hoverTarget }
        return container
    }
}

enum Links {
    private static let scheme = "sveltenative-node"

    static func url(for id: Int) -> URL? {
        URL(string: "\(scheme):\(id)")
    }

    static func node(in url: URL) -> Int? {
        guard url.scheme == scheme else { return nil }
        return Int(url.absoluteString.dropFirst(scheme.count + 1))
    }
}

struct TextView: View {
    let node: Node
    @Environment(\.textBase) private var base
    @Environment(\.dynamicTypeSize) private var dynamicTypeSize
    @Environment(SvelteRuntime.self) private var runtime: SvelteRuntime?

    var body: some View {
        AnyView(text)
            .environment(
                \.openURL,
                OpenURLAction { url in
                    guard let id = Links.node(in: url), let runtime else { return .systemAction }
                    runtime.dispatch(id, "click")
                    return .handled
                })
    }

    private var text: any View {
        let attributes = node.attributes
        let alignment = Self.alignment(attributes["alignment"]?.string)
        let spans = Styles.interactiveSpans(node.children)
        let reveal = TextReveal(attributes["textreveal"])
        var text = Styles.text(
            node, base: base.merged(Markup.implied(node.name)), dynamicTypeSize: dynamicTypeSize, words: reveal?.unit == .word)
        if attributes["monospaceddigit"]?.isTrue == true { text = text.monospacedDigit() }
        var view: any View = text.lineLimit(attributes["lines"]?.integer).multilineTextAlignment(alignment)
        if let spacing = attributes["linespacing"]?.number { view = view.lineSpacing(spacing) }
        if let mode = Styles.truncationMode(attributes["truncation"]?.string) { view = view.truncationMode(mode) }
        if let scale = attributes["minscale"]?.number { view = view.minimumScaleFactor(scale) }
        if attributes["selectable"]?.isTrue == true { view = view.textSelection(.enabled) }
        if attributes["balanced"]?.isTrue == true { view = Self.balanced(view, alignment) }
        if let level = Markup.heading(node.name) { view = Self.heading(view, level) }
        if !spans.isEmpty {
            view = view.applying(SpanEvents(spans: spans, reveal: reveal))
        } else if let reveal {
            view = view.textRenderer(TextDrawing(reveal: reveal))
        }
        return view
    }

    private static func balanced(_ view: some View, _ alignment: TextAlignment) -> any View {
        BalancedLayout(alignment: alignment) { view }
    }

    private static func heading(_ view: some View, _ level: AccessibilityHeadingLevel) -> any View {
        view.accessibilityAddTraits(.isHeader).accessibilityHeading(level)
    }

    private static func alignment(_ name: String?) -> TextAlignment {
        switch name {
        case "center": .center
        case "trailing": .trailing
        default: .leading
        }
    }
}

struct BalancedLayout: Layout {
    struct Balance {
        let limit: CGFloat?
        let width: CGFloat
    }

    private static let precision: CGFloat = 0.5

    let alignment: TextAlignment

    func makeCache(subviews _: Layout.Subviews) -> Balance? { nil }

    func sizeThatFits(proposal: ProposedViewSize, subviews: Layout.Subviews, cache: inout Balance?) -> CGSize {
        guard let text = subviews.first else { return .zero }
        let width = Self.width(of: text, within: proposal.width, cache: &cache)
        let size = text.sizeThatFits(ProposedViewSize(width: width, height: nil))
        return CGSize(width: proposal.width ?? size.width, height: size.height)
    }

    func placeSubviews(in bounds: CGRect, proposal _: ProposedViewSize, subviews: Layout.Subviews, cache: inout Balance?) {
        guard let text = subviews.first else { return }
        let width = Self.width(of: text, within: bounds.width, cache: &cache)
        let proposal = ProposedViewSize(width: width, height: nil)
        let (x, anchor): (CGFloat, UnitPoint) =
            switch alignment {
            case .leading: (bounds.minX, .topLeading)
            case .center: (bounds.midX, .top)
            case .trailing: (bounds.maxX, .topTrailing)
            }
        text.place(at: CGPoint(x: x, y: bounds.minY), anchor: anchor, proposal: proposal)
    }

    private static func width(of text: LayoutSubview, within limit: CGFloat?, cache: inout Balance?) -> CGFloat {
        if let cache, cache.limit == limit { return cache.width }
        let natural = text.sizeThatFits(ProposedViewSize(width: limit, height: nil))
        let width = balancedWidth(of: natural) { text.sizeThatFits(ProposedViewSize(width: $0, height: nil)) }
        cache = Balance(limit: limit, width: width)
        return width
    }

    static func balancedWidth(of natural: CGSize, measuring: (CGFloat) -> CGSize) -> CGFloat {
        guard natural.width.isFinite else { return natural.width }
        var narrowest: CGFloat = 0
        var widest = natural.width
        for _ in 0..<32 {
            guard widest - narrowest > precision else { break }
            let middle = (narrowest + widest) / 2
            if measuring(middle).height <= natural.height {
                widest = middle
            } else {
                narrowest = middle
            }
        }
        return widest
    }
}

extension Styles {
    private static let spanAttributes = [
        "tracking", "italic", "underline", "underlinestyle", "underlinecolor", "monospaceddigit", "baselineoffset",
        "strikethrough",
    ]

    @MainActor static func text(
        _ node: Node, base: TextBase = TextBase(), dynamicTypeSize: DynamicTypeSize, words: Bool = false
    ) -> Text {
        if let plain = plainText(node) {
            let shown = base.merged(node.attributes).isCapitalized ? capitalized(plain) : plain
            return words ? spanText(markingWords(AttributedString(shown))) : Text(shown)
        }
        let string = attributedString(node, base: base, dynamicTypeSize: dynamicTypeSize)
        return spanText(words ? markingWords(string) : string)
    }

    static func capitalized(_ text: String) -> String {
        var isWordStart = true
        return capitalized(text, isWordStart: &isWordStart)
    }

    private static func capitalized(_ text: some Sequence<Character>, isWordStart: inout Bool) -> String {
        var result = ""
        for character in text {
            result += isWordStart ? character.uppercased() : String(character)
            isWordStart = character.isWhitespace
        }
        return result
    }

    private static func capitalized(_ string: AttributedString) -> AttributedString {
        var result = AttributedString()
        var isWordStart = true
        for run in string.runs {
            result.append(
                AttributedString(capitalized(string[run.range].characters, isWordStart: &isWordStart), attributes: run.attributes))
        }
        return result
    }

    static func isPlain(_ node: Node) -> Bool {
        let attributes = node.attributes
        let isMarkdown =
            switch attributes["markdown"] {
            case let .string(source) where !source.isEmpty && source != "false": true
            case let value?: value.isTrue
            case nil: false
            }
        return !isMarkdown && !spanAttributes.contains { (attributes[$0] ?? .null) != .null }
            && !node.children.contains { $0.kind == .element && Markup.inline.contains($0.name) }
    }

    static func plainText(_ node: Node) -> String? {
        guard isPlain(node) else { return nil }
        let whitespace = Whitespace(node.attributes["whitespace"]?.string)
        var isAfterSpace = true
        var result = ""
        for child in node.children where child.kind == .text {
            result += whitespace.collapse(child.text, isAfterSpace: &isAfterSpace)
        }
        if whitespace != .pre, result.last == " " { result.removeLast() }
        return result
    }

    static func attributedString(
        _ node: Node, base: TextBase = TextBase(), dynamicTypeSize: DynamicTypeSize
    ) -> AttributedString {
        let string = uncased(node, base: base, dynamicTypeSize: dynamicTypeSize)
        return base.merged(node.attributes).isCapitalized ? capitalized(string) : string
    }

    private static func uncased(_ node: Node, base: TextBase, dynamicTypeSize: DynamicTypeSize) -> AttributedString {
        let span = Span(root: node.attributes, base: base, dynamicTypeSize: dynamicTypeSize)
        let whitespace = Whitespace(node.attributes["whitespace"]?.string)
        guard let source = markdown(node) else { return flow(node.children, span, whitespace: whitespace) }
        var parsed =
            (try? AttributedString(
                markdown: whitespace.collapsed(source), options: .init(interpretedSyntax: .inlineOnlyPreservingWhitespace)))
            ?? AttributedString(whitespace.collapsed(source))
        parsed.mergeAttributes(span.container, mergePolicy: .keepCurrent)
        return parsed
    }

    private static func markdown(_ node: Node) -> String? {
        switch node.attributes["markdown"] {
        case let .string(source) where !source.isEmpty && source != "false": source
        case let value? where value.isTrue: node.children.filter { $0.kind == .text }.map(\.text).joined()
        default: nil
        }
    }

    static func flow(_ children: Array<Node>, _ span: Span, whitespace: Whitespace) -> AttributedString {
        var isAfterSpace = true
        var result = runs(children, span, whitespace: whitespace, isAfterSpace: &isAfterSpace)
        if whitespace == .pre {
            while result.characters.last?.isNewline == true { result.characters.removeLast() }
        } else if result.characters.last == " " {
            result.characters.removeLast()
        }
        return result
    }

    private static func runs(
        _ children: Array<Node>, _ span: Span, whitespace: Whitespace, isAfterSpace: inout Bool
    ) -> AttributedString {
        var result = AttributedString()
        for child in children {
            switch child.kind {
            case .text:
                result.append(AttributedString(whitespace.collapse(child.text, isAfterSpace: &isAfterSpace), attributes: span.container))
            case .element where child.name == "br":
                result.append(AttributedString("\n", attributes: span.container))
                isAfterSpace = true
            case .element where Markup.inline.contains(child.name):
                let attributes = Markup.attributes(of: child)
                let nested = attributes["whitespace"].map { Whitespace($0.string) } ?? whitespace
                var inner = span.merged(attributes)
                if child.name == "a" { inner.link = Links.url(for: child.id) }
                if child.listens(to: "tap") { inner.tapTarget = child.id }
                if child.listens(to: "hover") { inner.hoverTarget = child.id }
                result.append(runs(child.children, inner, whitespace: nested, isAfterSpace: &isAfterSpace))
            case .element, .fragment:
                continue
            }
        }
        return result
    }
}

enum Whitespace {
    case normal
    case preLine
    case pre

    init(_ name: String?) {
        switch name {
        case "pre": self = .pre
        case "pre-line": self = .preLine
        default: self = .normal
        }
    }

    func collapsed(_ text: String) -> String {
        var isAfterSpace = true
        let collapsed = collapse(text, isAfterSpace: &isAfterSpace)
        return self == .pre || !collapsed.hasSuffix(" ") ? collapsed : String(collapsed.dropLast())
    }

    func collapse(_ text: String, isAfterSpace: inout Bool) -> String {
        guard self != .pre else { return text }
        var result = ""
        for character in text {
            if self == .preLine, character.isNewline {
                if result.last == " " { result.removeLast() }
                result.append("\n")
                isAfterSpace = true
            } else if character.isWhitespace {
                if !isAfterSpace { result.append(" ") }
                isAfterSpace = true
            } else {
                result.append(character)
                isAfterSpace = false
            }
        }
        return result
    }
}
