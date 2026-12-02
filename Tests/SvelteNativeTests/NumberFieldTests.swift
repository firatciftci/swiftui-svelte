import Foundation
import Testing

@testable import SvelteNative

struct NumberFieldTests {
    private let english = Locale(identifier: "en_US")

    @Test func formatsAndReadsPlainNumbers() {
        let text = NumberField(locale: english)
        #expect(text.string(.number(1234.5)) == "1,234.5")
        #expect(text.commit("1,234.5") == .value(.number(1234.5)))
        #expect(text.commit("  42 ") == .value(.number(42)))
        #expect(text.commit("12.5") == .value(.number(12.5)))
        #expect(text.commit("") == .cleared)
        #expect(text.commit("   ") == .cleared)
        #expect(text.commit("abc") == .rejected)
        #expect(text.commit("12abc") == .rejected)
        #expect(text.commit("1e5") == .rejected)
    }

    @Test func followsTheLocale() {
        let text = NumberField(locale: Locale(identifier: "de_DE"))
        #expect(text.string(.number(1234.5)) == "1.234,5")
        #expect(text.commit("1.234,5") == .value(.number(1234.5)))
    }
}
