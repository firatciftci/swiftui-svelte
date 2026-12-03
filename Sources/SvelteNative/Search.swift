import SwiftUI

struct SearchToken: Identifiable, Hashable {
    let value: JSONValue
    let id: String
    let label: String
    let icon: String?

    init?(_ value: JSONValue) {
        switch value {
        case let .string(label):
            id = label
            self.label = label
            icon = nil
        case let .object(options):
            guard let label = options["label"]?.string else { return nil }
            id = options["id"]?.string ?? label
            self.label = label
            icon = options["icon"]?.string
        default:
            return nil
        }
        self.value = value
    }

    static func tokens(_ value: JSONValue?) -> Array<Self> {
        guard case let .array(items) = value else { return [] }
        var seen: Set<String> = []
        return items.compactMap(Self.init).filter { seen.insert($0.id).inserted }
    }

    static func duplicates(_ value: JSONValue?) -> Array<String> {
        guard case let .array(items) = value else { return [] }
        var seen: Set<String> = []
        var repeated: Array<String> = []
        for token in items.compactMap(Self.init) where !seen.insert(token.id).inserted && !repeated.contains(token.id) {
            repeated.append(token.id)
        }
        return repeated
    }

    static func problems(in attributes: [String: JSONValue]) -> Array<String> {
        ["tokens", "suggestedtokens"].flatMap { name in
            duplicates(attributes[name]).map { id in
                "<sn-search> \(name) has more than one token with the id \"\(id)\", so it shows only the first one. Give each token its own id."
            }
        }
    }
}

struct SearchScope: Hashable {
    let value: String
    let title: String

    static func scopes(_ value: JSONValue?) -> Array<Self> {
        guard case let .array(items) = value else { return [] }
        return items.compactMap { item in
            switch item {
            case let .string(title): Self(value: title, title: title)
            case let .object(options):
                options["value"]?.string.map { Self(value: $0, title: options["title"]?.string ?? $0) }
            default: nil
            }
        }
    }
}

enum Searches {
    static func placement(_ name: String?, drawer: String?) -> SearchFieldPlacement {
        switch name {
        case "toolbar": .toolbar
        case "sidebar": .sidebar
        #if os(iOS)
            case "navigationBarDrawer": .navigationBarDrawer(displayMode: drawer == "always" ? .always : .automatic)
        #endif
        default: .automatic
        }
    }

    static func activation(_ name: String?) -> SearchScopeActivation {
        switch name {
        case "onTextEntry": .onTextEntry
        case "onSearchPresentation": .onSearchPresentation
        default: .automatic
        }
    }
}

struct Searching: ViewModifier {
    let node: Node
    @Environment(SvelteRuntime.self) private var runtime

    func body(content: Content) -> some View {
        ControlledText(node: node, submits: .search) { AnyView(searched(content, text: $0)) }
    }

    private func searched(_ content: Content, text: Binding<String>) -> any View {
        let attributes = node.attributes
        let modifiers = node.modifiers
        let isPresented = Binding {
            node.attributes["presented"]?.isTrue ?? false
        } set: { presented in
            runtime.edit(node, "presented", to: .bool(presented), event: "presentedchange")
        }
        let placement = Searches.placement(attributes["placement"]?.string, drawer: attributes["drawer"]?.string)
        let prompt = attributes["prompt"]?.string.map { Text($0) }
        var view: any View
        if modifiers.contains(.tokenized) {
            let tokens = Binding {
                SearchToken.tokens(node.attributes["tokens"])
            } set: { tokens in
                runtime.edit(node, "tokens", to: .array(tokens.map(\.value)), event: "tokenschange")
            }
            view = content.searchable(text: text, tokens: tokens, isPresented: isPresented, placement: placement, prompt: prompt) {
                TokenLabel(token: $0, icons: attributes["icons"])
            }
        } else {
            view = content.searchable(text: text, isPresented: isPresented, placement: placement, prompt: prompt)
        }
        let suggestions = node.renderedChildren
        view = view.searchSuggestions {
            ForEach(SearchToken.tokens(attributes["suggestedtokens"])) {
                TokenLabel(token: $0, icons: attributes["icons"]).searchCompletion($0)
            }
            ForEach(suggestions) { child in
                NodeView(node: child).ifLet(child.attributes["completion"]?.string) { $0.searchCompletion($1) }
            }
        }
        let scopes = SearchScope.scopes(attributes["scopes"])
        if !scopes.isEmpty {
            let scope = Binding {
                node.attributes["scope"]?.string ?? scopes[0].value
            } set: { scope in
                runtime.edit(node, "scope", to: .string(scope), event: "scopechange")
            }
            view = view.searchScopes(scope, activation: Searches.activation(attributes["scopeactivation"]?.string)) {
                ForEach(scopes, id: \.value) { Text($0.title).tag($0.value) }
            }
        }
        #if os(iOS)
            if attributes["minimize"]?.string == "always", #available(iOS 26, *) { view = view.searchToolbarBehavior(.minimize) }
        #endif
        #if DEBUG
            if modifiers.contains(.tokenized) {
                view = view.onChange(of: [attributes["tokens"], attributes["suggestedtokens"]], initial: true) {
                    for problem in SearchToken.problems(in: node.attributes) {
                        runtime.store.diagnostics.report(problem, element: node.name, location: node.location)
                    }
                }
            }
        #endif
        return view
    }
}

private struct TokenLabel: View {
    let token: SearchToken
    let icons: JSONValue?

    var body: some View {
        if let icon = IconImage.image(key: token.icon, in: icons) {
            Label {
                Text(token.label)
            } icon: {
                icon
            }
        } else {
            Text(token.label)
        }
    }
}
