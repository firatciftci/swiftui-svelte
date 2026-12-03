import SwiftUI

struct Symbol: View {
    let node: Node

    var body: some View {
        AnyView(symbol)
    }

    private var symbol: any View {
        let attributes = node.attributes
        if let icon = attributes["vector"]?.string.flatMap(VectorIcon.decode) {
            let view = VectorIconView(
                icon: icon, size: attributes["size"]?.number.map { CGFloat($0) }, strokeWidth: attributes["strokewidth"]?.number)
            if let label = attributes["label"]?.string { return Self.labeled(view, label) }
            return view.accessibilityHidden(true)
        }
        guard let name = attributes["name"]?.string ?? (node.renderedChildren.isEmpty ? "questionmark" : nil) else {
            return Children(node: node)
        }
        var view: any View = Image(systemName: name, variableValue: attributes["value"]?.number)
            .symbolVariant(Self.variants(attributes["variant"]?.string))
        if let rendering = Self.rendering(attributes["rendering"]?.string) { view = view.symbolRenderingMode(rendering) }
        let colors = Self.colors(attributes["colors"])
        switch colors.count {
        case 0: break
        case 1: view = view.foregroundStyle(colors[0])
        case 2: view = view.foregroundStyle(colors[0], colors[1])
        default: view = view.foregroundStyle(colors[0], colors[1], colors[2])
        }
        let effect = attributes["effect"]?.string
        if SymbolAnimation(effect) != nil {
            view = view.applying(SymbolEffects(effect: effect, trigger: attributes["trigger"], attributes: attributes))
        }
        if let size = attributes["size"]?.number { view = view.font(.system(size: CGFloat(size))) }
        if let label = attributes["label"]?.string { view = Self.labeled(view, label) }
        return view
    }

    private static func labeled(_ view: some View, _ label: String) -> any View {
        view.accessibilityLabel(label)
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
        guard !file.isEmpty, let url = bundle.resourceURL?.appendingPathComponent(file) else { return nil }
        var isDirectory: ObjCBool = false
        guard FileManager.default.fileExists(atPath: url.path, isDirectory: &isDirectory), !isDirectory.boolValue else { return nil }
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
        if let name = Self.assetName(attributes["src"]) {
            Self.styled(Image(name), attributes)
        } else if RemoteImage.url(attributes["src"]) != nil {
            RemoteImage(node: node)
        } else if let url = attributes["src"]?.string.flatMap({ BundleImages.url($0) }) {
            FileImage(url: url, attributes: attributes)
        } else if attributes["src"] != nil {
            RemoteImage(node: node)
        } else {
            Self.styled(Image(systemName: "photo"), attributes)
        }
    }

    static func assetName(_ src: JSONValue?) -> String? {
        guard let src = src?.string, src.hasPrefix(assetScheme), src.count > assetScheme.count else { return nil }
        return String(src.dropFirst(assetScheme.count))
    }

    private static let assetScheme = "asset:"

    static func styled(_ image: Image, _ attributes: [String: JSONValue], fit: String? = nil) -> some View {
        let rendered = image.renderingMode(renderingMode(attributes["renderingmode"]?.string))
        return described(
            sized(
                interpolation(attributes["interpolation"]?.string).map { rendered.interpolation($0) } ?? rendered,
                fit: fit ?? attributes["fit"]?.string),
            attributes
        )
    }

    static func described(_ image: some View, _ attributes: [String: JSONValue]) -> some View {
        image
            .ifLet(attributes["alt"]?.string) { $0.accessibilityLabel($1) }
            .gated(isDecorative(attributes)) { $0.accessibilityHidden(true) }
    }

    static func isDecorative(_ attributes: [String: JSONValue]) -> Bool {
        attributes["alt"]?.string?.isEmpty == true
    }

    static func image(_ image: CGImage, scale: CGFloat, _ attributes: [String: JSONValue]) -> Image {
        isDecorative(attributes)
            ? Image(decorative: image, scale: scale) : Image(image, scale: scale, label: Text(attributes["alt"]?.string ?? ""))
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

    private var isFramed: Bool { attributes["width"] != nil && attributes["height"] != nil }

    var body: some View {
        let pixels = ImagePipeline.pixels(attributes["downsample"], scale: displayScale)
        let request = ImageRequest(url: url, cache: .memory, pixels: pixels)
        let scale = pixels == nil ? BundleImages.scale(of: url) : displayScale
        Group {
            if let image = decoded?.request == request ? decoded?.image : ImagePipeline.cached(request) {
                ImageElement.styled(
                    ImageElement.image(image, scale: scale, attributes), attributes,
                    fit: attributes["fit"]?.string ?? (isFramed ? "fit" : nil)
                )
                .gated(isFramed) { $0.clipped() }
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
            LoadTiming(lazy: attributes["loading"]?.string == "lazy") {
                Group {
                    switch phase(of: request) {
                    case let .loaded(image):
                        ImageElement.described(
                            ImageElement.sized(
                                ImageElement.image(image, scale: pixels == nil ? 1 : displayScale, attributes),
                                fit: attributes["fit"]?.string ?? "fit"),
                            attributes
                        )
                        .onAppear { report(request, "load") }
                    case let .failed(message):
                        failure(message, for: request)
                    case .loading:
                        ProgressView()
                    }
                }
                .task(id: request) { await load(request, animation: MotionCurve(attributes["animation"]).map(\.animation)) }
            }
        } else {
            failure(Self.invalidSource, for: AnyHashable(attributes["src"]))
                .id(attributes["src"])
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

    private func report(_ request: AnyHashable, _ event: String, _ payload: JSONValue = .null) {
        guard node.reportedRequest != request else { return }
        node.reportedRequest = request
        runtime.dispatch(node.id, event, payload)
    }

    private func failure(_ message: String, for request: AnyHashable) -> some View {
        ImageElement.described(Image(systemName: "photo").foregroundStyle(.tertiary), node.attributes)
            .onAppear { report(request, "error", .string(message)) }
    }
}

struct LabelElement: View {
    let node: Node

    var body: some View {
        AnyView(
            styled(
                Label {
                    AnyView(title)
                } icon: {
                    AnyView(icon)
                }))
    }

    private var title: any View {
        guard let title = node.attributes["title"]?.string else { return Children(node: node) }
        return Text(title)
    }

    private var icon: any View {
        let attributes = node.attributes
        if let icon = node.attachment("sn-icon") { return NodeView(node: icon) }
        if let icon = attributes["vector"]?.string.flatMap(VectorIcon.decode) {
            return VectorIconView(icon: icon, size: nil, strokeWidth: nil)
        }
        if let name = attributes["name"]?.string { return Image(systemName: name) }
        if let name = ImageElement.assetName(attributes["src"]) { return Image(name) }
        return EmptyView()
    }

    private func styled(_ label: some View) -> any View {
        switch node.attributes["variant"]?.string {
        case "titleOnly": label.labelStyle(.titleOnly)
        case "iconOnly": label.labelStyle(.iconOnly)
        case "titleAndIcon": label.labelStyle(.titleAndIcon)
        default: label
        }
    }
}

struct LinkElement: View {
    let node: Node
    @Environment(SvelteRuntime.self) private var runtime

    var body: some View {
        Button {
            runtime.dispatch(node.id, "click")
        } label: {
            Children(node: node)
        }
        .buttonStyle(.borderless)
        .accessibilityRemoveTraits(.isButton)
        .accessibilityAddTraits(.isLink)
    }
}
