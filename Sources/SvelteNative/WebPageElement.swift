import SwiftUI
import WebKit

nonisolated enum WebSourceProblem: Error, Equatable {
    case missing, invalid

    var message: String {
        switch self {
        case .missing: "The iframe has no src or srcdoc, so it has nothing to show."
        case .invalid: "The iframe's src isn't a full http or https URL, such as https://example.com."
        }
    }
}

nonisolated enum WebSource: Hashable, Sendable {
    case url(URL)
    case html(String)

    static func read(_ attributes: [String: JSONValue]) -> Result<Self, WebSourceProblem> {
        if let srcdoc = attributes["srcdoc"]?.string { return .success(.html(srcdoc)) }
        guard let src = attributes["src"]?.string, !src.isEmpty else { return .failure(.missing) }
        guard let url = URL(string: src), let scheme = url.scheme?.lowercased(), ["http", "https"].contains(scheme), url.host != nil
        else { return .failure(.invalid) }
        return .success(.url(url))
    }
}

struct WebPageElement: View {
    static let unsupported = "The iframe needs iOS 26 or later, so it stays empty on this version."

    let node: Node
    @Environment(SvelteRuntime.self) private var runtime

    var body: some View {
        if #available(iOS 26, macOS 26, visionOS 26, *) {
            LoadTiming(lazy: node.attributes["loading"]?.string == "lazy") { LoadedWebPage(node: node) }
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
        case let .success(.html(html)):
            events = page.load(html: html)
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
