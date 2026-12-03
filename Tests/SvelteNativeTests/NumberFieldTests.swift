import Foundation
import Testing

@testable import SvelteNative

@MainActor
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

    @Test func readsCurrencyAndPercentFormats() {
        let price = NumberField(locale: english, format: .object(["style": .string("currency"), "currency": .string("USD")]))
        #expect(price.string(.number(9.99)) == "$9.99")
        #expect(price.commit("$12.50") == .value(.number(12.5)))
        #expect(price.commit("abc") == .rejected)
        let share = NumberField(locale: english, format: .object(["style": .string("percent")]))
        #expect(share.string(.number(0.25)) == "25%")
        #expect(share.commit("40%") == .value(.number(0.4)))
    }

    @Test func marksUnparseableTextAsBadInputAndClearsItOnAValidNumber() throws {
        let runtime = try recordingRuntime()
        let input = element(1, "input", ["type": .string("number"), "name": .string("amount"), "value": .number(2)])
        let form = element(100, "form", [:], [input])
        let field = NumberField(locale: english)
        #expect(field.apply("abc", to: input, runtime) == nil)
        #expect(input.isBadInput)
        #expect(input.attributes["value"] == .number(2))
        let invalid = Forms.firstInvalid(in: form)
        #expect(invalid?.control === input)
        #expect(invalid?.message == "Enter a number.")
        #expect(field.apply("1,250.5", to: input, runtime) == "1,250.5")
        #expect(!input.isBadInput)
        #expect(input.attributes["value"] == .number(1250.5))
        #expect(Forms.firstInvalid(in: form) == nil)
        #expect(field.apply(" ", to: input, runtime)?.isEmpty == true)
        #expect(input.attributes["value"] == .null)
        #expect(
            recorded(runtime)
                == #"[[1,"badinput",true],[1,"badinput",false],[1,"input",1250.5],[1,"change",1250.5],[1,"input",null],[1,"change",null]]"#)
    }

    @Test func clearsBadInputWhenTheFieldShowsTheValueAgain() throws {
        let runtime = try recordingRuntime()
        let input = element(1, "input", ["type": .string("number"), "value": .number(2)])
        let field = NumberField(locale: english)
        #expect(field.apply("abc", to: input, runtime) == nil)
        #expect(field.shown(on: input, runtime) == "2")
        #expect(!input.isBadInput)
        #expect(field.shown(on: input, runtime) == "2")
        #expect(recorded(runtime) == #"[[1,"badinput",true],[1,"badinput",false]]"#)
    }

    @Test func picksAKeyboardThatCanTypeTheAllowedNumbers() {
        #expect(Inputs.numberMode(min: 0, step: nil, format: nil) == "numeric")
        #expect(Inputs.numberMode(min: 0, step: .number(0.5), format: nil) == "decimal")
        #expect(Inputs.numberMode(min: 0, step: .string("any"), format: nil) == "decimal")
        #expect(Inputs.numberMode(min: 0, step: nil, format: .object(["style": .string("currency")])) == "decimal")
        #expect(Inputs.numberMode(min: -10, step: nil, format: nil) == "signed")
        #expect(Inputs.numberMode(min: nil, step: nil, format: nil) == "signed")
    }
}
