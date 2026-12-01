import Foundation

extension SvelteView {
    nonisolated public enum PreviewSource: Sendable {
        case devServer(port: Int = 5173, file: String = "app.js")
        case bundle(URL)

        var url: URL {
            switch self {
            case let .devServer(port, file):
                URL(string: "http://localhost:\(port)/\(file)") ?? URL(filePath: file)
            case let .bundle(url):
                url
            }
        }
    }

    public init(
        preview: PreviewSource = .devServer(),
        component: String = "default",
        props: some Encodable = JSONValue.object([:]),
        actions: Array<SvelteAction> = [],
        modules: Array<NativeModule> = [],
        components: Array<NativeComponent> = []
    ) {
        self.init(
            source: preview.url, component: component, props: props, actions: actions, reloadsOnChange: true, modules: modules,
            components: components)
    }
}
