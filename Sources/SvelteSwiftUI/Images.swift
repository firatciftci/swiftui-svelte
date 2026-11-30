import SwiftUI

struct Symbol: View {
    let node: Node

    var body: some View {
        let attributes = node.attributes
        let name = attributes["name"]?.string ?? "questionmark"
        let image = Image(systemName: name, variableValue: attributes["value"]?.number)
        image
            .symbolVariant(Self.variants(attributes["variant"]?.string))
            .ifLet(Self.rendering(attributes["rendering"]?.string)) { $0.symbolRenderingMode($1) }
            .modifier(SymbolPalette(colors: Self.colors(attributes["colors"])))
            .modifier(SymbolEffects(effect: attributes["effect"]?.string, trigger: attributes["trigger"], attributes: attributes))
            .ifLet(attributes["label"]?.string) { $0.accessibilityLabel($1) }
    }

    static func variants(_ value: String?) -> SymbolVariants {
        var variants = SymbolVariants.none
        for token in (value ?? "").split(separator: " ") {
            switch token {
            case "fill": variants = variants.fill
            case "slash": variants = variants.slash
            case "circle": variants = variants.circle
            case "square": variants = variants.square
            case "rectangle": variants = variants.rectangle
            default: continue
            }
        }
        return variants
    }

    static func rendering(_ name: String?) -> SymbolRenderingMode? {
        switch name {
        case "monochrome": .monochrome
        case "hierarchical": .hierarchical
        case "palette": .palette
        case "multicolor": .multicolor
        default: nil
        }
    }

    static func colors(_ value: JSONValue?) -> Array<Color> {
        guard case let .array(items) = value else { return [] }
        return items.compactMap { Palette.color($0.string) }
    }
}

private struct SymbolPalette: ViewModifier {
    let colors: Array<Color>

    func body(content: Content) -> some View {
        switch colors.count {
        case 0: content
        case 1: content.foregroundStyle(colors[0])
        case 2: content.foregroundStyle(colors[0], colors[1])
        default: content.foregroundStyle(colors[0], colors[1], colors[2])
        }
    }
}

enum SymbolAnimation: String {
    case bounce, pulse, variableColor, breathe, rotate, wiggle, scale, appear, disappear

    init?(_ name: String?) {
        guard let name, let animation = Self(rawValue: name) else { return nil }
        self = animation
    }

    func hides(isActive: Bool, hasEntered: Bool) -> Bool {
        self == .appear ? !(isActive && hasEntered) : isActive
    }
}

enum SymbolScope: String {
    case byLayer, wholeSymbol

    init?(_ name: String?) {
        guard let name, let scope = Self(rawValue: name) else { return nil }
        self = scope
    }
}

protocol ScopedSymbolEffect: SymbolEffect {
    var byLayer: Self { get }
    var wholeSymbol: Self { get }
}

extension BounceSymbolEffect: ScopedSymbolEffect {}
extension PulseSymbolEffect: ScopedSymbolEffect {}
extension BreatheSymbolEffect: ScopedSymbolEffect {}
extension RotateSymbolEffect: ScopedSymbolEffect {}
extension WiggleSymbolEffect: ScopedSymbolEffect {}
extension ScaleSymbolEffect: ScopedSymbolEffect {}
extension AppearSymbolEffect: ScopedSymbolEffect {}
extension DisappearSymbolEffect: ScopedSymbolEffect {}

private struct SymbolEffects: ViewModifier {
    let effect: String?
    let trigger: JSONValue?
    let attributes: [String: JSONValue]
    @State private var isScaled = false
    @State private var hasEntered = false

    func body(content: Content) -> some View {
        let isActive = attributes["active"]?.isTrue ?? true
        switch SymbolAnimation(effect) {
        case nil: content
        case let animation? where animation == .appear || animation == .disappear:
            transitional(content, animation, hides: animation.hides(isActive: isActive, hasEntered: hasEntered))
        case let animation?:
            if let trigger { triggered(content, animation, trigger) } else { repeating(content, animation, isActive: isActive) }
        }
    }

    private func scoped<Effect: ScopedSymbolEffect>(_ effect: Effect) -> Effect {
        switch SymbolScope(attributes["effectscope"]?.string) {
        case .byLayer: effect.byLayer
        case .wholeSymbol: effect.wholeSymbol
        case nil: effect
        }
    }

    @ViewBuilder private func transitional(_ content: Content, _ animation: SymbolAnimation, hides: Bool) -> some View {
        Group {
            if animation == .appear {
                content.symbolEffect(scoped(AppearSymbolEffect.appear), isActive: hides)
            } else {
                content.symbolEffect(scoped(DisappearSymbolEffect.disappear), isActive: hides)
            }
        }
        .onAppear { hasEntered = true }
    }

    @ViewBuilder private func triggered(_ content: Content, _ animation: SymbolAnimation, _ trigger: JSONValue) -> some View {
        switch animation {
        case .bounce: content.symbolEffect(scoped(BounceSymbolEffect.bounce), value: trigger)
        case .pulse: content.symbolEffect(scoped(PulseSymbolEffect.pulse), value: trigger)
        case .variableColor: content.symbolEffect(.variableColor, value: trigger)
        case .breathe: content.symbolEffect(scoped(BreatheSymbolEffect.breathe), value: trigger)
        case .rotate: content.symbolEffect(scoped(RotateSymbolEffect.rotate), value: trigger)
        case .wiggle: content.symbolEffect(scoped(WiggleSymbolEffect.wiggle), value: trigger)
        case .scale, .appear, .disappear:
            content
                .symbolEffect(scoped(ScaleSymbolEffect.scale.up), isActive: isScaled)
                .task(id: isScaled) {
                    guard isScaled else { return }
                    try? await Task.sleep(for: .milliseconds(300))
                    isScaled = false
                }
                .onChange(of: trigger) { isScaled = true }
        }
    }

    @ViewBuilder private func repeating(_ content: Content, _ animation: SymbolAnimation, isActive: Bool) -> some View {
        switch animation {
        case .bounce: content.symbolEffect(scoped(BounceSymbolEffect.bounce), isActive: isActive)
        case .pulse: content.symbolEffect(scoped(PulseSymbolEffect.pulse), isActive: isActive)
        case .variableColor: content.symbolEffect(.variableColor, isActive: isActive)
        case .breathe: content.symbolEffect(scoped(BreatheSymbolEffect.breathe), isActive: isActive)
        case .rotate: content.symbolEffect(scoped(RotateSymbolEffect.rotate), isActive: isActive)
        case .wiggle: content.symbolEffect(scoped(WiggleSymbolEffect.wiggle), isActive: isActive)
        case .scale, .appear, .disappear: content.symbolEffect(scoped(ScaleSymbolEffect.scale.up), isActive: isActive)
        }
    }
}

enum BundleImages {
    static func url(_ file: String, in bundle: Bundle = .main) -> URL? {
        guard let url = bundle.resourceURL?.appendingPathComponent(file), FileManager.default.fileExists(atPath: url.path) else {
            return nil
        }
        return url
    }

    static func scale(of url: URL) -> CGFloat {
        let name = url.deletingPathExtension().lastPathComponent
        for scale in [3, 2] where name.hasSuffix("@\(scale)x") { return CGFloat(scale) }
        return 1
    }
}

struct ImageElement: View {
    let node: Node

    var body: some View {
        let attributes = node.attributes
        if let name = attributes["name"]?.string {
            Self.styled(attributes["decorative"]?.isTrue == true ? Image(decorative: name) : Image(name), attributes)
        } else if let url = attributes["file"]?.string.flatMap({ BundleImages.url($0) }) {
            FileImage(url: url, attributes: attributes)
        } else {
            Self.styled(Image(systemName: "photo"), attributes)
        }
    }

    static func styled(_ image: Image, _ attributes: [String: JSONValue]) -> some View {
        let rendered = image.renderingMode(renderingMode(attributes["renderingmode"]?.string))
        return sized(
            interpolation(attributes["interpolation"]?.string).map { rendered.interpolation($0) } ?? rendered,
            fit: attributes["fit"]?.string
        )
        .ifLet(attributes["label"]?.string) { $0.accessibilityLabel($1) }
        .gated(attributes["decorative"]?.isTrue == true) { $0.accessibilityHidden(true) }
    }

    static func image(_ image: CGImage, scale: CGFloat, _ attributes: [String: JSONValue]) -> Image {
        attributes["decorative"]?.isTrue == true
            ? Image(decorative: image, scale: scale) : Image(image, scale: scale, label: Text(attributes["label"]?.string ?? ""))
    }

    @ViewBuilder static func sized(_ image: Image, fit: String?) -> some View {
        switch fit {
        case "fit": image.resizable().scaledToFit()
        case "fill": image.resizable().scaledToFill()
        case "stretch": image.resizable()
        case "tile": image.resizable(resizingMode: .tile)
        default: image
        }
    }

    static func interpolation(_ name: String?) -> Image.Interpolation? {
        switch name {
        case "none": Image.Interpolation.none
        case "low": .low
        case "medium": .medium
        case "high": .high
        default: nil
        }
    }

    static func renderingMode(_ name: String?) -> Image.TemplateRenderingMode? {
        switch name {
        case "original": .original
        case "template": .template
        default: nil
        }
    }
}

struct FileImage: View {
    let url: URL
    let attributes: [String: JSONValue]
    @Environment(\.displayScale) private var displayScale
    @State private var decoded: (request: ImageRequest, image: CGImage)?

    var body: some View {
        let pixels = ImagePipeline.pixels(attributes["downsample"], scale: displayScale)
        let request = ImageRequest(url: url, cache: .memory, pixels: pixels)
        let scale = pixels == nil ? BundleImages.scale(of: url) : displayScale
        Group {
            if let image = decoded?.request == request ? decoded?.image : ImagePipeline.cached(request) {
                ImageElement.styled(ImageElement.image(image, scale: scale, attributes), attributes)
            } else {
                placeholder(scale: scale, pixels: pixels)
            }
        }
        .task(id: request) {
            guard decoded?.request != request, let image = try? await ImagePipeline.load(request) else { return }
            decoded = (request, image)
        }
    }

    @ViewBuilder private func placeholder(scale: CGFloat, pixels: Int?) -> some View {
        let pixelSize = ImagePipeline.pixelSize(of: url) ?? .zero
        let longest = max(pixelSize.width, pixelSize.height, 1)
        let fitted = pixels.map { min(CGFloat($0) / longest, 1) } ?? 1
        let size = CGSize(width: pixelSize.width * fitted / scale, height: pixelSize.height * fitted / scale)
        switch attributes["fit"]?.string {
        case "fit": Color.clear.aspectRatio(size, contentMode: .fit)
        case "fill": Color.clear.aspectRatio(size, contentMode: .fill)
        case "stretch", "tile": Color.clear
        default: Color.clear.frame(width: size.width, height: size.height)
        }
    }
}

struct RemoteImage: View {
    private enum Phase {
        case loading
        case loaded(CGImage)
        case failed(String)
    }

    let node: Node
    @Environment(SvelteRuntime.self) private var runtime
    @Environment(\.displayScale) private var displayScale
    @State private var result: (request: ImageRequest, phase: Phase)?

    static let invalidSource = "The image's src is empty or isn't a full URL, such as https://example.com/photo.png."

    static func url(_ src: JSONValue?, files: NativeFiles = .shared) -> URL? {
        guard let text = src?.string, let url = URL(string: text), url.scheme?.isEmpty == false else { return nil }
        return text.hasPrefix(NativeFiles.objectURLPrefix) ? files.fileURL(forObjectURL: text) ?? url : url
    }

    var body: some View {
        let attributes = node.attributes
        if let url = Self.url(attributes["src"]) {
            let pixels = ImagePipeline.pixels(attributes["downsample"], scale: displayScale)
            let request = ImageRequest(url: url, cache: ImageRequest.Cache(attributes["cache"]) ?? .default, pixels: pixels)
            Group {
                switch phase(of: request) {
                case let .loaded(image):
                    ImageElement.sized(
                        ImageElement.image(image, scale: pixels == nil ? 1 : displayScale, attributes),
                        fit: attributes["fit"]?.string ?? "fit"
                    )
                    .ifLet(attributes["label"]?.string) { $0.accessibilityLabel($1) }
                    .onAppear { runtime.dispatch(node.id, "load") }
                case let .failed(message):
                    failure(message)
                case .loading:
                    if let placeholder = node.attachment("placeholder") {
                        Children(node: placeholder)
                    } else {
                        ProgressView()
                    }
                }
            }
            .task(id: request) { await load(request, animation: MotionCurve(attributes["animation"]).map(\.animation)) }
        } else {
            failure(Self.invalidSource).id(attributes["src"])
        }
    }

    private func phase(of request: ImageRequest) -> Phase {
        if let result, result.request == request { return result.phase }
        return ImagePipeline.cached(request).map(Phase.loaded) ?? .loading
    }

    private func load(_ request: ImageRequest, animation: Animation?) async {
        if case .loaded = phase(of: request) { return }
        let phase: Phase
        do {
            phase = .loaded(try await ImagePipeline.load(request))
        } catch let error as ImageLoadError {
            phase = .failed(error.message)
        } catch {
            guard !Task.isCancelled else { return }
            phase = .failed(error.localizedDescription)
        }
        withAnimation(animation) { result = (request, phase) }
    }

    private func failure(_ message: String) -> some View {
        Group {
            if let failure = node.attachment("failure") {
                Children(node: failure)
            } else {
                Image(systemName: "photo").foregroundStyle(.tertiary)
            }
        }
        .onAppear { runtime.dispatch(node.id, "error", .string(message)) }
    }
}

struct LabelElement: View {
    let node: Node

    var body: some View {
        let attributes = node.attributes
        let label = Label {
            if let title = attributes["title"]?.string {
                Text(title)
            } else {
                Children(node: node)
            }
        } icon: {
            if let icon = node.attachment("icon") {
                Children(node: icon)
            } else if let symbol = attributes["symbol"]?.string {
                Image(systemName: symbol)
            } else if let name = attributes["name"]?.string {
                Image(name)
            }
        }
        switch attributes["variant"]?.string {
        case "titleOnly": label.labelStyle(.titleOnly)
        case "iconOnly": label.labelStyle(.iconOnly)
        case "titleAndIcon": label.labelStyle(.titleAndIcon)
        default: label
        }
    }
}

struct LinkElement: View {
    let node: Node

    var body: some View {
        let title = node.attributes["title"]?.string
        if let url = node.attributes["href"]?.string.flatMap(URL.init(string:)) {
            Link(destination: url) {
                if let title { Text(title) } else { Children(node: node) }
            }
        } else if let title {
            Text(title)
        } else {
            Children(node: node)
        }
    }
}

struct ShareElement: View {
    let node: Node

    var body: some View {
        let attributes = node.attributes
        let item = attributes["item"]?.string ?? ""
        let subject = attributes["subject"]?.string.map { Text($0) }
        let message = attributes["message"]?.string.map { Text($0) }
        let hasLabel = attributes["title"] != nil || !node.renderedChildren.isEmpty
        if let url = URL(string: item), url.scheme != nil {
            if hasLabel {
                ShareLink(item: url, subject: subject, message: message) { label }
            } else {
                ShareLink(item: url, subject: subject, message: message)
            }
        } else if hasLabel {
            ShareLink(item: item, subject: subject, message: message) { label }
        } else {
            ShareLink(item: item, subject: subject, message: message)
        }
    }

    @ViewBuilder private var label: some View {
        if let title = node.attributes["title"]?.string {
            Label(title, systemImage: "square.and.arrow.up")
        } else {
            Children(node: node)
        }
    }
}
