import Foundation
import Testing

@testable import SvelteSwiftUI

struct NumberTextTests {
    private let english = Locale(identifier: "en_US")

    @Test func formatsAndReadsPlainNumbers() {
        let text = NumberText(nil, locale: english)
        #expect(text.string(1234.5) == "1,234.5")
        #expect(text.commit("1,234.5") == .number(1234.5))
        #expect(text.commit("  42 ") == .number(42))
        #expect(text.commit("") == .cleared)
        #expect(text.commit("   ") == .cleared)
        #expect(text.commit("abc") == .rejected)
        #expect(text.commit("12abc") == .rejected)
        #expect(text.commit("1e5") == .rejected)
    }

    @Test func roundsIntegersOnlyForDisplay() {
        let text = NumberText(.string("integer"), locale: english)
        #expect(text.string(3.7) == "4")
        #expect(text.commit("12") == .number(12))
        #expect(text.commit("twelve") == .rejected)
    }

    @Test func readsPercentages() {
        let text = NumberText(.string("percent"), locale: english)
        #expect(text.string(0.15) == "15%")
        #expect(text.commit("15%") == .number(0.15))
        #expect(text.commit("15") == .number(0.15))
        #expect(text.commit("lots") == .rejected)
    }

    @Test func readsCurrencyWithTheCodeItIsGiven() {
        let text = NumberText(.object(["currency": .string("EUR")]), locale: english)
        #expect(text.string(12.5) == "€12.50")
        #expect(text.commit("€12.50") == .number(12.5))
        #expect(text.commit("12.5") == .number(12.5))
        #expect(text.commit("free") == .rejected)
        #expect(text.commit("12 euros") == .rejected)
    }

    @Test func acceptsTheLettersOfACurrencyCode() {
        let text = NumberText(.object(["currency": .string("CHF")]), locale: english)
        #expect(text.string(12).hasPrefix("CHF"))
        #expect(text.commit("CHF 12") == .number(12))
        #expect(text.commit("12") == .number(12))
        #expect(text.commit("12 kg") == .rejected)
    }

    @Test func treatsACurrencyWithoutACodeAsAPlainNumber() {
        let text = NumberText(.object([:]), locale: english)
        #expect(text.string(12.5) == "12.5")
        #expect(text.commit("12.5") == .number(12.5))
    }

    @Test func followsTheLocale() {
        let text = NumberText(nil, locale: Locale(identifier: "de_DE"))
        #expect(text.string(1234.5) == "1.234,5")
        #expect(text.commit("1.234,5") == .number(1234.5))
    }
}
