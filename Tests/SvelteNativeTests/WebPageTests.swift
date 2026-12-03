import Foundation
import Testing

@testable import SvelteNative

@MainActor
struct WebPageTests {
    @Test func readsAPageFromSrcOrSrcdoc() throws {
        #expect(
            WebSource.read(["src": .string("https://swift.org/blog")])
                == .success(.url(try #require(URL(string: "https://swift.org/blog")))))
        #expect(WebSource.read(["src": .string("HTTP://example.com")]) == .success(.url(try #require(URL(string: "HTTP://example.com")))))
        #expect(WebSource.read(["srcdoc": .string("<h1>Hi</h1>")]) == .success(.html("<h1>Hi</h1>")))
        #expect(WebSource.read(["srcdoc": .string("<p>"), "src": .string("https://a.com")]) == .success(.html("<p>")))
        #expect(WebSource.read(["srcdoc": .string("")]) == .success(.html("")))
    }

    @Test func explainsAPageItCantLoad() {
        #expect(WebSource.read([:]) == .failure(.missing))
        #expect(WebSource.read(["src": .string("")]) == .failure(.missing))
        #expect(WebSource.read(["src": .string("example.com")]) == .failure(.invalid))
        #expect(WebSource.read(["src": .string("javascript:alert(1)")]) == .failure(.invalid))
        #expect(WebSource.read(["src": .string("file:///etc/hosts")]) == .failure(.invalid))
        #expect(WebSourceProblem.missing.message == "The iframe has no src or srcdoc, so it has nothing to show.")
        #expect(WebSourceProblem.invalid.message == "The iframe's src isn't a full http or https URL, such as https://example.com.")
    }
}
