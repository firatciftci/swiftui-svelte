import Foundation
import Testing

@testable import SvelteSwiftUI

@MainActor
struct WebPageTests {
    @Test func readsAPageFromSrcOrHTML() throws {
        #expect(
            WebSource.read(["src": .string("https://swift.org/blog")])
                == .success(.url(try #require(URL(string: "https://swift.org/blog")))))
        #expect(WebSource.read(["src": .string("HTTP://example.com")]) == .success(.url(try #require(URL(string: "HTTP://example.com")))))
        #expect(WebSource.read(["html": .string("<h1>Hi</h1>")]) == .success(.html("<h1>Hi</h1>", baseURL: nil)))
        #expect(
            WebSource.read(["html": .string("<p>"), "baseurl": .string("https://example.com/docs/")])
                == .success(.html("<p>", baseURL: URL(string: "https://example.com/docs/"))))
        #expect(WebSource.read(["html": .string(""), "src": .string("")]) == .success(.html("", baseURL: nil)))
    }

    @Test func explainsAPageItCantLoad() {
        #expect(WebSource.read([:]) == .failure(.missing))
        #expect(WebSource.read(["src": .string("")]) == .failure(.missing))
        #expect(WebSource.read(["src": .string("example.com")]) == .failure(.invalid))
        #expect(WebSource.read(["src": .string("javascript:alert(1)")]) == .failure(.invalid))
        #expect(WebSource.read(["src": .string("file:///etc/hosts")]) == .failure(.invalid))
        #expect(WebSource.read(["src": .string("https://a.com"), "html": .string("<p>")]) == .failure(.both))
        #expect(WebSourceProblem.missing.message == "The webpage has no src or html, so it has nothing to show.")
        #expect(WebSourceProblem.invalid.message == "The webpage's src isn't a full http or https URL, such as https://example.com.")
        #expect(WebSourceProblem.both.message == "The webpage has both src and html. Set only one of them.")
    }
}
