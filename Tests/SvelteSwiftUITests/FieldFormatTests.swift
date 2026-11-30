import Foundation
import Testing

@testable import SvelteSwiftUI

struct FieldFormatTests {
    private let english = Locale(identifier: "en_US")

    @Test func formatsAndReadsPlainNumbers() {
        let text = FieldFormat(nil, locale: english)
        #expect(text.string(.number(1234.5)) == "1,234.5")
        #expect(text.commit("1,234.5") == .value(.number(1234.5)))
        #expect(text.commit("  42 ") == .value(.number(42)))
        #expect(text.commit("") == .cleared)
        #expect(text.commit("   ") == .cleared)
        #expect(text.commit("abc") == .rejected)
        #expect(text.commit("12abc") == .rejected)
        #expect(text.commit("1e5") == .rejected)
    }

    @Test func roundsIntegersOnlyForDisplay() {
        let text = FieldFormat(.string("integer"), locale: english)
        #expect(text.string(.number(3.7)) == "4")
        #expect(text.commit("12") == .value(.number(12)))
        #expect(text.commit("twelve") == .rejected)
    }

    @Test func readsPercentages() {
        let text = FieldFormat(.string("percent"), locale: english)
        #expect(text.string(.number(0.15)) == "15%")
        #expect(text.commit("15%") == .value(.number(0.15)))
        #expect(text.commit("15") == .value(.number(0.15)))
        #expect(text.commit("lots") == .rejected)
    }

    @Test func readsCurrencyWithTheCodeItIsGiven() {
        let text = FieldFormat(.object(["currency": .string("EUR")]), locale: english)
        #expect(text.string(.number(12.5)) == "€12.50")
        #expect(text.commit("€12.50") == .value(.number(12.5)))
        #expect(text.commit("12.5") == .value(.number(12.5)))
        #expect(text.commit("free") == .rejected)
        #expect(text.commit("12 euros") == .rejected)
    }

    @Test func acceptsTheLettersOfACurrencyCode() {
        let text = FieldFormat(.object(["currency": .string("CHF")]), locale: english)
        #expect(text.string(.number(12)).hasPrefix("CHF"))
        #expect(text.commit("CHF 12") == .value(.number(12)))
        #expect(text.commit("12") == .value(.number(12)))
        #expect(text.commit("12 kg") == .rejected)
    }

    @Test func treatsACurrencyWithoutACodeAsAPlainNumber() {
        let text = FieldFormat(.object([:]), locale: english)
        #expect(text.string(.number(12.5)) == "12.5")
        #expect(text.commit("12.5") == .value(.number(12.5)))
    }

    @Test func followsTheLocale() {
        let text = FieldFormat(nil, locale: Locale(identifier: "de_DE"))
        #expect(text.string(.number(1234.5)) == "1.234,5")
        #expect(text.commit("1.234,5") == .value(.number(1234.5)))
    }

    @Test func readsURLsAndAssumesHTTPS() {
        let text = FieldFormat(.string("url"), locale: english)
        #expect(text.string(.string("https://example.com/a")) == "https://example.com/a")
        #expect(text.string(nil).isEmpty)
        #expect(text.commit("https://example.com/a?b=1") == .value(.string("https://example.com/a?b=1")))
        #expect(text.commit("example.com") == .value(.string("https://example.com")))
        #expect(text.commit("  ") == .cleared)
        #expect(text.commit("not a url") == .rejected)
        #expect(text.traits["keyboard"] == "url")
    }

    @Test func readsPersonNamesIntoTheirParts() {
        let text = FieldFormat(.string("name"), locale: english)
        #expect(text.commit("Ada Lovelace") == .value(["givenName": "Ada", "familyName": "Lovelace"]))
        #expect(text.commit("Dr. Grace Hopper") == .value(["namePrefix": "Dr.", "givenName": "Grace", "familyName": "Hopper"]))
        #expect(text.string(["givenName": "Ada", "familyName": "Lovelace"]) == "Ada Lovelace")
        #expect(text.commit("") == .cleared)
        #expect(text.traits["autocapitalize"] == "words")
    }
}
