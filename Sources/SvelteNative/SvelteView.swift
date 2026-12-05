import SwiftUI

typealias ActionBody = @MainActor (JSONValue) throws -> Void

nonisolated public struct SvelteAction: Sendable {
    let name: String
    let body: ActionBody

    public init(_ name: String, _ body: @escaping @MainActor () -> Void) {
        self.name = name
        self.body = { _ in body() }
    }

    public init<Payload: Decodable>(_ name: String, _ body: @escaping @MainActor (Payload) -> Void) {
        self.name = name
        self.body = { value in body(try value.decode(Payload.self)) }
    }
}

public struct SvelteView: View {
    @State private var owner = RuntimeOwner()
    @Environment(\.nativeRegistrations) private var registrations
    private let runtime: RuntimeSource
    private let component: String
    private let props: Props
    private let actions: [String: ActionBody]
    var urlHandling = URLHandling.automatic
    var colorSchemeScope = ColorSchemeScope.view
    var sizing = Sizing.fill

    public init(
        source: SvelteSource,
        component: String = "default",
        props: some Encodable = JSONValue.object([:]),
        actions: Array<SvelteAction> = [],
        storage: String? = nil,
        appGroup: String? = nil,
        modules: Array<NativeModule> = [],
        components: Array<NativeComponent> = [],
        onError: (@MainActor (ScriptError) -> Void)? = nil
    ) {
        runtime = .owned(
            RuntimeConfiguration(
                source: source, storage: storage, appGroup: appGroup, modules: modules, components: components, onError: onError))
        self.component = component
        self.props = Props(props)
        self.actions = Self.table(actions)
    }

    public init(
        runtime: SvelteRuntime,
        component: String = "default",
        props: some Encodable = JSONValue.object([:]),
        actions: Array<SvelteAction> = []
    ) {
        self.runtime = .shared(runtime)
        self.component = component
        self.props = Props(props)
        self.actions = Self.table(actions)
    }

    public var body: some View {
        let runtime = owner.runtime(for: runtime, adding: registrations)
        MountedView(
            runtime: runtime, component: component, props: props, actions: actions, urlHandling: urlHandling,
            colorSchemeScope: colorSchemeScope, sizing: sizing
        )
        #if DEBUG
            .modifier(DevtoolsOverrides(state: runtime.devtools))
        #endif
        .id(ObjectIdentifier(runtime))
    }

    nonisolated public enum ColorSchemeScope: Sendable {
        case view
        case window
    }

    public func colorSchemeScope(_ scope: ColorSchemeScope) -> Self {
        var view = self
        view.colorSchemeScope = scope
        return view
    }

    nonisolated public enum Sizing: Sendable {
        case fill
        case content
    }

    public func sizing(_ sizing: Sizing) -> Self {
        var view = self
        view.sizing = sizing
        return view
    }

    static func table(_ actions: Array<SvelteAction>) -> [String: ActionBody] {
        Dictionary(actions.map { ($0.name, $0.body) }) { _, last in last }
    }
}

struct Props: Equatable {
    let json: String
    let problem: String?

    init(_ value: some Encodable) {
        do {
            let data = try BridgeJSON.encoder().encode(value)
            guard data.first == UInt8(ascii: "{"), let json = String(bytes: data, encoding: .utf8) else {
                self.init(
                    json: "{}",
                    problem:
                        "SvelteView's props must encode as a JSON object, like a struct or a dictionary, so the component got no props.")
                return
            }
            self.init(json: json, problem: nil)
        } catch {
            self.init(json: "{}", problem: "SvelteView's props didn't encode, so the component got no props. \(error)")
        }
    }

    private init(json: String, problem: String?) {
        self.json = json
        self.problem = problem
    }
}

private struct MountedView: View {
    let runtime: SvelteRuntime
    let component: String
    let props: Props
    let actions: [String: ActionBody]
    let urlHandling: SvelteView.URLHandling
    let colorSchemeScope: SvelteView.ColorSchemeScope
    let sizing: SvelteView.Sizing
    @State private var session = MountSession()
    @State private var host = HostMetrics()
    @State private var isOverdue = false
    @Environment(\.colorScheme) private var colorScheme
    @Environment(\.colorSchemeContrast) private var contrast
    @Environment(\.accessibilityReduceMotion) private var reduceMotion
    @Environment(\.accessibilityReduceTransparency) private var reduceTransparency
    @Environment(\.accessibilityVoiceOverEnabled) private var voiceOver
    @Environment(\.accessibilitySwitchControlEnabled) private var switchControl
    @Environment(\.accessibilityDifferentiateWithoutColor) private var differentiateWithoutColor
    @Environment(\.accessibilityInvertColors) private var invertColors
    @Environment(\.accessibilityShowButtonShapes) private var buttonShapes
    @Environment(\.legibilityWeight) private var legibilityWeight
    @Environment(\.dynamicTypeSize) private var dynamicTypeSize
    @Environment(\.locale) private var locale
    @Environment(\.timeZone) private var timeZone
    @Environment(\.layoutDirection) private var layoutDirection
    @Environment(\.scenePhase) private var scenePhase
    @Environment(\.displayScale) private var displayScale
    @Environment(\.svelteCustomEnvironment) private var custom
    @Namespace private var transitions
    #if os(iOS) || os(visionOS)
        @Environment(\.horizontalSizeClass) private var horizontalSizeClass
        @Environment(\.verticalSizeClass) private var verticalSizeClass
    #endif

    private func reportProps(_ props: Props) {
        if let problem = props.problem { runtime.store.diagnostics.report(problem, value: component) }
    }

    private static let appLanguage = Bundle.main.preferredLocalizations.first.map { Locale.Language(identifier: $0) }

    var body: some View {
        let box = session.actions.holding(actions)
        let handle = session.handle ?? mount(box)
        let phase = runtime.phase(of: handle.id, isOverdue: isOverdue)
        AnyView(framed(VStack(spacing: 0) { AnyView(content(phase)) }))
            .environment(\.colorScheme, runtime.appearance ?? colorScheme)
            #if !canImport(UIKit)
                .preferredColorScheme(windowAppearance)
            #endif
            #if DEBUG
                .overlay(alignment: .bottom) {
                    if case .mounted = phase, let error = runtime.currentError {
                        ErrorOverlay(error: error, dismiss: runtime.dismissError, reload: runtime.reload)
                    }
                }
                .overlay(alignment: .leading) {
                    if case .mounted = phase, !runtime.diagnostics.isEmpty {
                        DiagnosticTray(diagnostics: runtime.diagnostics, dismiss: runtime.dismissDiagnostics)
                    }
                }
            #endif
            .task(id: runtime.loads) {
                isOverdue = false
                guard runtime.loads > 0 else { return }
                try? await Task.sleep(for: .seconds(2))
                if !Task.isCancelled { isOverdue = true }
            }
            .background {
                Color.clear
                    .onGeometryChange(for: Viewport.self) { [sizing] proxy in
                        Viewport(
                            insets: proxy.safeAreaInsets,
                            size: sizing == .content ? proxy.bounds(of: .scrollView)?.size ?? proxy.size : proxy.size)
                    } action: {
                        host.safeAreaInsets = $0.insets
                        host.viewportSize = $0.size
                    }
                    .ignoresSafeArea(.keyboard)
                Color.clear
                    .onGeometryChange(for: Array<ReservedArea>.self, of: ReservedArea.read) { host.reservedRegions = $0 }
                    .ignoresSafeArea()
                HostObserver(
                    windows: runtime.windows, appearance: windowAppearance, onScheme: { host.systemScheme = $0 },
                    onHinge: { host.hinge = $0 }, onKeyboard: { host.keyboardHeight = $0 })
            }
            .environment(runtime)
            .onOpenURL { offer($0, to: runtime) }
            .onReceive(NotificationCenter.default.publisher(for: URLRouter.opened, object: URLRouter.shared)) {
                if let url = $0.userInfo?["url"] as? URL { offer(url, to: runtime) }
            }
            .onAppear {
                if session.appearance == nil { session.appearance = URLRouter.shared.nextAppearance() }
                for url in URLRouter.shared.listen() { offer(url, to: runtime) }
                runtime.updateEnvironment(environment.dictionary)
            }
            .onChange(of: MountInputs(props: props, actions: box.names, environment: environment)) { old, new in
                if new.props != old.props || new.actions != old.actions {
                    if new.props != old.props { reportProps(new.props) }
                    runtime.update(handle.id, props: new.props.json, actions: box.forwarding)
                }
                if new.environment != old.environment { runtime.updateEnvironment(new.environment.dictionary) }
            }
    }

    private func content(_ phase: MountPhase) -> any View {
        switch phase {
        case let .mounted(root):
            NodeView(node: root)
                .modifier(RotorHost(node: root))
                .environment(\.queryContainers, QueryContainers(viewport: host.viewportSize.width > 0 ? host.viewportSize.width : nil))
                .environment(\.transitionNamespace, transitions)
                .typesettingLanguage(Self.appLanguage ?? Locale.Language(identifier: ""), isEnabled: Self.appLanguage != nil)
                .onAppear { Diagnostics.signposter.emitEvent("Show component", "\(component, privacy: .public)") }
        case .loading: LaunchView()
        default: PhaseNotice(runtime: runtime, component: component, phase: phase)
        }
    }

    private func framed(_ content: some View) -> any View {
        switch sizing {
        case .fill: content.frame(maxWidth: .infinity, maxHeight: .infinity)
        case .content: content.fixedSize(horizontal: false, vertical: true)
        }
    }

    private func mount(_ box: ActionBox) -> MountHandle {
        reportProps(props)
        runtime.updateEnvironment(environment.dictionary)
        let handle = MountHandle(runtime: runtime, id: runtime.mount(component, props: props.json, actions: box.forwarding))
        session.handle = handle
        return handle
    }

    private func offer(_ url: URL, to runtime: SvelteRuntime) {
        let order = session.appearance ?? URLRouter.shared.nextAppearance()
        session.appearance = order
        URLRouter.shared.offer(url, to: runtime, appearance: order, handling: urlHandling)
    }

    private var windowAppearance: ColorScheme? {
        colorSchemeScope == .window ? runtime.appearance : nil
    }

    private var environment: EnvironmentSnapshot {
        var snapshot = EnvironmentSnapshot(
            colorScheme: runtime.appearance ?? colorScheme,
            systemColorScheme: host.systemScheme,
            increaseContrast: contrast == .increased,
            reduceMotion: reduceMotion,
            reduceTransparency: reduceTransparency,
            dynamicTypeSize: dynamicTypeSize,
            locale: locale,
            timeZone: timeZone,
            layoutDirection: layoutDirection,
            scenePhase: scenePhase,
            safeAreaInsets: host.safeAreaInsets,
            keyboardHeight: host.keyboardHeight
        )
        snapshot.reservedRegions = host.reservedRegions.map { $0.moved(by: host.safeAreaInsets) }
        snapshot.hinge = host.hinge
        snapshot.viewportWidth = host.viewportSize.width
        snapshot.viewportHeight = host.viewportSize.height
        snapshot.pixelRatio = displayScale
        snapshot.fontScale = EnvironmentSnapshot.fontScale(of: dynamicTypeSize)
        snapshot.custom = custom
        snapshot.accessibility = AccessibilitySettings(
            voiceOver: voiceOver,
            switchControl: switchControl,
            differentiateWithoutColor: differentiateWithoutColor,
            invertColors: invertColors,
            boldText: legibilityWeight == .bold,
            buttonShapes: buttonShapes
        )
        #if os(iOS) || os(visionOS)
            snapshot.horizontalSizeClass = EnvironmentSnapshot.name(of: horizontalSizeClass)
            snapshot.verticalSizeClass = EnvironmentSnapshot.name(of: verticalSizeClass)
        #endif
        return snapshot
    }
}

private struct MountInputs: Equatable {
    let props: Props
    let actions: Array<String>
    let environment: EnvironmentSnapshot
}

private nonisolated struct Viewport: Equatable {
    let insets: EdgeInsets
    let size: CGSize
}

private struct HostMetrics {
    var safeAreaInsets = EdgeInsets()
    var keyboardHeight = 0.0
    var viewportSize = CGSize.zero
    var reservedRegions: Array<ReservedArea> = []
    var hinge: Hinge?
    var systemScheme = ColorScheme.light
}

private final class MountSession {
    let actions = ActionBox()
    var handle: MountHandle?
    var appearance: Int?
}

private struct PhaseNotice: View {
    let runtime: SvelteRuntime
    let component: String
    let phase: MountPhase

    var body: some View {
        switch phase {
        case let .failed(error):
            ContentUnavailableView {
                Label("This screen couldn't load", systemImage: "exclamationmark.triangle")
            } description: {
                Text(error.message)
            } actions: {
                Button("Reload", action: runtime.reload)
            }
            .accessibilityIdentifier("svelte-failed")
        case .unresponsive:
            ContentUnavailableView {
                Label("The app didn't start", systemImage: "hourglass")
            } description: {
                Text(unresponsiveDescription)
            } actions: {
                Button("Reload", action: runtime.reload)
            }
            .accessibilityIdentifier("svelte-unresponsive")
        default:
            ContentUnavailableView(
                "Version mismatch",
                systemImage: "exclamationmark.triangle",
                description: Text(mismatchDescription)
            )
        }
    }

    private var hostDescription: String {
        "This app's SvelteNative package is version \(SvelteRuntime.version) and uses protocol \(NodeStore.protocolVersion). Install the same release of @sveltenative/core from npm and SvelteNative from Swift Package Manager, then rebuild the bundle."
    }

    private var mismatchDescription: String {
        let bundle =
            if let identity = runtime.bundleIdentity {
                "The JavaScript bundle comes from @sveltenative/core \(identity.version) and uses bridge protocol \(identity.protocolVersion)."
            } else {
                "The JavaScript bundle uses bridge protocol \(runtime.store.bundleProtocolVersion.map(String.init) ?? "none")."
            }
        return "\(bundle) \(hostDescription)"
    }

    private var unresponsiveDescription: String {
        let bundle =
            if let identity = runtime.bundleIdentity {
                "The bundle comes from @sveltenative/core \(identity.version) and uses bridge protocol \(identity.protocolVersion)."
            } else {
                "The bundle doesn't say which @sveltenative/core release built it."
            }
        return
            "The JavaScript bundle didn't show \"\(component)\" within two seconds. \(bundle) This app's SvelteNative package is version \(SvelteRuntime.version) and uses bridge protocol \(NodeStore.protocolVersion). Install the same release of @sveltenative/core from npm and SvelteNative from Swift Package Manager, then rebuild the bundle."
    }
}

private nonisolated struct RuntimeKey: Equatable {
    let source: SvelteSource
    let storage: String?
    let appGroup: String?
    let modules: Array<String>
    let components: Array<String>
}

private struct RuntimeConfiguration {
    let source: SvelteSource
    let storage: String?
    let appGroup: String?
    var modules: Array<NativeModule>
    var components: Array<NativeComponent>
    let onError: (@MainActor (ScriptError) -> Void)?

    var key: RuntimeKey {
        RuntimeKey(
            source: source, storage: storage, appGroup: appGroup, modules: modules.map(\.name), components: components.map(\.name))
    }
}

private enum RuntimeSource {
    case owned(RuntimeConfiguration)
    case shared(SvelteRuntime)
}

private final class RuntimeOwner {
    private var owned: (key: RuntimeKey, runtime: SvelteRuntime)?

    func runtime(for source: RuntimeSource, adding registrations: NativeRegistrations) -> SvelteRuntime {
        switch source {
        case let .shared(runtime):
            owned = nil
            if !registrations.modules.isEmpty || !registrations.components.isEmpty {
                runtime.store.diagnostics.report(
                    "nativeModules and nativeComponents only reach a SvelteView that creates its own runtime. Pass them to SvelteRuntime instead."
                )
            }
            return runtime
        case var .owned(configuration):
            configuration.modules = registrations.modules + configuration.modules
            configuration.components = registrations.components + configuration.components
            let key = configuration.key
            if let owned, owned.key == key {
                owned.runtime.onError = configuration.onError
                return owned.runtime
            }
            let runtime = SvelteRuntime(
                source: configuration.source, storage: configuration.storage, appGroup: configuration.appGroup,
                modules: configuration.modules,
                components: configuration.components, onError: configuration.onError)
            owned = (key, runtime)
            return runtime
        }
    }
}

final class ActionBox {
    var actions: [String: ActionBody] = [:]

    var names: Array<String> { actions.keys.sorted() }

    func holding(_ actions: [String: ActionBody]) -> ActionBox {
        self.actions = actions
        return self
    }

    var forwarding: [String: ActionBody] {
        var forwarding: [String: ActionBody] = [:]
        for name in actions.keys {
            forwarding[name] = { [weak self] value in try self?.actions[name]?(value) }
        }
        return forwarding
    }
}

private final class MountHandle {
    let runtime: SvelteRuntime
    let id: Int

    init(runtime: SvelteRuntime, id: Int) {
        self.runtime = runtime
        self.id = id
    }

    deinit {
        let runtime = runtime
        let id = id
        Task { @MainActor in runtime.unmount(id) }
    }
}

#if DEBUG
    private struct DiagnosticTray: View {
        let diagnostics: Array<Diagnostic>
        let dismiss: () -> Void
        @State private var isExpanded = false

        var body: some View {
            if isExpanded {
                list
            } else {
                Button {
                    withAnimation(.snappy) { isExpanded = true }
                } label: {
                    VStack(spacing: 4) {
                        Image(systemName: "exclamationmark.triangle.fill")
                        Text(diagnostics.count, format: .number)
                    }
                    .font(.caption2.bold())
                    .foregroundStyle(.black)
                    .padding(.vertical, 10)
                    .padding(.horizontal, 5)
                    .background(
                        .yellow, in: .rect(topLeadingRadius: 0, bottomLeadingRadius: 0, bottomTrailingRadius: 10, topTrailingRadius: 10))
                }
                .buttonStyle(.plain)
                .accessibilityLabel(diagnostics.count == 1 ? "1 warning" : "\(diagnostics.count) warnings")
                .accessibilityIdentifier("svelte-diagnostics")
                .ignoresSafeArea(edges: .leading)
                .transition(.move(edge: .leading))
            }
        }

        private var list: some View {
            VStack(alignment: .leading, spacing: 10) {
                ScrollView {
                    VStack(alignment: .leading, spacing: 10) {
                        ForEach(Array(diagnostics.enumerated()), id: \.offset) { _, diagnostic in
                            VStack(alignment: .leading, spacing: 2) {
                                Text(diagnostic.message)
                                    .font(.caption.monospaced())
                                if let location = diagnostic.location {
                                    Text(location)
                                        .font(.caption2.monospaced())
                                        .opacity(0.7)
                                }
                            }
                            .textSelection(.enabled)
                            .frame(maxWidth: .infinity, alignment: .leading)
                        }
                    }
                }
                .frame(maxHeight: 240)
                .fixedSize(horizontal: false, vertical: true)
                HStack {
                    Button("Dismiss", action: dismiss)
                    Spacer()
                    Button("Hide") { withAnimation(.snappy) { isExpanded = false } }
                }
                .font(.caption.bold())
                .buttonStyle(.borderless)
                .tint(.black)
            }
            .foregroundStyle(.black)
            .padding(14)
            .background(.yellow.gradient, in: .rect(cornerRadius: 16))
            .padding(.horizontal)
            .transition(.opacity.combined(with: .scale(scale: 0.9, anchor: .leading)))
        }
    }
#endif

private struct ErrorOverlay: View {
    let error: ScriptError
    let dismiss: () -> Void
    let reload: () -> Void

    var body: some View {
        VStack(alignment: .leading, spacing: 8) {
            Label("JavaScript error", systemImage: "exclamationmark.triangle.fill")
                .font(.headline)
            Text(error.message)
                .font(.callout.monospaced())
                .textSelection(.enabled)
            if let frame = error.frames.first {
                Text(frame.location)
                    .font(.caption.monospaced())
                    .opacity(0.8)
            }
            if error.frames.count > 1 {
                DisclosureGroup("Stack trace") {
                    ScrollView {
                        Text(
                            error.frames.map { "\($0.function.isEmpty ? "<anonymous>" : $0.function)  \($0.location)" }.joined(
                                separator: "\n")
                        )
                        .font(.caption2.monospaced())
                        .textSelection(.enabled)
                        .frame(maxWidth: .infinity, alignment: .leading)
                    }
                    .frame(maxHeight: 160)
                }
                .font(.caption)
            }
            HStack {
                Button("Dismiss", action: dismiss)
                Spacer()
                Button("Reload", action: reload)
                    .bold()
            }
            .buttonStyle(.borderless)
            .tint(.white)
        }
        .foregroundStyle(.white)
        .padding()
        .background(.red.gradient, in: .rect(cornerRadius: 16))
        .padding()
        .accessibilityIdentifier("svelte-error")
    }
}

private struct LaunchView: View {
    @State private var isShown = false

    var body: some View {
        ProgressView()
            .opacity(isShown ? 1 : 0)
            .task {
                try? await Task.sleep(for: .milliseconds(400))
                isShown = true
            }
    }
}
