import SwiftUI
import WebKit

nonisolated enum WebSourceProblem: Error, Equatable {
    case missing, invalid, both

    var message: String {
        switch self {
        case .missing: "The webpage has no src or html, so it has nothing to show."
        case .invalid: "The webpage's src isn't a full http or https URL, such as https://example.com."
        case .both: "The webpage has both src and html. Set only one of them."
        }
    }
}

nonisolated enum WebSource: Hashable, Sendable {
    case url(URL)
    case html(String, baseURL: URL?)

    static func read(_ attributes: [String: JSONValue]) -> Result<Self, WebSourceProblem> {
        let src = attributes["src"]?.string.flatMap { $0.isEmpty ? nil : $0 }
        if let html = attributes["html"]?.string {
            guard src == nil else { return .failure(.both) }
            return .success(.html(html, baseURL: attributes["baseurl"]?.string.flatMap(URL.init(string:))))
        }
        guard let src else { return .failure(.missing) }
        guard let url = URL(string: src), let scheme = url.scheme?.lowercased(), ["http", "https"].contains(scheme), url.host != nil
        else { return .failure(.invalid) }
        return .success(.url(url))
    }
}

struct WebPageElement: View {
    static let unsupported = "The webpage element needs iOS 26 or later, so it stays empty on this version."

    let node: Node
    @Environment(SvelteRuntime.self) private var runtime

    var body: some View {
        if #available(iOS 26, macOS 26, visionOS 26, *) {
            LoadedWebPage(node: node)
        } else {
            Color.clear.onAppear { runtime.dispatch(node.id, "error", .string(Self.unsupported)) }
        }
    }
}

@available(iOS 26, macOS 26, visionOS 26, *)
private final class PageHolder {
    lazy var page = WebPage()
}

@available(iOS 26, macOS 26, visionOS 26, *)
private struct LoadedWebPage: View {
    let node: Node
    @Environment(SvelteRuntime.self) private var runtime
    @State private var holder = PageHolder()

    var body: some View {
        let attributes = node.attributes
        let source = WebSource.read(attributes)
        WebView(holder.page)
            .ifLet(Bars.visibility(attributes["contentbackground"])) { $0.webViewContentBackground($1) }
            .task(id: source) { await load(source) }
    }

    private func load(_ source: Result<WebSource, WebSourceProblem>) async {
        let page = holder.page
        let events: any AsyncSequence<WebPage.NavigationEvent, any Error>
        switch source {
        case let .failure(problem):
            runtime.dispatch(node.id, "error", .string(problem.message))
            return
        case let .success(.url(url)):
            events = page.load(URLRequest(url: url))
        case let .success(.html(html, baseURL)):
            events = baseURL.map { page.load(html: html, baseURL: $0) } ?? page.load(html: html)
        }
        do {
            for try await event in events where event == .finished {
                runtime.dispatch(
                    node.id, "load", ["url": .string(page.url?.absoluteString ?? ""), "title": .string(page.title)])
            }
        } catch {
            guard !Task.isCancelled else { return }
            runtime.dispatch(node.id, "error", .string(Self.message(error)))
        }
    }

    private static func message(_ error: any Error) -> String {
        if case let WebPage.NavigationError.failedProvisionalNavigation(underlying) = error {
            return underlying.localizedDescription
        }
        return error.localizedDescription
    }
}
